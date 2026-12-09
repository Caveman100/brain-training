// Pure logic, no DOM. Loaded by index.html (globalThis.Logic) and by logic.test.mjs (module.exports).
(function () {
  const PROGRAMS = {
    A: [
      { name: "Throw ball on wall", rounds: 3, seconds: 60 },
      { name: "Headbang", rounds: 0, seconds: 0 },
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

  const GO = new Set(["ready", "continue", "next", "go", "start", "parat", "klar", "fortsæt", "videre", "næste"]);
  const SKIP = new Set(["skip", "spring"]);
  // -> "skip" | "go" | null. Skip wins if both are heard.
  function command(text) {
    const words = (text || "").toLowerCase().split(/[^a-zæøå]+/);
    if (words.some(w => SKIP.has(w))) return "skip";
    return words.some(w => GO.has(w)) ? "go" : null;
  }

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

  // User edits (from localStorage, so untrusted) laid over the defaults. Same rows, same kind; bad values ignored.
  function mergePrograms(defaults, saved) {
    const num = (v, lo, hi) => (typeof v === "number" && isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v))) : null);
    const out = {};
    for (const key of Object.keys(defaults)) {
      const rows = saved && typeof saved === "object" && Array.isArray(saved[key]) ? saved[key] : [];
      out[key] = defaults[key].map((d, i) => {
        const s = rows[i] && typeof rows[i] === "object" ? rows[i] : {};
        const name = typeof s.name === "string" && s.name.trim() ? s.name.trim().slice(0, 60) : d.name;
        const rounds = num(s.rounds, 0, 10) ?? d.rounds;
        const seconds = num(s.seconds, 5, 600) ?? (rounds && !d.seconds ? 60 : d.seconds);
        return { ...d, name, rounds, seconds };
      });
    }
    return out;
  }

  const api = { PROGRAMS, programForDay, command, buildSteps, mergePrograms };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else globalThis.Logic = api;
})();
