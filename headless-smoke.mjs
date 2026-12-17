// Headless smoke: feed a recorded clip through the SmartSpectra pipeline and
// fail unless real pulse and breathing readings come out (per Presage CI docs).
import { SmartSpectraSDK, ProcessingStatus, breathingMetrics, cardioMetrics } from '@smartspectra/node-sdk';
import { decodeMetrics } from '@smartspectra/node-sdk/messages';

const sdk = new SmartSpectraSDK({
  apiKey: process.env.SMARTSPECTRA_API_KEY,
  requestedMetrics: [...breathingMetrics, ...cardioMetrics],
});
let pulse = [], breath = [];
sdk.on('metrics', (buf) => {
  const m = decodeMetrics(buf);
  for (const p of m.cardio?.pulseRate ?? []) pulse.push(p.value);
  for (const b of m.breathing?.rate ?? []) breath.push(b.value);
});
sdk.on('error', (code, message, retryable) => {
  console.error(`SmartSpectra error ${code}: ${message} (retryable=${retryable})`);
  process.exitCode = 1;
});
const settled = new Promise((resolve) => {
  let started = false;
  sdk.on('processingStatus', (s) => {
    if (s === ProcessingStatus.kRunning) started = true;
    if (started && (s === ProcessingStatus.kIdle || s === ProcessingStatus.kError)) resolve();
  });
});
// Real-time pacing: unpaced playback ends before the pulse model finishes downloading.
sdk.useFile(process.argv[2] ?? './test-assets/face.mp4', { interframeDelayMs: 33 });
sdk.start();
await settled;
await sdk.destroy();
const last = (a) => (a.length ? a.at(-1).toFixed(1) : '-');
console.log(`pulse readings=${pulse.length} last=${last(pulse)} bpm | breathing readings=${breath.length} last=${last(breath)} rpm`);
if (!pulse.length || !breath.length) { console.error('FAIL: no pulse/breathing readings'); process.exit(1); }
console.log('OK: pulse and breathing readings appeared');
