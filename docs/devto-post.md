---
title: "Breath Back: the rest between sets ends when your breathing is back, not when the timer says so"
published: false
tags: devchallenge, presagechallenge, a11y, wellbeing
---

*This is a submission for the [Presage SmartSpectra SDK Challenge: Round Two](https://dev.to/challenges/presage-2026-12-09)*

## What I Built

I train at home from a coach's plan, and the plan says "rest 90 s". After a hard set that is too short; after an easy one it is too long, and at home there is nobody to look at me and say "go".

**Breath Back** is a desktop app that looks at you instead. Before the workout it reads your breathing rate for 30 s while you sit still: that is *your* baseline. After each set you sit back in front of the laptop, and a rest bar fills as your live breathing rate comes back toward that baseline. The next set unlocks once you have stayed close to it for 10 s. Every rest is logged with how long recovery actually took, so the same workout can be compared week to week.

### Standing on Round One's shoulders

The Round One winner, [Zwischenzug](https://dev.to/priyanshu_jha_eee132b17e5/zwischenzug-your-next-lichess-game-unlocks-when-your-pulse-settles-4d44), locks your next Lichess game until your pulse settles back near your baseline after a loss. Breath Back uses the same idea (a live signal returning to *your* baseline decides when you may go again) in a different place, and adds what training needs:

- **Breathing rate after physical effort, not pulse after frustration.** The question is "have I recovered from this set?", asked 10 to 20 times per workout.
- **The recovery time is the product, not just the gate.** Each rest is saved as a number (baseline, end rate, seconds to recover, or "capped" / "ended by you"). A set that took 40 s to recover in week 1 and 25 s in week 4 is progress you can see.
- **No invented numbers.** If breathing never settles, the rest ends at a 5-minute cap and the log says "capped" with no recovery time.

## Demo

VIDEO_URL (embed goes here once recorded)

<!-- 1 min recorded with a real person on the live camera (20/12). First 20 s: the rest bar filling after a set and the unlock. -->

## Code

{% embed https://github.com/DesignMaster-Solutions/breath-back %}

Setup is in the README: `npm install`, set `SMARTSPECTRA_API_KEY`, then `npm run app`. `npm test` runs the rest-logic tests; `app/e2e.cjs` drives the real app with a video clip as a fake camera.

## How It Responds to Human Signals

**Signal:** live breathing rate from the SmartSpectra Node SDK (`@smartspectra`), read from the SDK's own camera stream inside an Electron app.

1. **Warm-up, 30 s.** I measured the SDK on a still, seated adult: the first breathing reading came at 17 s and the early readings jumped between 5 and 15 rpm. So the first 30 s in frame never count.
2. **Baseline, next 30 s.** The median of those readings becomes your baseline.
3. **Set.** You press "Set done: start rest" and sit back.
4. **Rest bar.** The bar is driven by the median of the last 3 readings, so one stray low reading cannot end a rest early (there is a unit test for exactly that case). When the smoothed rate stays near your baseline for 10 s, the next set unlocks.
5. **Fallbacks.** A 5-minute cap ends the rest if breathing never settles, and the rest is logged as "capped". The cap runs on the clock, not on readings, so walking out of frame cannot leave the rest hanging. While the SDK says the face is not usable (out of frame, bad light), readings are dropped and the screen says "readings paused" instead of showing a number. "I'm ready anyway" ends a rest by hand; it is logged as "ended by you", never as a recovery time. Closing the app stops the SDK cleanly first (an early build crashed on quit with the SDK still running; fixed and checked).

Measured in the end-to-end run, with a looped clip as the camera: baselines of 23.3 and 23.7 rpm, rests released after 12 s and 23 s, both saved to the history. Live-camera numbers from the demo recording: LIVE_NUMBERS.

## Prize Categories

**Best Accessibility or Wellbeing Use.** It is for people who train alone at home from a written plan: no coach in the room, no chest strap, just the laptop they already use. Design choices for them: one button during the workout, a bar you can read from two meters away, rests that never end early on a single bad reading, and a history that is only numbers.

## Consent and Data Handling

- **Consent first.** The camera does not start until you accept an on-screen consent screen that says what is measured and what is kept. The Electron window grants only the camera permission.
- **What is stored:** per-rest numbers only (date, baseline rate, end rate, seconds to recover or "capped"), in the app's local storage on your computer. **No video, no frames, no face data** are saved by Breath Back.
- **Deletion:** one "Delete my saved rests" button removes everything Breath Back stored.
- **Sharing:** none. Breath Back has no server and sends nothing anywhere.
- **SDK telemetry:** the SmartSpectra SDK needs network access to authenticate each measurement with Presage; what the SDK itself sends is described on Presage's [telemetry and privacy page](https://smartspectra.presagetech.com/docs/telemetry-and-privacy).
- **Not medical.** Breath Back is a pacing aid for everyday training. It makes no diagnosis, gives no treatment advice and makes no health decisions.
