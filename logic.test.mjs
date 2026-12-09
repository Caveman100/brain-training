import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const { PROGRAMS, programForDay, command, buildSteps, mergePrograms } = createRequire(import.meta.url)("./logic.js");

test("programForDay", () => {
  assert.equal(programForDay(new Date(2026, 11, 7)), "A");  // Mon
  assert.equal(programForDay(new Date(2026, 11, 8)), "B");  // Tue
  assert.equal(programForDay(new Date(2026, 11, 9)), "A");  // Wed
  assert.equal(programForDay(new Date(2026, 11, 12)), "B"); // Sat
  assert.equal(programForDay(new Date(2026, 11, 13)), null); // Sun
});

test("command", () => {
  assert.equal(command("Continue"), "go");
  assert.equal(command("ok fortsæt"), "go");
  assert.equal(command("I'm ready"), "go");
  assert.equal(command("Skip"), "skip");
  assert.equal(command("skip it, continue"), "skip"); // skip wins
  assert.equal(command("hello"), null);
  assert.equal(command(""), null);
  assert.equal(command("starting"), null); // whole words only
});

test("PROGRAMS", () => {
  assert.equal(PROGRAMS.A.length, 6);
  assert.equal(PROGRAMS.B.length, 6);
  assert.deepEqual(PROGRAMS.A[4], { name: "Plank", rounds: 1, seconds: 60 });
  assert.equal(PROGRAMS.B[0].kind, "numberwall");
  assert.equal(PROGRAMS.B[0].rounds, 3);
});

test("buildSteps timed 3 rounds", () => {
  const s = buildSteps([{ name: "X", rounds: 3, seconds: 60 }]);
  assert.deepEqual(s.map(x => x.type), ["announce", "round", "wait", "round", "wait", "round", "wait"]);
  assert.equal(s[2].say, "Pause. Say continue for round 2");
  assert.equal(s[4].say, "Pause. Say continue for round 3");
  assert.equal(s[6].say, "Say continue to finish"); // only exercise = last one
  assert.deepEqual([s[3].round, s[3].of], [2, 3]);
});

test("buildSteps untimed and last exercise", () => {
  const s = buildSteps([{ name: "Y", rounds: 0, seconds: 0 }, { name: "Z", rounds: 0, seconds: 0 }]);
  assert.deepEqual(s.map(x => x.type), ["announce", "wait", "announce", "wait"]);
  assert.equal(s[1].say, "Say continue for the next exercise");
  assert.equal(s[3].say, "Say continue to finish");
});

test("mergePrograms: saved edits override defaults, kind is kept", () => {
  const saved = { B: [{ name: "Wall numbers", rounds: 1, seconds: 90 }] };
  const p = mergePrograms(PROGRAMS, saved);
  assert.deepEqual(p.B[0], { name: "Wall numbers", rounds: 1, seconds: 90, kind: "numberwall" });
  assert.deepEqual(p.B[1], PROGRAMS.B[1]);   // untouched rows keep defaults
  assert.deepEqual(p.A, PROGRAMS.A);
  assert.equal(PROGRAMS.B[0].name, "Number wall"); // defaults not mutated
});

test("mergePrograms: bad saved data falls back to defaults", () => {
  assert.deepEqual(mergePrograms(PROGRAMS, null), PROGRAMS);
  assert.deepEqual(mergePrograms(PROGRAMS, "junk"), PROGRAMS);
  const p = mergePrograms(PROGRAMS, { A: [{ name: "  ", rounds: -3, seconds: 99999 }, { rounds: "x" }] });
  assert.equal(p.A[0].name, PROGRAMS.A[0].name); // blank name ignored
  assert.equal(p.A[0].rounds, 0);                 // clamped 0..10
  assert.equal(p.A[0].seconds, 600);              // clamped 5..600
  assert.equal(p.A[1].rounds, PROGRAMS.A[1].rounds);
});

test("mergePrograms: timed exercise with rounds but no seconds gets 60 s", () => {
  const p = mergePrograms(PROGRAMS, { A: [null, { rounds: 2 }] });
  assert.deepEqual([p.A[1].rounds, p.A[1].seconds], [2, 60]);
});
