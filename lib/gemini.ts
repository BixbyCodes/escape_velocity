/** Google Gemini, used when there is no Claude key. Plain HTTPS: no extra package. */

type Json = Record<string, unknown>;

/** Gemini accepts a small part of JSON Schema. Drop the rest and spell "null" its way. */
export function toGeminiSchema(node: Json): Json {
  const out: Json = {};
  const types = Array.isArray(node.type) ? (node.type as string[]) : node.type ? [node.type as string] : [];
  const real = types.filter((t) => t !== "null");
  if (real.length) out.type = real[0];
  if (types.includes("null")) out.nullable = true;
  if (node.description) out.description = node.description;
  if (node.enum) out.enum = (node.enum as unknown[]).map(String);
  if (node.items) out.items = toGeminiSchema(node.items as Json);
  if (node.properties) {
    const keys = Object.keys(node.properties as Json);
    out.properties = Object.fromEntries(keys.map((k) => [k, toGeminiSchema((node.properties as Json)[k] as Json)]));
    // Keeps the field order steady, which Google says makes answers more consistent.
    out.propertyOrdering = keys;
    if (node.required) out.required = node.required;
  }
  return out;
}

export class GeminiError extends Error {}
export class GeminiBusy extends GeminiError {}

// Measured 2026-12-04: the first answers in about 4 s. Bigger models think too long for a live meeting.
// The free tier counts requests per model, so a second model is a real spare when the first is full.
const MODELS = ["gemini-3.5-flash", "gemini-3.1-flash-lite", "gemini-flash-lite-latest"];

export async function askGemini(schema: Json, system: string, content: string, signal?: AbortSignal): Promise<string> {
  const models = process.env.NOTES_MODEL ? [process.env.NOTES_MODEL] : MODELS;
  for (const [i, model] of models.entries()) {
    try {
      return await callGemini(model, schema, system, content, signal);
    } catch (error) {
      // Busy or temporarily unavailable: try the next model. Anything else is a real failure.
      if (!(error instanceof GeminiBusy) || i === models.length - 1) throw error;
      console.warn(`gemini ${model} busy, trying ${models[i + 1]}`);
    }
  }
  throw new GeminiError("The AI service is not available.");
}

async function callGemini(model: string, schema: Json, system: string, content: string, signal?: AbortSignal): Promise<string> {
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method: "POST",
    headers: { "x-goog-api-key": process.env.GEMINI_API_KEY!, "Content-Type": "application/json" },
    signal,
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: "user", parts: [{ text: content }] }],
      generationConfig: { responseMimeType: "application/json", responseSchema: toGeminiSchema(schema) },
    }),
  });

  const body = (await res.json().catch(() => ({}))) as Json;
  if (!res.ok) {
    const error = (body.error ?? {}) as { status?: string; message?: string };
    if (res.status === 429 || res.status === 503) throw new GeminiBusy("The free AI service is busy right now. Wait a minute and try again.");
    console.error("gemini failed:", res.status, error.status, error.message?.slice(0, 200));
    throw new GeminiError("The AI service refused the request.");
  }

  const candidate = ((body.candidates as Json[]) ?? [])[0];
  const reason = candidate?.finishReason as string | undefined;
  if (!candidate || reason === "SAFETY" || reason === "PROHIBITED_CONTENT") throw new GeminiError("The AI service declined this request.");
  if (reason === "MAX_TOKENS") throw new GeminiError("The answer was cut off. Please try again.");

  // Models that think return their reasoning as extra parts; only the answer has no `thought` flag.
  const parts = ((candidate.content as Json)?.parts as Json[]) ?? [];
  const text = parts.filter((p) => !p.thought && typeof p.text === "string").map((p) => p.text as string).join("");
  if (!text.trim()) throw new GeminiError("The AI service returned nothing.");
  return text;
}
