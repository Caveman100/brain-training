// Browser smoke test (run via Playwright MCP browser_run_code_unsafe with filename).
// Fakes speech in/out, runs program B in fast mode to the end, then checks Stop mid-session.
async (page) => {
  const url = "file:///" + "C:/Users/hebsg/OneDrive/Documents/3 Projekter/Spil/Digitale spil/Hjernetystelses øvelser/index.html?fast=1";
  await page.addInitScript(() => {
    window.__spoken = [];
    window.__recStarts = 0;
    speechSynthesis.speak = u => { window.__spoken.push(u.text); setTimeout(() => u.onend && u.onend(), 10); };
    window.webkitSpeechRecognition = window.SpeechRecognition = class {
      start() {
        window.__recStarts++;
        this._t = setTimeout(() => this.onresult && this.onresult({ resultIndex: 0, results: [[{ transcript: "ok continue" }]] }), 300);
      }
      abort() { clearTimeout(this._t); }
      stop() { clearTimeout(this._t); }
    };
  });
  const errors = [];
  page.on("pageerror", e => errors.push(String(e)));
  await page.goto(url);
  await page.getByRole("button", { name: "Program B" }).click();
  await page.getByRole("button", { name: "Start" }).click();
  await page.waitForFunction(() => window.__spoken.includes("All done. Well done."), null, { timeout: 90000 });
  await page.waitForSelector("#home:not([hidden])");
  const spoken = await page.evaluate(() => window.__spoken);

  // Stop mid-session: start again, stop during the first number-wall round
  await page.evaluate(() => { window.__spoken = []; });
  await page.getByRole("button", { name: "Start" }).click();
  await page.waitForFunction(() => !document.getElementById("stage").hidden, null, { timeout: 10000 });
  await page.getByRole("button", { name: "Stop" }).click();
  const after = await page.evaluate(() => window.__spoken.length);
  await page.waitForTimeout(3000);
  const later = await page.evaluate(() => ({ n: window.__spoken.length, home: !document.getElementById("home").hidden }));

  return {
    errors,
    spokenCount: spoken.length,
    spoken,
    stopOk: later.home && later.n === after,
  };
}
