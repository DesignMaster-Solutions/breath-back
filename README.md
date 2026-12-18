# Breath Back

**For people who train at home from a coach's plan: the rest between sets ends when your own breathing is back, not when a fixed 90-second timer says so.**

Entry in progress for the [Presage SmartSpectra SDK Challenge: Round Two](https://dev.to/challenges/presage-2026-12-09) on DEV (category: Best Accessibility or Wellbeing Use).

## The problem

A training plan says "rest 90 s". After a hard set that is too short; after an easy one it is too long, and at home nobody is there to look at you and say "go". Breath Back looks at you through the laptop camera instead.

## How it works (plan)

1. **Baseline, 30 s seated.** The app reads your breathing rate with the SmartSpectra SDK before the workout.
2. **Set.** You exercise off camera.
3. **Rest.** You sit back in frame. The rest bar fills as your live breathing rate returns toward *your* baseline; the next set unlocks when it is close enough (or at the 5-minute cap, which runs on the clock even if you leave the frame; "I'm ready anyway" ends it by hand and is logged as "ended by you").
4. **Log.** Each rest shows how long recovery took, so the plan can be compared week to week.

It is a pacing aid for everyday training, not a medical device: no diagnosis, no treatment advice, no health decisions.

## Status

- [x] SmartSpectra Node SDK running headless on macOS arm64 (`headless-smoke.mjs`).
- [x] Rest logic (`src/recovery.mjs`, 6 tests): median baseline, rest bar, unlock after 10 s near baseline, cap enforced by the clock with no readings (face out of frame), manual end saved as "skipped", median of the last 3 readings. The app drops readings while the SDK validation status is not OK.
- [x] `session.mjs`: one baseline + one rest from a clip through the SDK, rest bar in the terminal, numbers appended to a local log.
- [x] Electron app (`app/`): consent screen first, then the SDK's own camera stream as preview, 30 s warm-up, 30 s baseline, a "Set done: start rest" button, the same rest bar, per-rest numbers saved in the app's local storage with a delete button. Checked end to end by `app/e2e.cjs`, which feeds the real app a fake camera made from a clip.
- [ ] Demo video with the live signal.
- [ ] DEV post (draft in `docs/devto-post.md`; publish with the demo video).

## Run the headless check

```bash
npm install
SMARTSPECTRA_API_KEY=... node headless-smoke.mjs ./test-assets/face.mp4
```

The clip is played at real-time pace (`interframeDelayMs: 33`). Unpaced playback reaches end-of-file before the pulse model finishes downloading, and the run produces breathing but no pulse readings. The test clip is not committed; use any 30-60 s, well-lit, mostly still face video you have the right to use.

## What the SDK readings look like (measured)

On a 45 s clip of one still, seated adult, paced in real time, the first breathing-rate reading came at 17 s and the next ones read 8.1, 5.1, 8.0, 12.4 and 14.8 rpm by 36 s. On the same clip played three times in a row (135 s) single readings ranged from 3.1 to 21.0 rpm, about 3 to 5 s apart at best and up to 23 s apart.

What Breath Back does about it:

- The first 30 s in front of the camera are warm-up and do not count; the baseline is the median of the readings from 30 to 60 s.
- The rest bar and the unlock use the median of the last 3 readings, so one stray low reading cannot end a rest early (test: `one stray low reading does not start the hold`).
- If breathing never settles, the rest ends at the cap and the log says "capped" with no recovery time, instead of inventing one.

The looped clip restarts face tracking every 45 s, so its spread overstates what a continuous live session gives. Live numbers will replace these once the demo is recorded.

```bash
SMARTSPECTRA_API_KEY=... npm run app        # the desktop app, live camera
npm run build && ffmpeg -i clip.mp4 -pix_fmt yuv420p clip.y4m && \
  SMARTSPECTRA_API_KEY=... npx electron app/e2e.cjs clip.y4m shot.png 110   # app driven by a clip as the camera
SMARTSPECTRA_API_KEY=... npm run session -- ./my-clip.mp4   # baseline 60 s (30 s warm-up), then one rest
npm test
```

## Consent and data handling

Camera starts only after an explicit on-screen consent. Frames are processed by the SmartSpectra SDK, which needs network access to authenticate each measurement with Presage (see Presage's [telemetry and privacy page](https://smartspectra.presagetech.com/docs/telemetry-and-privacy) for what the SDK itself sends). Breath Back stores only the per-rest numbers (duration, baseline and end breathing rate) locally, never video, and a single button deletes them.

## License

MIT
