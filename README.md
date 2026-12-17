# Breath Back

**For people who train at home from a coach's plan: the rest between sets ends when your own breathing is back, not when a fixed 90-second timer says so.**

Entry in progress for the [Presage SmartSpectra SDK Challenge: Round Two](https://dev.to/challenges/presage-2026-12-09) on DEV (category: Best Accessibility or Wellbeing Use).

## The problem

A training plan says "rest 90 s". After a hard set that is too short; after an easy one it is too long, and at home nobody is there to look at you and say "go". Breath Back looks at you through the laptop camera instead.

## How it works (plan)

1. **Baseline, 30 s seated.** The app reads your breathing rate and pulse with the SmartSpectra SDK before the workout.
2. **Set.** You exercise off camera.
3. **Rest.** You sit back in frame. The rest bar fills as your live breathing rate returns toward *your* baseline; the next set unlocks when it is close enough (or at a cap you choose).
4. **Log.** Each rest shows how long recovery took, so the plan can be compared week to week.

It is a pacing aid for everyday training, not a medical device: no diagnosis, no treatment advice, no health decisions.

## Status

- [x] SmartSpectra Node SDK running headless on macOS arm64 (`headless-smoke.mjs`).
- [ ] Electron app: consent screen, baseline, rest bar, session log.
- [ ] Demo video with the live signal.
- [ ] DEV post.

## Run the headless check

```bash
npm install
SMARTSPECTRA_API_KEY=... node headless-smoke.mjs ./test-assets/face.mp4
```

The clip is played at real-time pace (`interframeDelayMs: 33`). Unpaced playback reaches end-of-file before the pulse model finishes downloading, and the run produces breathing but no pulse readings. The test clip is not committed; use any 30-60 s, well-lit, mostly still face video you have the right to use.

## Consent and data handling (planned)

Camera starts only after an explicit on-screen consent. Frames are processed by the SmartSpectra SDK, which needs network access to authenticate each measurement with Presage (see Presage's [telemetry and privacy page](https://smartspectra.presagetech.com/docs/telemetry-and-privacy) for what the SDK itself sends). Breath Back stores only the per-rest numbers (duration, baseline and end breathing rate) locally, never video, and a single button deletes them.

## License

MIT
