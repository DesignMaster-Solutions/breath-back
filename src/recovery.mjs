// Rest recovery logic: pure, no SDK, so it is testable and reusable by the app and the CLI.

const MIN_BASELINE_READINGS = 5;

/** Median breathing rate (rpm) of the seated baseline. Median, so one noisy reading cannot move it. */
export function baselineFrom(rpms) {
  if (rpms.length < MIN_BASELINE_READINGS) {
    throw new Error(`baseline needs at least ${MIN_BASELINE_READINGS} breathing readings, got ${rpms.length}`);
  }
  const s = [...rpms].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

/**
 * Tracks one rest. Feed it (seconds since rest started, breathing rpm).
 * Recovered = rate stays within baselineRpm + toleranceRpm for holdSeconds in a row.
 * Capped = capSeconds passed first; recoverySeconds is null then, never a made-up number.
 */
export class RestTracker {
  // smooth: median of the last N readings; one SDK reading can be off by 5+ rpm on a still face.
  constructor({ baselineRpm, toleranceRpm = 2, holdSeconds = 10, capSeconds = 300, smooth = 3 }) {
    Object.assign(this, { baselineRpm, toleranceRpm, holdSeconds, capSeconds, smooth });
    this.recent = [];
    this.peak = -Infinity;
    this.inBandSince = null;
    this.done = null;
  }

  push(t, raw) {
    if (this.done) return this.done;
    this.recent = [...this.recent, raw].slice(-this.smooth);
    const s = [...this.recent].sort((a, b) => a - b);
    const rpm = s[s.length >> 1]; // upper median while fewer than N: never unlock early
    this.peak = Math.max(this.peak, rpm);
    const span = this.peak - this.baselineRpm;
    const progress = span > 0 ? Math.min(1, Math.max(0, (this.peak - rpm) / span)) : 1;
    const inBand = rpm <= this.baselineRpm + this.toleranceRpm;
    this.inBandSince = inBand ? (this.inBandSince ?? t) : null;
    if (inBand && t - this.inBandSince >= this.holdSeconds) {
      return (this.done = { phase: 'recovered', progress: 1, elapsed: t, recoverySeconds: t });
    }
    if (t >= this.capSeconds) {
      return (this.done = { phase: 'capped', progress, elapsed: t, recoverySeconds: null });
    }
    this.progress = progress;
    return { phase: 'recovering', progress, elapsed: t, recoverySeconds: null };
  }

  /** Clock without a reading (face out of frame, bad light): only the cap can end the rest. */
  tick(t) {
    if (this.done) return this.done;
    const progress = this.progress ?? 0;
    if (t >= this.capSeconds) return (this.done = { phase: 'capped', progress, elapsed: t, recoverySeconds: null });
    return { phase: 'recovering', progress, elapsed: t, recoverySeconds: null };
  }

  /** The person ends the rest by hand; saved as skipped, never as a recovery time. */
  skip(t) {
    if (this.done) return this.done;
    return (this.done = { phase: 'skipped', progress: this.progress ?? 0, elapsed: t, recoverySeconds: null });
  }
}
