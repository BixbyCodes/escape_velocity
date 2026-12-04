import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import type { z } from "zod";
import { askGemini } from "./gemini";

export class NotConfigured extends Error {}

export const isMock = () => process.env.NOTES_PROVIDER === "mock";

/** Whichever AI service has a key. Claude first, because its answers are steadier. */
export function provider(): "claude" | "gemini" | null {
  if (process.env.ANTHROPIC_API_KEY) return "claude";
  if (process.env.GEMINI_API_KEY) return "gemini";
  return null;
}

async function askClaude(schema: Record<string, unknown>, system: string, content: string): Promise<string> {
  const model = process.env.NOTES_MODEL || "claude-opus-5-5";
  const response = await new Anthropic().beta.messages.create({
    model,
    max_tokens: 16000,
    // Server-side retry on another model if this one declines; not offered for every model.
    ...(model === "claude-opus-5-5" ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const } : {}),
    system,
    output_config: { effort: "low", format: { type: "json_schema", schema } }, // low effort: people are waiting
    messages: [{ role: "user", content }],
  });
  if (response.stop_reason === "refusal") throw new Error("The AI service declined this request.");
  if (response.stop_reason === "max_tokens") throw new Error("The answer was cut off. Please try again.");
  return response.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
}

/** One request that must answer with JSON matching `schema`. */
export async function askModel<T>(schema: z.ZodType<T>, system: string, content: string): Promise<T> {
  const which = provider();
  if (!which) throw new NotConfigured("The notes service is not configured (ANTHROPIC_API_KEY or GEMINI_API_KEY).");
  // The SDK helper removes schema rules the API does not accept (such as number limits).
  const json = zodOutputFormat(schema).schema as Record<string, unknown>;
  const text = which === "claude" ? await askClaude(json, system, content) : await askGemini(json, system, content);
  return schema.parse(JSON.parse(text));
}
