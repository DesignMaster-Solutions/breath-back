// One Breath Back session from a camera-recorded clip (or later the live camera):
// first --baseline seconds = seated baseline, the rest of the clip = one rest.
// Prints the rest bar as it fills and appends only the numbers to the local log.
import { appendFileSync } from 'node:fs';
import { SmartSpectraSDK, ProcessingStatus, breathingMetrics } from '@smartspectra/node-sdk';
import { decodeMetrics } from '@smartspectra/node-sdk/messages';
import { baselineFrom, RestTracker } from './src/recovery.mjs';

const clip = process.argv[2] ?? './test-assets/face.mp4';
// Measured on a 45 s seated clip: first rate at 17 s, values settle only near 35 s (8.1, 5.1, 8.0, 12.4, 14.8 rpm).
// So the warm-up readings are dropped and the baseline uses the seated window after it.
const baselineSec = Number(process.argv[3] ?? 60);
const warmupSec = Number(process.argv[4] ?? 30);
const sdk = new SmartSpectraSDK({ apiKey: process.env.SMARTSPECTRA_API_KEY, requestedMetrics: [...breathingMetrics] });

const t0 = Date.now();
const baseline = [];
let tracker = null, last = null, endRpm = null;
sdk.on('metrics', (buf) => {
  for (const b of decodeMetrics(buf).breathing?.rate ?? []) {
    const t = (Date.now() - t0) / 1000;
    if (t < warmupSec) continue;
    if (t < baselineSec) { baseline.push(b.value); continue; }
    tracker ??= new RestTracker({ baselineRpm: baselineFrom(baseline) });
    last = tracker.push(t - baselineSec, (endRpm = b.value));
    const bar = '#'.repeat(Math.round(last.progress * 20)).padEnd(20, '.');
    console.log(`rest ${last.elapsed.toFixed(0).padStart(3)} s  ${b.value.toFixed(1)} rpm  [${bar}] ${last.phase}`);
  }
});
sdk.on('error', (code, message) => { console.error(`SmartSpectra error ${code}: ${message}`); process.exitCode = 1; });
const settled = new Promise((resolve) => {
  let started = false;
  sdk.on('processingStatus', (s) => {
    if (s === ProcessingStatus.kRunning) started = true;
    if (started && (s === ProcessingStatus.kIdle || s === ProcessingStatus.kError)) resolve();
  });
});
sdk.useFile(clip, { interframeDelayMs: 33 }); // real-time pacing, see README
sdk.start();
await settled;
await sdk.destroy();

if (!tracker) { console.error(`FAIL: no breathing reading after the ${baselineSec} s baseline (${baseline.length} during it)`); process.exit(1); }
const entry = { at: new Date().toISOString(), baselineRpm: tracker.baselineRpm, baselineReadings: baseline.length,
  endRpm, ...last };
console.log(`baseline ${tracker.baselineRpm.toFixed(1)} rpm from ${baseline.length} readings -> ${last.phase}` +
  (last.recoverySeconds != null ? ` in ${last.recoverySeconds.toFixed(0)} s` : ' (clip ended before the hold window)'));
appendFileSync('breath-back-log.jsonl', JSON.stringify(entry) + '\n');
