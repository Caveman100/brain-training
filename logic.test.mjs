import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const { PROGRAMS, programForDay, isCommand, buildSteps } = createRequire(import.meta.url)("./logic.js");

test("programForDay", () => {
  assert.equal(programForDay(new Date(2026, 11, 7)), "A");  // Mon
  assert.equal(programForDay(new Date(2026, 11, 8)), "B");  // Tue
  assert.equal(programForDay(new Date(2026, 11, 9)), "A");  // Wed
  assert.equal(programForDay(new Date(2026, 11, 12)), "B"); // Sat
  assert.equal(programForDay(new Date(2026, 11, 13)), null); // Sun
});

test("isCommand", () => {
  assert.ok(isCommand("Continue"));
  assert.ok(isCommand("ok fortsæt"));
  assert.ok(isCommand("I'm ready"));
  assert.ok(!isCommand("hello"));
  assert.ok(!isCommand(""));
  assert.ok(!isCommand("starting")); // whole words only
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
