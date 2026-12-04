// Full run in a real Chrome with a fake microphone. Needs the app running with
// STT_PROVIDER=mock NOTES_PROVIDER=mock, so it tests our app, not the providers.
import { chromium } from "playwright";

const base = process.env.BASE_URL ?? "http://localhost:3100";
const shots = process.env.SHOTS_DIR;
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL ?? "chrome",
  args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"],
});
const context = await browser.newContext({ permissions: ["microphone"], acceptDownloads: true });
const page = await context.newPage();
const problems = [];
page.on("pageerror", (e) => problems.push(e.message));
page.on("dialog", (d) => d.accept());

const step = (name) => console.log(`ok  ${name}`);
const shot = (name) => shots && page.screenshot({ path: `${shots}/${name}.png`, fullPage: true });

try {
  await page.goto(base);
  await page.getByRole("button", { name: "Record", exact: true }).click();
  const start = page.getByRole("button", { name: "Start recording" });
  if (await start.isEnabled()) throw new Error("recording allowed without consent");
  step("consent required before recording");

  await page.getByLabel("I have told everyone").check();
  await start.click();
  await page.getByText("Recording and transcribing").waitFor();
  if (!(await page.title()).includes("Recording")) throw new Error("tab title has no recording indicator");
  await page.getByText("Simulated transcript").waitFor();
  await page.getByText("Agreed, we launch on Friday.").waitFor({ timeout: 20000 });
  await shot("recording");
  step("live lines appear with indicator and simulated label");

  await page.getByRole("button", { name: "Pause" }).click();
  await page.getByText("Paused. Nothing is being sent.").waitFor();
  await page.getByRole("button", { name: "Resume" }).click();
  step("pause and resume");

  await page.getByRole("button", { name: /Highlight this moment/ }).click();
  await page.getByRole("button", { name: /Highlight this moment \(1\)/ }).waitFor();
  step("highlight a moment");

  // The simulated script says "by Tuesday" and later "after Monday".
  await page.getByText("Which day is the deadline?").waitFor({ timeout: 60000 });
  await page.getByRole("heading", { name: "Notes so far" }).waitFor();
  await shot("live-flag");
  step("notes and a point to confirm appear during the meeting");

  await page.getByRole("button", { name: "Stop and write notes" }).click();
  await page.waitForURL(/\/m\//);
  await page.getByRole("heading", { name: "Action items" }).waitFor();
  await page.getByText(/Notes ready in/).waitFor();
  step("notes written on stop");

  await page.getByRole("heading", { name: "Highlights" }).waitFor();
  await page.getByLabel("What was meant").fill("Tuesday");
  await page.getByRole("button", { name: "Confirm", exact: true }).click();
  await page.getByText("Confirmed: Tuesday").waitFor();
  step("a person confirms the flagged point");

  await page.getByPlaceholder("Type a name").first().fill("Utsav");
  await page.getByPlaceholder("Type a name").first().blur();
  await page.getByRole("option", { name: "Utsav" }).first().waitFor({ state: "attached" });
  step("speaker rename");

  await page.getByRole("button", { name: "Create share link" }).click();
  const link = await page.locator('a[href*="/s/"]').getAttribute("href");
  const viewer = await (await browser.newContext()).newPage();
  viewer.on("pageerror", (e) => problems.push(e.message));
  await viewer.goto(link);
  await viewer.getByRole("heading", { name: "Action items" }).waitFor();
  await viewer.getByText("Utsav").first().waitFor();
  await viewer.getByText("Confirmed: Tuesday").waitFor();
  if (await viewer.getByRole("button", { name: /Delete|share/i }).count()) throw new Error("share page is not read-only");
  const meetingId = page.url().split("/m/")[1];
  const stranger = await viewer.request.get(`${base}/api/meetings/${meetingId}`);
  if (stranger.status() !== 404) throw new Error("another browser can read the meeting");
  step("read-only share link; other browsers cannot open the owner view");
  await shot("notes");

  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: "Download Markdown" }).click()]);
  if (!download.suggestedFilename().endsWith(".md")) throw new Error("no markdown download");
  step("markdown export");

  await page.goto(base);
  await page.getByLabel("Search your meetings").fill("launch");
  await page.locator(".list li").first().waitFor();
  await page.getByLabel("Search your meetings").fill("zzzznotthere");
  await page.getByText("No meeting matches.").waitFor();
  step("search");

  await page.goto(`${base}/m/${meetingId}`);
  await page.getByRole("button", { name: "Delete" }).click();
  await page.waitForURL(`${base}/`);
  const gone = await viewer.goto(link);
  if (gone.status() !== 404) throw new Error("share link still works after delete");
  step("delete removes the meeting and its share link");

  if (problems.length) throw new Error(`page errors: ${problems.join(" | ")}`);
  console.log("ALL PASSED");
} catch (error) {
  console.error("FAILED:", error.message, problems);
  process.exitCode = 1;
  await shot("failure")?.catch(() => {});
} finally {
  await browser.close();
}
