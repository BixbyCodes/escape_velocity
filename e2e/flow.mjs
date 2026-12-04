// Full run in a real Chrome with a fake microphone. Needs the app running with
// STT_PROVIDER=mock NOTES_PROVIDER=mock, so it tests our app, not the providers.
import { chromium } from "playwright";

const base = process.env.BASE_URL ?? "http://localhost:3100";
const shots = process.env.SHOTS_DIR;
const browser = await chromium.launch({
  // Playwright's own Chromium by default. Set BROWSER_CHANNEL=chrome or msedge to test those.
  channel: process.env.BROWSER_CHANNEL ?? "chromium",
  args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"],
});
const context = await browser.newContext({ permissions: ["microphone"], acceptDownloads: true });
const page = await context.newPage();
const problems = [];
page.on("pageerror", (e) => problems.push(e.message));
// Tell a crash of the page or browser apart from a failing check.
page.on("crash", () => problems.push("page crashed"));
browser.on("disconnected", () => problems.push(`browser closed at ${new Date().toISOString()}`));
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
  const permission = page.getByLabel(/prepare next steps/);
  if (await permission.isChecked()) throw new Error("task help must be off until allowed");
  await permission.check();
  const clips = page.getByLabel(/allow saving short audio clips/);
  if (await clips.isChecked()) throw new Error("audio clips must be off until allowed");
  await clips.check();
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

  await page.getByRole("heading", { name: "Slides were mentioned" }).waitFor({ timeout: 30000 });
  await page.getByRole("button", { name: "Make draft slides" }).click();
  await page.getByText(/Draft ready in/).waitFor();
  const [deck] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download PowerPoint" }).click()]);
  if (!deck.suggestedFilename().endsWith(".pptx")) throw new Error("no pptx download");
  await shot("slides");
  step("slides drafted and downloaded while the meeting is still running");

  // A medicine heard in the meeting: no link until the prescriber has checked it.
  await page.getByText("Medicine heard. Check it before sharing.").first().waitFor({ timeout: 60000 });
  if (await page.getByRole("link", { name: "Open medicine link" }).count()) throw new Error("medicine link shown before it was checked");
  await page.getByRole("checkbox", { name: /I am the prescriber/ }).first().check();
  const medicine = await page.getByRole("link", { name: "Open medicine link" }).first().getAttribute("href");
  if (!medicine.includes("Paracetamol")) throw new Error("wrong medicine link");
  await shot("medicine");
  step("task help appears during the meeting; medicine needs a check first");

  // Money owed: the app asks, and saves audio only on a click.
  await page.getByText("Save this clip?").first().waitFor({ timeout: 60000 });
  const stored = [];
  page.on("request", (r) => r.method() === "POST" && r.url().endsWith("/clips") && stored.push(r.url()));
  await page.waitForTimeout(500);
  if (stored.length) throw new Error("audio uploaded without a click");
  await page.getByRole("button", { name: "Save clip" }).first().click();
  await page.getByText("✓ Clip saved").waitFor();
  await shot("clip");
  step("a money line offers a clip, saved only on a click");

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

  await page.getByRole("heading", { name: "Saved moments" }).waitFor();
  const clipUrl = new URL(await page.locator("audio").first().getAttribute("src"), base).toString();
  const audio = await page.request.get(clipUrl);
  if (audio.headers()["content-type"] !== "audio/wav" || (await audio.body()).length < 10000) throw new Error("clip audio missing");
  await page.waitForFunction(() => document.querySelector("audio").duration > 1);
  step("saved clip can be played by its owner");

  await page.getByRole("heading", { name: "How this meeting went" }).waitFor();
  await page.getByRole("heading", { name: "Tips for next time" }).waitFor();
  await page.getByText(/no owner\. Agree who will do/).waitFor();
  await page.getByRole("checkbox", { name: /^Done:/ }).first().check();
  const reminder = await page.getByRole("link", { name: "Google Calendar" }).getAttribute("href");
  if (!reminder.startsWith("https://calendar.google.com/")) throw new Error("no calendar link");
  step("meeting facts, tick off a task, calendar link");

  await page.getByRole("button", { name: "Find feedback said in this meeting" }).click();
  await page.getByRole("button", { name: "This is about me, keep it" }).first().waitFor();
  if ((await (await page.request.get(`${base}/api/growth`)).json()).points.length) throw new Error("a point was saved before being accepted");
  while (await page.getByRole("button", { name: "This is about me, keep it" }).count()) {
    const before = await page.getByRole("button", { name: "This is about me, keep it" }).count();
    await page.getByRole("button", { name: "This is about me, keep it" }).first().click();
    await page.waitForFunction((n) => document.querySelectorAll(".suggestion").length < n, before);
  }
  step("feedback suggestions are kept only when accepted");

  await page.getByRole("button", { name: "Create share link" }).click();
  const link = await page.locator('a[href*="/s/"]').getAttribute("href");
  const viewer = await (await browser.newContext()).newPage();
  viewer.on("pageerror", (e) => problems.push(e.message));
  await viewer.goto(link);
  await viewer.getByRole("heading", { name: "Action items" }).waitFor();
  await viewer.getByText("Utsav").first().waitFor();
  await viewer.getByText("Confirmed: Tuesday").waitFor();
  if (await viewer.getByText(/Feedback for you|Tips for next time/).count()) throw new Error("share page exposes private growth");
  if (await viewer.getByRole("button", { name: /Delete|share/i }).count()) throw new Error("share page is not read-only");
  const meetingId = page.url().split("/m/")[1];
  const stranger = await viewer.request.get(`${base}/api/meetings/${meetingId}`);
  if (stranger.status() !== 404) throw new Error("another browser can read the meeting");
  if (await viewer.locator("audio").count()) throw new Error("share page exposes audio");
  if ((await viewer.request.get(clipUrl)).status() !== 404) throw new Error("another browser can play the clip");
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

  await page.goto(`${base}/growth`);
  await page.getByText("You should let others finish speaking.").first().waitFor();
  await page.getByRole("button", { name: "Make this my focus" }).first().click();
  await page.getByRole("heading", { name: /Current focus/ }).waitFor();
  await page.getByRole("button", { name: "Partly" }).click();
  await page.getByText(/partly/).last().waitFor();
  await page.getByLabel("Feedback").fill("Great preparation");
  await page.getByRole("button", { name: "Save" }).click();
  await page.getByText("Great preparation").waitFor();
  await shot("growth");
  step("growth list, focus, check-in and typed point");

  await page.goto(base);
  await page.getByRole("heading", { name: "Before your next meeting" }).waitFor();
  await page.getByText("Your focus:").waitFor();
  await page.getByText("Last time:").waitFor();
  await page.getByLabel("Question about past meetings").fill("what about the report?");
  await page.getByRole("button", { name: "Ask" }).click();
  await page.getByText(/Simulated answer\./).waitFor();
  await shot("home");
  step("briefing and asking past meetings");

  await page.goto(`${base}/settings`);
  await page.getByLabel("Keep full transcripts for").selectOption("90");
  await page.getByText("Saved.").waitFor();
  await page.getByPlaceholder("Channel webhook URL").fill("https://example.com/not-discord");
  await page.getByRole("button", { name: "Send a test message" }).click();
  await page.getByText("That address is not allowed.").waitFor();
  await page.getByPlaceholder("Channel webhook URL").fill("");
  step("settings: retention, and unsafe address refused");

  await page.goto(`${base}/m/${meetingId}`);
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await page.waitForURL(`${base}/`);
  const gone = await viewer.goto(link);
  if (gone.status() !== 404) throw new Error("share link still works after delete");
  if ((await page.request.get(clipUrl)).status() !== 404) throw new Error("clip survived deleting the meeting");
  step("delete removes the meeting, its share link and its audio");

  // Without the extra permission, no drafts or medicine fields appear or are stored.
  await page.goto(base);
  await page.getByRole("button", { name: "Record", exact: true }).click();
  await page.getByLabel("I have told everyone").check();
  await page.getByRole("button", { name: "Start recording" }).click();
  await page.getByText("Please take the medicine Paracetamol after food.").waitFor({ timeout: 30000 });
  await page.getByRole("button", { name: "Stop and write notes" }).click();
  await page.waitForURL(/\/m\//);
  await page.getByRole("heading", { name: "Action items" }).waitFor();
  const plain = await (await page.request.get(`${base}/api/meetings/${page.url().split("/m/")[1]}`)).json();
  if (plain.meeting.notes.actions.some((a) => a.help) || (await page.getByText("Medicine heard").count())) {
    throw new Error("task help produced without permission");
  }
  step("no task help without permission");

  if (await page.getByRole("heading", { name: "Saved moments" }).count()) throw new Error("clip saved without permission");
  const refused = await page.request.post(`${base}/api/meetings/${page.url().split("/m/")[1]}/clips`, { data: { startMs: 0, endMs: 100, text: "x", audio: "UklGRg==" } });
  if (refused.status() !== 403) throw new Error("server accepted audio without permission");
  step("server refuses audio without permission");

  if (problems.length) throw new Error(`page errors: ${problems.join(" | ")}`);
  console.log("ALL PASSED");
} catch (error) {
  console.error("FAILED:", error.message, problems);
  process.exitCode = 1;
  await shot("failure")?.catch(() => {});
} finally {
  await browser.close();
}
