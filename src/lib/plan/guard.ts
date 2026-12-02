/**
 * Guards for the planner's API routes (2026-12-02). Every call must carry the
 * email-unlock token (lib/lead), verified against its HMAC, and chat is rate
 * limited per person so nobody can run up the Claude bill. The limit is kept
 * in memory, so it is per server instance: a brake, not a hard quota.
 */
import { leadId } from "@/lib/leadToken";

export function verifyLead(token: string | null | undefined): string | null {
  const [b, id] = String(token || "").split(".");
  if (!b || !id) return null;
  try {
    const email = Buffer.from(b, "base64url").toString("utf8");
    return /^\S+@\S+\.\S+$/.test(email) && leadId(email) === id ? email : null;
  } catch {
    return null;
  }
}

const hits = new Map<string, number[]>();
/** True if this person may make another call: at most `perWindow` in `windowMs`, and `perDay` a day. */
export function allow(key: string, perWindow = 40, windowMs = 10 * 60_000, perDay = 300): boolean {
  const now = Date.now();
  const day = 24 * 60 * 60_000;
  const list = (hits.get(key) || []).filter((t) => now - t < day);
  if (list.length >= perDay || list.filter((t) => now - t < windowMs).length >= perWindow) {
    hits.set(key, list);
    return false;
  }
  list.push(now);
  hits.set(key, list);
  return true;
}
