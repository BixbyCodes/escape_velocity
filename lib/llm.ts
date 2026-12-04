import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import type { z } from "zod";

export class NotConfigured extends Error {}

export const isMock = () => process.env.NOTES_PROVIDER === "mock";

/** One request that must answer with JSON matching `schema`. */
export async function askModel<T>(schema: z.ZodType<T>, system: string, content: string): Promise<T> {
  if (!process.env.ANTHROPIC_API_KEY) throw new NotConfigured("The notes service is not configured (ANTHROPIC_API_KEY).");
  const model = process.env.NOTES_MODEL || "claude-opus-5-5";
  const client = new Anthropic();
  const response = await client.beta.messages.create({
    model,
    max_tokens: 16000,
    // Server-side retry on another model if this one declines; not offered for every model.
    ...(model === "claude-opus-5-5" ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const } : {}),
    system,
    output_config: {
      effort: "low", // people are waiting
      // The SDK helper removes schema rules the API does not accept (such as number limits).
      format: { type: "json_schema", schema: zodOutputFormat(schema).schema },
    },
    messages: [{ role: "user", content }],
  });
  if (response.stop_reason === "refusal") throw new Error("The AI service declined this request.");
  if (response.stop_reason === "max_tokens") throw new Error("The answer was cut off. Please try again.");
  const text = response.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
  return schema.parse(JSON.parse(text));
}
