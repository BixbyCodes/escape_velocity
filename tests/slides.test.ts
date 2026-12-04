import { expect, it } from "vitest";
import { buildPptx } from "@/lib/client/pptx";
import { MENTIONS_SLIDES } from "@/lib/mentions";
import { draftSlides } from "@/lib/slides";

it("notices when slides are mentioned, not look-alike words", () => {
  for (const text of ["We will make the PPT", "Prepare a presentation by Friday", "add one slide"]) expect(MENTIONS_SLIDES.test(text)).toBe(true);
  for (const text of ["The kids went on the slideway", "Our present plan"]) expect(MENTIONS_SLIDES.test(text)).toBe(false);
});

it("drafts a deck and builds a real PowerPoint file", async () => {
  process.env.NOTES_PROVIDER = "mock";
  const deck = await draftSlides([{ id: "a", source: "mic", speakerKey: "mic:0", startMs: 0, endMs: 1, text: "Agreed, we launch Friday." }], {});
  expect(deck.slides[0].bullets).toEqual(["Agreed, we launch Friday."]);
  const file = (await (await buildPptx(deck)).write({ outputType: "nodebuffer" })) as Buffer;
  expect(file.subarray(0, 2).toString()).toBe("PK"); // a .pptx is a zip file
  expect(file.length).toBeGreaterThan(5000);
});
