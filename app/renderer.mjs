// Renderer: consent -> 30 s warm-up -> 30 s seated baseline -> rests, each driven by RestTracker.
import { SmartSpectraSDK, ValidationCode, breathingMetrics } from '@smartspectra/node-sdk/renderer';
import { decodeMetrics } from '@smartspectra/node-sdk/messages';
import { baselineFrom, RestTracker } from '../src/recovery.mjs';

const WARMUP_S = 30, BASELINE_S = 60; // measured on the SDK, see README
const $ = (id) => document.getElementById(id);
const KEY = 'breath-back-rests';
let signalOk = false, t0 = null, baseline = [], baselineRpm = null, tracker = null, restT0 = null;

const saved = () => JSON.parse(localStorage.getItem(KEY) ?? '[]');
function drawLog() {
  $('log').innerHTML = saved().slice(-8).map((r) => `<li>${r.phase === 'recovered'
    ? `back in ${Math.round(r.recoverySeconds)} s` : `${r.phase === 'skipped' ? 'ended by you' : 'capped'} at ${Math.round(r.elapsed)} s`} · base ${r.baselineRpm.toFixed(1)} rpm</li>`).join('');
}
drawLog();
$('wipe').onclick = () => { localStorage.removeItem(KEY); drawLog(); };

function onRate(rpm) {
  const t = (performance.now() - t0) / 1000;
  $('rpm').textContent = `${rpm.toFixed(0)} rpm`;
  if (baselineRpm == null) {
    if (t < WARMUP_S) { $('status').textContent = `Warming up, sit still (${Math.ceil(WARMUP_S - t)} s)`; return; }
    if (t < BASELINE_S) { baseline.push(rpm); $('status').textContent = `Baseline ${baseline.length} readings (${Math.ceil(BASELINE_S - t)} s)`; return; }
    try { baselineRpm = baselineFrom(baseline); } catch (e) { $('status').textContent = `${e.message}. Keep still, extending baseline.`; baseline.push(rpm); return; }
    $('status').textContent = `Your baseline: ${baselineRpm.toFixed(1)} rpm. Go do your set.`;
    $('rest').hidden = false;
    return;
  }
  if (!tracker) return;
  show(tracker.push(restSeconds(), rpm), rpm);
}

const restSeconds = () => (performance.now() - restT0) / 1000;
const ENDED = { recovered: (r) => `Breathing is back. Next set! (${Math.round(r.recoverySeconds)} s)`,
  capped: (r) => `Cap reached at ${Math.round(r.elapsed)} s`, skipped: (r) => `Ended by you at ${Math.round(r.elapsed)} s` };
function show(r, rpm = null) {
  $('fill').style.width = `${Math.round(r.progress * 100)}%`;
  $('status').textContent = r.phase === 'recovering' ? `Recovering… ${Math.round(r.elapsed)} s` : ENDED[r.phase](r);
  if (r.phase !== 'recovering') {
    localStorage.setItem(KEY, JSON.stringify([...saved(), { at: new Date().toISOString(), baselineRpm, endRpm: rpm, ...r }]));
    drawLog(); tracker = null; $('rest').hidden = false; $('skip').hidden = true;
  }
}
// No reading arrives while the face is out of frame, so the clock (not the SDK) enforces the cap.
setInterval(() => { if (tracker) show(tracker.tick(restSeconds())); }, 1000);
$('skip').onclick = () => { if (tracker) show(tracker.skip(restSeconds())); };

$('rest').onclick = () => {
  tracker = new RestTracker({ baselineRpm }); restT0 = performance.now();
  $('rest').hidden = true; $('skip').hidden = false; $('fill').style.width = '0%'; $('status').textContent = 'Sit back in frame…';
};

$('consent').onclick = async () => {
  $('consent').hidden = true; $('consentText').hidden = true;
  const sdk = new SmartSpectraSDK({ apiKey: new URLSearchParams(location.search).get('k'), requestedMetrics: [...breathingMetrics] });
  sdk.on('streamAvailable', (s) => { $('preview').srcObject = s; $('preview').play().catch(() => {}); });
  sdk.on('validationStatus', (code, _ts, hint) => {
    signalOk = code === ValidationCode.kOk;
    $('hint').textContent = signalOk ? '' : `${hint || 'Adjust position or light'} · readings paused`;
  });
  sdk.on('metrics', (buf) => { if (!signalOk) return; // a reading taken while the SDK says the face is not usable is dropped, not shown
    for (const b of decodeMetrics(buf).breathing?.rate ?? []) onRate(b.value);
  });
  sdk.on('error', (code, msg) => { $('hint').textContent = `SmartSpectra error ${code}: ${msg}`; });
  // Main calls this before closing: quitting with the SDK still running aborts the process (koffi callback on teardown).
  window.__bbStop = async () => { await sdk.stop(); await sdk.destroy(); };
  t0 = performance.now();
  await sdk.start();
};
