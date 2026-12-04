import type { Target } from "../send";
import { api } from "./api";

/** Kept only in this browser; our server never stores these secrets. */
export type Connections = { discord: string; telegramToken: string; telegramChat: string; webhook: string; auto: boolean };

export const EMPTY: Connections = { discord: "", telegramToken: "", telegramChat: "", webhook: "", auto: false };
const KEY = "vinxa.connections";

export function loadConnections(): Connections {
  try {
    return { ...EMPTY, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") };
  } catch {
    return EMPTY;
  }
}

export const saveConnections = (c: Connections) => localStorage.setItem(KEY, JSON.stringify(c));

export function chatTargets(c: Connections): Target[] {
  const list: Target[] = [];
  if (c.discord) list.push({ target: "discord", url: c.discord });
  if (c.telegramToken && c.telegramChat) list.push({ target: "telegram", token: c.telegramToken, chatId: c.telegramChat });
  return list;
}

export const sendTo = (to: Target, what: "meeting" | "focus" | "test", meetingId?: string) => api("/api/send", "POST", { to, what, meetingId });
