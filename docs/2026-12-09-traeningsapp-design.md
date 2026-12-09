# Daily Brain Training – design

## Why
Personal app for concussion training. Today the user must look at the phone repeatedly to remember the next exercise and start a timer. Goal: do the whole daily program with headphones on, guided by voice, without looking at the screen.

## Goals
- Speak each exercise name, wait for "ready", run timer, wait for "continue", move on.
- Pick program by weekday: A = Mon/Wed/Fri, B = Tue/Thu/Sat, Sunday = rest day (manual override possible).
- Number Wall (Talvæg) runs inside the flow using its existing engine, settings and voices.

## Non-goals (for now)
Exercise explanations, training log, editing exercises in the UI, native Android app, locked-screen use.

## Anti-goals
Anything that forces the user to look at or fiddle with the phone mid-session.

## Approaches considered
- **A. Single-file web app (PWA)** – chosen. Browser speech synthesis/recognition + Wake Lock. Fastest, fully buildable by Claude. Limit: screen must stay on.
- B. Native Android (Capacitor) – works with locked screen; needs Android Studio. Later step if A is not enough.
- C. Pre-rendered MP3 per program – no app, but cannot wait for "continue".

## Design
- One `index.html`, look copied from `talvaeg.html` (sage palette, Libre Franklin, pill buttons, bottom sheets, sage footer).
- Language: English UI and English speech (`en-US`/`en-GB` voice). Recognised commands: ready, continue, next, go, start + Danish parat, klar, fortsæt, videre, næste.
- Fallback: tapping anywhere on the screen counts as the command.
- One tap on Start is required (browser rule for audio + mic).
- Flow per exercise:
  1. Say name. Wait for "ready".
  2. Timed: count down, beep at 30 s, "3, 2, 1, stop". For 3-round exercises: after each round say "Pause. Say continue for round N", wait.
  3. Untimed: wait for "continue".
- Mic is off while the app speaks and while Number Wall plays numbers.
- End: "Done, well done" + chime.

## Programs
| # | A (Mon/Wed/Fri) | Timer | B (Tue/Thu/Sat) | Timer |
|---|---|---|---|---|
| 1 | Throw ball on wall | 3 × 1 min | Number wall | 3 × 1 min |
| 2 | Bead bang | – | 80s dance move with a ball | – |
| 3 | Follow finger back and forth | – | Eye jumps sideways | – |
| 4 | Follow finger in stretched arm | – | Eye jumps, focus shift | – |
| 5 | Plank | 1 min | Look at a point while moving head sideways | 3 × 1 min |
| 6 | Lunges | – | Burpees | – |

Programs live in one array at the top of the script.

## Left to the builder
Exact wording of prompts, beep sound, layout of the session screen, how Number Wall settings are reached.

## Hosting
Test locally with Playwright; then GitHub Pages so it can be installed to the Android home screen.
