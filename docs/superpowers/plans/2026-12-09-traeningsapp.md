# Daily Brain Training Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A voice-guided web app that runs the day's six concussion exercises hands-free.

**Architecture:** Static site: `index.html` (UI, voice, session runner, Number Wall engine copied from `talvaeg.html`) + `logic.js` (pure functions, no DOM) tested with Node's built-in test runner. No build step, no dependencies.

**Tech Stack:** HTML/CSS/vanilla JS, Web Speech API (synthesis + `webkitSpeechRecognition`), Web Audio, Wake Lock API, Node `node:test` for logic tests, Playwright (MCP plugin) for a browser smoke test.

**Spec:** `docs/2026-12-09-traeningsapp-design.md`

## Global Constraints

- All UI text and speech in English; recognition language `en-US`.
- Accepted commands (case-insensitive, any word in transcript): ready, continue, next, go, start, parat, klar, fortsæt, videre, næste.
- Tap anywhere on the session screen = command.
- Weekday → program: Mon/Wed/Fri = A, Tue/Thu/Sat = B, Sun = null (rest day, manual pick).
- Timed rounds are exactly 60 s. Beep at 30 s left; speak "3", "2", "1", "stop" at the end.
- Look and feel copied from `talvaeg.html` (CSS variables, Libre Franklin, pill buttons, bottom sheet, sage footer).
- Mic is never listening while the app speaks or while Number Wall plays numbers.
- Project is not a git repo: skip commit steps unless the user runs `git init`.

## Review Focus

1. Recognition ends by itself (Chrome stops after silence / `no-speech` error) → listening must restart silently until a command or tap arrives.
2. User taps or speaks while the app is still talking → ignored, no skipped step.
3. `speechSynthesis.getVoices()` empty on first call (Android loads async) → `say()` still speaks with default voice.
4. Stop pressed mid-timer, mid-speech or mid-Number-Wall → all timers, audio, speech and mic stop; app returns to home.
5. Mic permission denied / recognition unsupported → session still works by tapping; status line says "Tap to continue".

---

### Task 1: Pure logic

**Files:**
- Create: `logic.js`
- Test: `logic.test.mjs`

**Interfaces:**
- Produces (on `globalThis.Logic`, also `module.exports` when defined):
  - `PROGRAMS: {A: Exercise[], B: Exercise[]}` where `Exercise = {name: string, rounds: number, seconds: number, kind?: "numberwall"}` (`rounds: 0` = untimed). Values exactly as the spec table; Number wall has `kind: "numberwall"`.
  - `programForDay(date: Date) -> "A" | "B" | null`
  - `isCommand(transcript: string) -> boolean`
  - `buildSteps(exercises: Exercise[]) -> Step[]` where `Step = {type: "announce", ex} | {type: "round", ex, round, of} | {type: "wait", say: string}`

- [ ] **Step 1: Write the failing tests** (`node:test` + `node:assert`; load with `createRequire`):
  - `programForDay(new Date(2026,11,7))` (Mon) === "A"; Tue 8th === "B"; Sat 12th === "B"; Sun 13th === null.
  - `isCommand("Continue")`, `isCommand("ok fortsæt")`, `isCommand("I'm ready")` true; `isCommand("hello")`, `isCommand("")` false.
  - `PROGRAMS.A.length === 6 && PROGRAMS.B.length === 6`; `PROGRAMS.A[4]` is Plank, rounds 1, seconds 60.
  - `buildSteps([{name:"X",rounds:3,seconds:60}])` types === `["announce","round","wait","round","wait","round","wait"]`, and the two inner waits say `"Pause. Say continue for round 2"` / `"... round 3"`, the last says `"Say continue for the next exercise"`.
  - `buildSteps([{name:"Y",rounds:0,seconds:0}])` types === `["announce","wait"]`.
- [ ] **Step 2:** Run `node --test` → FAIL (file missing).
- [ ] **Step 3:** Implement `logic.js`. `announce` speaks the name then waits for "ready" (runner's job); `isCommand` splits on non-letters (keep æøå) and checks against the word set.
- [ ] **Step 4:** Run `node --test` → all PASS.

### Task 2: Page shell and home screen

**Files:**
- Create: `index.html` (loads `logic.js` with `<script src>`)

**Interfaces:**
- Consumes: `Logic.PROGRAMS`, `Logic.programForDay`.
- Produces: DOM ids used by Task 3: `#home`, `#session`, `#exName`, `#status`, `#left`, `#round`, `#go`, `#stopBtn`, `#progA`, `#progB`; Number Wall settings sheet with ids identical to `talvaeg.html` (`gap`, `pause`, `count`, `mix`, `show`, voices, own recordings).

- [ ] **Step 1:** Copy `<style>` and the settings/info sheets from `talvaeg.html`. Title "Brain Training", subtitle shows today's program ("Program A – Monday" / "Rest day").
- [ ] **Step 2:** Home: A/B segmented toggle (preselected from `programForDay`; Sunday none selected and Start disabled until picked), list of the 6 exercise names with "3 × 1 min" / "1 min" tags, Start button, "Number wall settings" button. Remove the "Træningstid" slider (duration is fixed by the runner). Translate Talvæg UI text to English.
- [ ] **Step 3:** Session view (hidden until start): exercise name large, status line, round "2 / 3", clock, Stop button. Footer: "Keep the screen on during training."
- [ ] **Step 4:** Open in Playwright at `file://.../index.html`; screenshot home on 390×844 → looks like Talvæg, today's program selected, no console errors.

### Task 3: Voice, Number Wall engine and session runner

**Files:**
- Modify: `index.html` (script)

**Interfaces:**
- Consumes: Task 1 `buildSteps`, `isCommand`; Task 2 ids.
- Produces: `say(text) -> Promise<void>`, `waitForCommand() -> Promise<void>`, `runTimer(seconds) -> Promise<void>`, `runNumberWall(seconds) -> Promise<void>`, `startSession(programKey)`, `stopSession()`.

- [ ] **Step 1:** `say`: `speechSynthesis` with first `en-GB`/`en-US` voice found (fallback default), rate 0.95; resolves on `end` or after a 6 s safety timeout.
- [ ] **Step 2:** `waitForCommand`: start `webkitSpeechRecognition` (`lang en-US`, `continuous`, `interimResults`), resolve on `isCommand(transcript)` or on a tap on `#session`; restart recognition on `end`/`error` while still waiting (Review Focus 1); if unsupported or permission denied, show "Tap to continue" and rely on taps (5). Always stop recognition on resolve.
- [ ] **Step 3:** `runTimer(60)`: updates `#left` every 200 ms from `Date.now()`; Web Audio short beep at 30 s left; speaks "3","2","1" at 3/2/1 s and "stop" at 0.
- [ ] **Step 4:** `runNumberWall(60)`: Talvæg's `playSeq`/`makeSeq`/`loop` (with `VOICE_DATA`) moved over, run until 60 s elapsed, plus the same 3-2-1-stop speech after the current sequence finishes.
- [ ] **Step 5:** `startSession`: acquire wake lock (re-acquire on `visibilitychange`), iterate `buildSteps`: `announce` → `say(name)`, `say("Say ready")`, `waitForCommand()`; `round` → `runTimer` or `runNumberWall` by `ex.kind`; `wait` → `say(text)`, `waitForCommand()`. At end: `say("All done. Well done.")` + Talvæg chime, back to home. A `session` token checked after every await makes `stopSession` abort cleanly (Review Focus 4); taps during `say` do nothing (2).
- [ ] **Step 6:** Playwright smoke test: inject stubs before load (`webkitSpeechRecognition` fake that emits "continue" 300 ms after `start`, `speechSynthesis.speak` that fires `end` immediately), override 60 s to 1 s via `?fast=1` query param read in `runTimer`/`runNumberWall`. Run program B → reaches "All done" with no console errors; press Stop mid-session → home view, no timers firing afterwards.

### Task 4: Install on phone

- [ ] **Step 1:** Add `manifest.json` (name "Brain Training", `display: standalone`, theme `#7F9D87`, one 512 px PNG icon) and link it from `index.html`.
- [ ] **Step 2:** Guide the user: create GitHub repo, upload `index.html`, `logic.js`, `manifest.json`, icon; enable Pages; open URL on Android Chrome → "Add to Home screen"; test "Hey Google, open Brain Training".
- [ ] **Step 3:** Real-device check with the user: commands heard with headphones, screen stays on for a full program.
