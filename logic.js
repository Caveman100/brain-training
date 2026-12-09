// Pure logic, no DOM. Loaded by index.html (globalThis.Logic) and by logic.test.mjs (module.exports).
(function () {
  const PROGRAMS = {
    A: [
      { name: "Throw ball on wall", rounds: 3, seconds: 60 },
      { name: "Bead bang", rounds: 0, seconds: 0 },
      { name: "Follow finger back and forth", rounds: 0, seconds: 0 },
      { name: "Follow finger in stretched arm", rounds: 0, seconds: 0 },
      { name: "Plank", rounds: 1, seconds: 60 },
      { name: "Lunges", rounds: 0, seconds: 0 },
    ],
    B: [
      { name: "Number wall", rounds: 3, seconds: 60, kind: "numberwall" },
      { name: "80s dance move with a ball", rounds: 0, seconds: 0 },
      { name: "Eye jumps sideways", rounds: 0, seconds: 0 },
      { name: "Eye jumps, focus shift", rounds: 0, seconds: 0 },
      { name: "Look at a point while moving head sideways", rounds: 3, seconds: 60 },
      { name: "Burpees", rounds: 0, seconds: 0 },
    ],
  };

  // getDay(): 0 = Sunday
  const programForDay = date => [null, "A", "B", "A", "B", "A", "B"][date.getDay()];

  const COMMANDS = new Set(["ready", "continue", "next", "go", "start", "parat", "klar", "fortsæt", "videre", "næste"]);
  const isCommand = text => (text || "").toLowerCase().split(/[^a-zæøå]+/).some(w => COMMANDS.has(w));

  function buildSteps(exercises) {
    const steps = [];
    exercises.forEach((ex, i) => {
      steps.push({ type: "announce", ex });
      const end = i === exercises.length - 1 ? "Say continue to finish" : "Say continue for the next exercise";
      for (let r = 1; r <= ex.rounds; r++) {
        steps.push({ type: "round", ex, round: r, of: ex.rounds });
        steps.push({ type: "wait", say: r < ex.rounds ? "Pause. Say continue for round " + (r + 1) : end });
      }
      if (!ex.rounds) steps.push({ type: "wait", say: end });
    });
    return steps;
  }

  const api = { PROGRAMS, programForDay, isCommand, buildSteps };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else globalThis.Logic = api;
})();
