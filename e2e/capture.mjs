// Tab recording and recovery after a refresh, in Chromium. Same server settings as flow.mjs.
import { chromium } from "playwright";

const base = process.env.BASE_URL ?? "http://localhost:3100";
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL ?? "chromium",
  args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream", "--auto-select-tab-capture-source-by-title=Meeting Tab", "--autoplay-policy=no-user-gesture-required"],
});
const context = await browser.newContext({ permissions: ["microphone"] });
const step = (name) => console.log(`ok  ${name}`);

try {
  // A stand-in for a call: a tab that plays a tone.
  const call = await context.newPage();
  await call.goto(`${base}/settings`);
  await call.evaluate(async () => {
    document.title = "Meeting Tab";
    const audio = new AudioContext();
    const tone = audio.createOscillator();
    tone.connect(audio.destination);
    tone.start();
    await audio.resume();
  });

  const page = await context.newPage();
  const sources = new Set();
  page.on("request", (r) => {
    if (r.url().endsWith("/segments")) for (const s of r.postDataJSON().segments) sources.add(s.source);
  });
  const begin = async (mode) => {
    await page.goto(base);
    await page.getByLabel(mode).check();
    await page.getByRole("button", { name: "Record", exact: true }).click();
    await page.getByLabel("I have told everyone").check();
    await page.getByRole("button", { name: "Start recording" }).click();
    await page.getByText("Recording and transcribing").waitFor({ timeout: 15000 });
  };

  await begin("A meeting tab");
  await page.getByText("We need to decide the launch date").waitFor({ timeout: 20000 });
  await page.waitForTimeout(4000);
  if ([...sources].join() !== "tab") throw new Error(`expected tab lines only, got ${[...sources]}`);
  step("tab audio is captured and produces lines");
  await page.getByRole("button", { name: "Stop and write notes" }).click();
  await page.waitForURL(/\/m\//);

  sources.clear();
  await begin("Both (online call)");
  await page.waitForTimeout(8000);
  if (!sources.has("tab") || !sources.has("mic")) throw new Error(`expected both sources, got ${[...sources]}`);
  step("microphone and tab are recorded together");

  // Refresh in the middle of a meeting: the browser warns, and saved lines survive.
  let warned = false;
  page.on("dialog", (d) => {
    warned ||= d.type() === "beforeunload";
    return d.accept();
  });
  await page.reload();
  if (!warned) throw new Error("no warning before leaving a recording");
  await page.locator(".list li a").first().click();
  await page.getByRole("button", { name: "Write notes" }).click();
  await page.getByRole("heading", { name: "Action items" }).waitFor();
  if (!(await page.locator(".transcript li").count())) throw new Error("lines were lost on refresh");
  step("refresh warns first, and saved lines can still become notes");
  console.log("ALL PASSED");
} catch (error) {
  console.error("FAILED:", error.message);
  process.exitCode = 1;
} finally {
  await browser.close();
}
