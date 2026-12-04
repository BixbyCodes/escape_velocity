import type { Meeting } from "./types";

export type Target =
  | { target: "discord"; url: string }
  | { target: "telegram"; token: string; chatId: string }
  | { target: "webhook"; url: string };

export class SendError extends Error {}

// Only these hosts can be called, so this server cannot be used to reach anything else.
const WEBHOOK_HOSTS = [/\.atlassian\.net$/, /^automation\.atlassian\.com$/, /^api-private\.atlassian\.com$/, /^dev\.azure\.com$/, /\.visualstudio\.com$/];

function safeUrl(value: string, allowed: (url: URL) => boolean): string {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new SendError("That is not a valid address.");
  }
  if (url.protocol !== "https:" || url.username || url.password || url.port || !allowed(url)) throw new SendError("That address is not allowed.");
  return url.toString();
}

export function meetingMessage(meeting: Meeting, shareUrl: string | null): string {
  const n = meeting.notes;
  const lines = [`📝 ${meeting.title}`];
  if (n) {
    lines.push(n.simulated ? "(SIMULATED notes)" : "", n.summary);
    if (n.decisions.length) lines.push("", "Decisions:", ...n.decisions.map((d) => `• ${d.text}`));
    const open = n.actions.filter((a) => !a.done);
    if (open.length) lines.push("", "To do:", ...open.map((a) => `• ${a.text} (${a.owner ?? "unassigned"}${a.due ? `, due ${a.due}` : ""})`));
    const unsure = (n.flags ?? []).filter((f) => !f.answer && !f.dismissed);
    if (unsure.length) lines.push("", "Please confirm:", ...unsure.map((f) => `⚠ ${f.question}`));
  }
  if (shareUrl) lines.push("", shareUrl);
  return lines.filter((l, i) => l !== "" || i > 1).join("\n");
}

export function buildRequest(to: Target, text: string, data: unknown): { url: string; body: unknown } {
  if (to.target === "discord") {
    const url = safeUrl(to.url, (u) => u.hostname === "discord.com" && u.pathname.startsWith("/api/webhooks/"));
    // Words from a transcript must never ping people.
    return { url, body: { content: text.slice(0, 1990), allowed_mentions: { parse: [] } } };
  }
  if (to.target === "telegram") {
    if (!/^\d{5,}:[A-Za-z0-9_-]{30,}$/.test(to.token) || !/^(-?\d{3,}|@\w{4,})$/.test(to.chatId)) {
      throw new SendError("Check the Telegram bot token and chat ID.");
    }
    return { url: `https://api.telegram.org/bot${to.token}/sendMessage`, body: { chat_id: to.chatId, text: text.slice(0, 4000) } };
  }
  return { url: safeUrl(to.url, (u) => WEBHOOK_HOSTS.some((h) => h.test(u.hostname))), body: data };
}

export async function send(to: Target, text: string, data: unknown, fetcher: typeof fetch = fetch) {
  const { url, body } = buildRequest(to, text, data);
  const res = await fetcher(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    redirect: "error",
    signal: AbortSignal.timeout(10_000),
  }).catch(() => null);
  if (!res?.ok) throw new SendError(`The other service did not accept the message${res ? ` (${res.status})` : ""}.`);
}
