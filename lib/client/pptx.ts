import type { Deck } from "../slides";

/** Builds the PowerPoint file in the browser. Text only. */
export async function buildPptx(deck: Deck) {
  const { default: PptxGenJS } = await import("pptxgenjs");
  const pptx = new PptxGenJS();
  pptx.layout = "LAYOUT_WIDE";
  const cover = pptx.addSlide();
  cover.background = { color: "1A2E31" };
  cover.addText(deck.title, { x: 0.8, y: 2.4, w: 11.7, h: 1.8, fontSize: 40, bold: true, color: "FFFFFF" });
  cover.addText(deck.simulated ? "SIMULATED draft" : "Draft made from a meeting. Check before use.", { x: 0.8, y: 4.4, w: 11.7, h: 0.5, fontSize: 16, color: "CFE0E3" });
  for (const s of deck.slides) {
    const slide = pptx.addSlide();
    slide.addText(s.title, { x: 0.8, y: 0.5, w: 11.7, h: 1, fontSize: 30, bold: true, color: "2A5B6B" });
    slide.addText(s.bullets.map((text) => ({ text, options: { bullet: true, breakLine: true } })), { x: 0.8, y: 1.8, w: 11.7, h: 5, fontSize: 20, color: "1A2E31", valign: "top" });
  }
  return pptx;
}

export async function downloadPptx(deck: Deck) {
  const name = deck.title.replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "") || "slides";
  await (await buildPptx(deck)).writeFile({ fileName: `${name}.pptx` });
}
