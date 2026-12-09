// Browser smoke test (run via Playwright MCP browser_run_code_unsafe with filename).
// Fakes speech in/out and runs program B in fast mode (1 s rounds). Returns {ok, failures, ...}.
async (shared) => {
  const page = await shared.context().newPage(); // fresh tab: init scripts from earlier runs would stack up
  const url = "file:///" + "C:/Users/hebsg/OneDrive/Documents/3 Projekter/Spil/Digitale spil/Hjernetystelses øvelser/index.html?fast=1";
  await page.addInitScript(() => {
    window.__spoken = [];
    window.__answers = [];  // what the fake user says at each wait; default "continue"
    window.__dings = 0;     // confirmation sound = oscillator at 784 Hz
    // init scripts pile up across MCP runs on the same page: count from one place only
    window.__oscFreqs = window.__oscFreqs || (() => {
      const start = OscillatorNode.prototype.start;
      OscillatorNode.prototype.start = function (...a) { if (this.frequency.value === 784) window.__dings++; return start.apply(this, a); };
      return true;
    })();
    window.__ms = {}; // captured Media Session handlers = headset buttons
    if (navigator.mediaSession) navigator.mediaSession.setActionHandler = (a, h) => { window.__ms[a] = h; };
    speechSynthesis.speak = u => { window.__spoken.push(u.text); setTimeout(() => u.onend && u.onend(), 10); };
    window.webkitSpeechRecognition = window.SpeechRecognition = class {
      start() {
        this._t = setTimeout(() => this.onresult && this.onresult({ resultIndex: 0, results: [[{ transcript: window.__answers.shift() || "continue" }]] }), 300);
      }
      abort() { clearTimeout(this._t); }
    };
  });
  const errors = [], failures = [];
  const check = (name, cond, got) => { if (!cond) failures.push(name + ": " + JSON.stringify(got)); };
  page.on("pageerror", e => errors.push(String(e)));
  const run = async answers => {
    await page.evaluate(a => { window.__spoken = []; window.__dings = 0; window.__answers = a; }, answers);
    await page.getByRole("button", { name: "Start" }).click();
    await page.waitForFunction(() => window.__spoken.includes("All done. Well done."), null, { timeout: 90000 });
    await page.waitForSelector("#home:not([hidden])");
    return page.evaluate(() => ({ spoken: window.__spoken, dings: window.__dings }));
  };

  await page.goto(url);
  await page.getByRole("button", { name: "Program B" }).click();

  // 1. Full run: after a round only "Stop" is spoken, never a pause prompt
  const full = await run([]);
  check("full run order", JSON.stringify(full.spoken) === JSON.stringify([
    "Number wall", "Say ready", "Stop", "Stop", "Stop",
    "80s dance move with a ball", "Eye jumps sideways", "Eye jumps, focus shift",
    "Look at a point while moving head sideways", "Say ready", "Stop", "Stop", "Stop",
    "Burpees", "All done. Well done."]), full.spoken);
  check("one ding per command (12 waits)", full.dings === 12, full.dings);

  // 2. Skip at "ready" of Number wall, and skip DURING round 1 of the head exercise.
  //    The fake mic answers every listen, timers included ("continue" during a timer must be ignored: see run 1).
  const skip = await run(["skip", "continue", "continue", "continue", "ready", "skip"]);
  check("skip run order", JSON.stringify(skip.spoken) === JSON.stringify([
    "Number wall", "Say ready",
    "80s dance move with a ball", "Eye jumps sideways", "Eye jumps, focus shift",
    "Look at a point while moving head sideways", "Say ready",
    "Burpees", "All done. Well done."]), skip.spoken); // skip during round 1: no "Stop"

  // 3. Stop mid number wall: nothing more is spoken (click via DOM: the button moves while numbers show)
  await page.evaluate(() => { window.__spoken = []; window.__answers = []; });
  await page.getByRole("button", { name: "Start" }).click();
  await page.waitForFunction(() => !document.getElementById("stage").hidden, null, { timeout: 10000 });
  const before = await page.evaluate(() => { document.getElementById("stopBtn").click(); return window.__spoken.length; });
  await page.waitForTimeout(3000);
  const after = await page.evaluate(() => ({ n: window.__spoken.length, home: !document.getElementById("home").hidden }));
  check("stop", after.home && after.n === before, after);

  // 4. Headset: mic hears nothing useful ("hmm"); any button = continue while waiting
  const headset = async (button, expectFn) => {
    await page.evaluate(() => { window.__spoken = []; window.__answers = ["hmm"]; });
    await page.getByRole("button", { name: "Start" }).click();
    await page.waitForFunction(() => window.__spoken.includes("Say ready"));
    await page.waitForTimeout(600); // fake mic has answered "hmm" by now
    if (button) await page.evaluate(b => window.__ms[b](), button);
    else await page.keyboard.press("MediaPlayPause");
    const ok = await page.waitForFunction(expectFn, null, { timeout: 5000 }).then(() => true, () => false);
    await page.evaluate(() => document.getElementById("stopBtn").click());
    return ok;
  };
  check("headset press starts the round", await headset("pause", () => !document.getElementById("stage").hidden), "stage never shown");
  check("headset double press (next track) also starts the round", await headset("nexttrack", () => !document.getElementById("stage").hidden), "stage never shown");
  check("headset media key starts the round", await headset(null, () => !document.getElementById("stage").hidden), "stage never shown");

  // 4a. One-button headset: play/pause while Number wall runs skips to the next exercise
  await page.evaluate(() => { window.__spoken = []; window.__answers = ["ready"]; });
  await page.getByRole("button", { name: "Start" }).click();
  await page.waitForFunction(() => !document.getElementById("stage").hidden, null, { timeout: 10000 });
  await page.evaluate(() => window.__ms.play());
  check("headset press during Number wall skips", await page.waitForFunction(() => window.__spoken.includes("80s dance move with a ball") && !window.__spoken.includes("Stop"), null, { timeout: 3000 }).then(() => true, () => false), "no skip");
  await page.evaluate(() => document.getElementById("stopBtn").click());

  // 4b. Voice commands off: the mic is never opened, the headset button still starts the round
  await page.evaluate(() => { window.__recStarts = 0; const S = window.SpeechRecognition.prototype.start; window.SpeechRecognition.prototype.start = function(){ window.__recStarts++; return S.call(this); }; });
  await page.locator("#voiceCmd").evaluate(el => el.click());
  check("voice off: headset starts the round", await headset("play", () => !document.getElementById("stage").hidden), "stage never shown");
  check("voice off: mic never opened", await page.evaluate(() => window.__recStarts === 0), "opened");
  await page.locator("#voiceCmd").evaluate(el => el.click());

  // 5. Training controls: tapping the black screen shows Continue/Skip/Settings/Stop
  await page.waitForSelector("#home:not([hidden])");
  await page.locator("h1").click();
  check("tap on start screen does not start", await page.evaluate(() => !document.body.classList.contains("running")), "started");
  await page.evaluate(() => { window.__spoken = []; window.__answers = ["hmm"]; });
  await page.getByRole("button", { name: "Start" }).click();
  await page.waitForFunction(() => window.__spoken.includes("Say ready"));
  check("black screen", await page.evaluate(() => getComputedStyle(document.body).backgroundColor === "rgb(0, 0, 0)"), "not black");
  check("buttons hidden before tap", await page.evaluate(() => getComputedStyle(document.getElementById("controls")).opacity === "0"), "visible");
  await page.mouse.click(195, 100);
  await page.waitForFunction(() => getComputedStyle(document.getElementById("controls")).opacity === "1");
  await page.getByRole("button", { name: "Next" }).click();
  check("Next while waiting = continue (round starts)", await page.waitForFunction(() => !document.getElementById("stage").hidden, null, { timeout: 5000 }).then(() => true, () => false), "no");
  await page.mouse.click(195, 100);
  await page.getByRole("button", { name: "Settings" }).click();
  check("Settings button stops and shows start screen", await page.evaluate(() => !document.body.classList.contains("running") && !document.getElementById("home").hidden), "not home");

  // 5a. Headset press (same path as the Next button) during a running timer = skip to the next exercise (program A: Throw ball on wall, 1 s rounds)
  await page.getByRole("button", { name: "Program A" }).click();
  await page.evaluate(() => { window.__spoken = []; window.__answers = ["ready", "hmm"]; }); // "hmm" = mic hears nothing during the timer
  await page.getByRole("button", { name: "Start" }).click();
  await page.waitForFunction(() => document.getElementById("left").textContent === "0:01" && window.__spoken.includes("Say ready"));
  await page.evaluate(() => window.__ms.pause()); // one-button headset press
  check("headset press during timer skips the exercise", await page.waitForFunction(() => window.__spoken.includes("Headbang") && !window.__spoken.includes("Stop"), null, { timeout: 3000 }).then(() => true, () => false), "no skip");
  await page.evaluate(() => document.getElementById("stopBtn").click());
  await page.getByRole("button", { name: "Program B" }).click();

  // 5b. Edit exercise 1 of program B: name + 1 round; used in training and kept after reload
  const first = page.locator("#list li").first();
  await first.locator("input").fill("Wall numbers");
  await first.locator("input").press("Tab");
  await first.locator("select").first().selectOption("1");
  await page.reload();
  await page.getByRole("button", { name: "Program B" }).click();
  check("edit kept after reload", await page.locator("#list li input").first().inputValue() === "Wall numbers", "lost");
  const edited = await run([]);
  check("edited name and rounds used", JSON.stringify(edited.spoken.slice(0, 4)) === JSON.stringify(["Wall numbers", "Say ready", "Stop", "80s dance move with a ball"]), edited.spoken.slice(0, 4));
  await page.getByRole("button", { name: "Reset exercises to default" }).click();
  await page.getByRole("button", { name: "Tap again to reset all exercises" }).click();
  check("reset restores defaults", await page.locator("#list li input").first().inputValue() === "Number wall", "not reset");
  check("no page errors", errors.length === 0, errors);
  await page.close();

  // 6. Installed app (standalone) starts today's program on open, without a tap.
  //    Browser tab must NOT auto-start: covered by runs 1-5 above (they start from the home screen).
  const app = await shared.context().newPage();
  await app.addInitScript(() => {
    const mm = window.matchMedia.bind(window);
    window.matchMedia = q => q.includes("standalone") ? { matches: true, media: q, addEventListener(){}, removeEventListener(){} } : mm(q);
    window.__spoken = [];
    speechSynthesis.speak = u => { window.__spoken.push(u.text); setTimeout(() => u.onend && u.onend(), 10); };
    window.webkitSpeechRecognition = class { start(){} abort(){} };
    // installed apps may play sound without a tap: pretend audio is allowed
    Object.defineProperty(AudioContext.prototype, "state", { get: () => "running" });
  });
  await app.goto(url);
  const auto = await app.waitForFunction(() => !document.getElementById("session").hidden, null, { timeout: 5000 }).then(() => true, () => false);
  const said = await app.evaluate(() => window.__spoken.slice(0, 2));
  check("installed app auto-starts", auto && /^Program [AB]$/.test(said[0]), { auto, said });
  await app.close();

  // 7. Phone/installed app: black from the first frame; if sound needs a tap, "Tap to start" on black, tap starts
  const app2 = await shared.context().newPage();
  await app2.addInitScript(() => {
    const mm = window.matchMedia.bind(window);
    window.matchMedia = q => q.includes("standalone") ? { matches: true, media: q, addEventListener(){}, removeEventListener(){} } : mm(q);
    document.addEventListener("DOMContentLoaded", () => { window.__firstPaintBlack = document.body.classList.contains("running") || new Date().getDay() === 0; });
    speechSynthesis.speak = u => { setTimeout(() => u.onend && u.onend(), 10); };
    window.webkitSpeechRecognition = class { start(){} abort(){} };
  });
  await app2.goto(url);
  check("black on first frame", await app2.evaluate(() => window.__firstPaintBlack), "white first");
  if (new Date().getDay() !== 0) {
    const tw = await app2.waitForFunction(() => document.body.classList.contains("tapwait") && getComputedStyle(document.getElementById("tapStart")).display === "flex"
      && getComputedStyle(document.body).backgroundColor === "rgb(0, 0, 0)", null, { timeout: 5000 }).then(() => true, () => false);
    check("refused sound shows Tap to start on black", tw, "no tap prompt");
    await app2.mouse.click(195, 300);
    check("tap starts training", await app2.waitForFunction(() => !document.getElementById("session").hidden, null, { timeout: 3000 }).then(() => true, () => false), "not started");
  }
  await app2.close();
  return { ok: failures.length === 0, failures };
}
