import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { preview } from "vite";

// Exercise the built site, including the hashed Wasm URL under the Pages base.
const server = await preview({ preview: { host: "127.0.0.1", port: 0 } });
let browser;
try {
  browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 860 } });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const loaded = page.waitForResponse((r) => r.url().endsWith(".wasm"));
  await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/faction-economies/`);
  const wasm = await loaded;
  assert.equal(wasm.status(), 200);
  assert.match(new URL(wasm.url()).pathname, /^\/faction-economies\/assets\//);
  assert.match(wasm.headers()["content-type"], /^application\/wasm/);
  await page.getByText("Day 0", { exact: true }).waitFor();

  const click = (selector) => page.locator(selector).click();
  await click("[data-open=trade]");
  await page.selectOption("#target", "cidhna_mine");
  await page.fill("#delta", "-20");
  await page.press("#delta", "Enter");
  await click("#connections [data-id=markarth]");
  assert.equal(await page.textContent("#value"), "47.3");
  for (let i = 0; i < 4; i++) await click('[data-days="7"]');
  await click('[data-days="1"]');
  await click("#view-metro");
  assert.equal(await page.textContent("#day"), "Day 30");
  assert.equal(await page.textContent("#value"), "40.3");

  await click("#reset");
  await click("#confirm");
  await click('[data-days="30"]');
  await click("[data-open=ledger]");
  await click("#entries [data-id=markarth]");
  assert.equal(await page.textContent("#value"), "45.0");
  await click("[data-open=events]");
  await page.getByText("Famine in the Reach").click();
  await click("#close");
  await click("[data-open=settings]");
  await page.locator("#noise").press("Home");
  await click("#close");
  await click(".date");
  await click("#next-season");
  assert.equal(await page.textContent("#day"), "Day 76");
  assert.equal(await page.textContent("#value"), "40.6");
  await click('[data-days="365"]');
  assert.equal(await page.textContent("#day"), "Day 441");
  assert.equal(await page.textContent("#value"), "40.5");
  assert.deepEqual(errors, []);
  await page.route("**/*.wasm", (route) => route.abort());
  await page.reload();
  await page.getByText("The simulation could not start.", { exact: false }).waitFor();
  console.log("Production browser replay and load failure notice passed");
} finally {
  await browser?.close();
  await server.close();
}
