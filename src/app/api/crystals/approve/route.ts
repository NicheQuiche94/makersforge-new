import { timingSafeEqual } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { gbpText, sign } from "@/lib/crystals";
import { sendApproved, sendDeclined } from "@/lib/crystalMail";

/** GET ?id&ok=1|0&sig: Andre's approve / decline link from Telegram (signed, so only his message works). */
export const runtime = "nodejs";
const page = (msg: string) =>
  new Response(`<!doctype html><meta name="viewport" content="width=device-width"><body style="font:18px/1.5 system-ui;background:#f5f1ea;color:#0e0f11;display:grid;place-items:center;min-height:90vh;margin:0;padding:24px;text-align:center"><p>${msg}</p>`, {
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const id = q.get("id") || "";
  const ok = q.get("ok") === "1" ? 1 : 0;
  const want = Buffer.from(sign(`${id}:${ok}`));
  const got = Buffer.from(q.get("sig") || "");
  if (want.length !== got.length || !timingSafeEqual(want, got)) return page("That link isn't valid.");
  const db = createAdminClient();
  const { data: c } = await db.from("crystals").select("*").eq("id", id).maybeSingle();
  if (!c || !c.gbp) return page("Crystal not found.");
  // Codes go out on claim now (Andre 2026-12-09), so this link mostly revokes one that's already approved.
  if (c.status === "declined") return page(`Already revoked: ${c.studio || c.domain}.`);
  if (ok && c.status === "approved") return page(`Already approved: ${c.studio || c.domain}.`);
  if (!ok && c.used_at) return page(`${c.studio || c.domain} has already used ${c.code} on a booking, so it can't be revoked here.`);
  await db.from("crystals").update({ status: ok ? "approved" : "declined", approved_at: new Date().toISOString() }).eq("id", id);
  if (ok) await sendApproved(c.email, c.gbp + (c.power_up ?? 0), c.code);
  else await sendDeclined(c.email);
  return page(ok ? `Approved. ${c.studio || c.domain} has been sent ${c.code} for ${gbpText(c.gbp + (c.power_up ?? 0))}.` : `Revoked. ${c.code} no longer works, and ${c.studio || c.domain} has been told.`);
}
