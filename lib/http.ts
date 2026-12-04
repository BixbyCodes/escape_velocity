import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";

const COOKIE = "vx_owner";
const hash = (v: string) => createHash("sha256").update(v).digest("hex");

/** No sign-up: each browser gets a secret cookie. We store only its hash. */
export async function owner(create = false): Promise<string | null> {
  const jar = await cookies();
  let secret = jar.get(COOKIE)?.value;
  if (!secret && create) {
    secret = randomBytes(32).toString("base64url");
    jar.set(COOKIE, secret, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
    });
  }
  return secret ? hash(secret) : null;
}

export const fail = (status: number, error: string) => Response.json({ error }, { status });

// Per server process. A shared limit store is needed once there are several copies.
const hits = new Map<string, number[]>();
export function limited(key: string, max: number, windowMs: number): boolean {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  const over = recent.length >= max;
  if (!over) recent.push(now);
  hits.set(key, recent);
  return over;
}

export const clientIp = (req: Request) => req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
