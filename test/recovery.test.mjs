import { test } from 'node:test';
import assert from 'node:assert/strict';
import { baselineFrom, RestTracker } from '../src/recovery.mjs';

test('baseline is the median breathing rate and refuses too few readings', () => {
  assert.equal(baselineFrom([14, 15, 30, 13, 14]), 14);
  assert.throws(() => baselineFrom([14, 15]), /at least 5/);
});

test('rest unlocks only after breathing stays near baseline for the hold window', () => {
  const r = new RestTracker({ baselineRpm: 14, toleranceRpm: 2, holdSeconds: 10, capSeconds: 300, smooth: 1 });
  assert.equal(r.push(0, 30).phase, 'recovering');
  assert.equal(r.push(20, 22).progress, 0.5); // halfway from peak 30 back to 14
  assert.equal(r.push(40, 15).phase, 'recovering'); // in band, hold not yet met
  assert.equal(r.push(45, 19).phase, 'recovering'); // noisy spike resets the hold
  r.push(50, 15);
  const s = r.push(60, 15.5);
  assert.equal(s.phase, 'recovered');
  assert.equal(s.recoverySeconds, 60);
  assert.equal(s.progress, 1);
  assert.equal(r.push(70, 25).phase, 'recovered'); // once unlocked it stays unlocked
});

test('cap ends the rest even if breathing never settles', () => {
  const r = new RestTracker({ baselineRpm: 14, capSeconds: 120, smooth: 1 });
  r.push(0, 28);
  const s = r.push(121, 24);
  assert.equal(s.phase, 'capped');
  assert.equal(s.recoverySeconds, null);
});

test('by default one stray low reading does not start the hold (median of the last 3)', () => {
  // Seen on a still seated clip: 21.0 -> 3.1 -> 13.7 rpm within 30 s.
  const r = new RestTracker({ baselineRpm: 8, toleranceRpm: 2, holdSeconds: 10 });
  r.push(0, 21);
  assert.equal(r.push(10, 3.1).phase, 'recovering');
  assert.equal(r.push(20, 9.9).phase, 'recovering'); // raw: the stray 3.1 at 10 s would already unlock here
  assert.equal(r.push(30, 9).phase, 'recovered');
});

test('cap still ends the rest when the face leaves the frame and readings stop', () => {
  const r = new RestTracker({ baselineRpm: 14, capSeconds: 120, smooth: 1 });
  r.push(0, 28);
  assert.equal(r.tick(60).phase, 'recovering');
  const s = r.tick(121); // no reading since 0 s: time alone ends it
  assert.equal(s.phase, 'capped');
  assert.equal(s.recoverySeconds, null);
});

test('skip ends the rest by hand and never records a recovery time', () => {
  const r = new RestTracker({ baselineRpm: 14, smooth: 1 });
  r.push(0, 28);
  const s = r.skip(40);
  assert.equal(s.phase, 'skipped');
  assert.equal(s.recoverySeconds, null);
  assert.equal(r.push(50, 14).phase, 'skipped'); // stays ended
});
