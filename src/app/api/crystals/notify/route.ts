import { createAdminClient } from "@/lib/supabase/admin";
import { EVENT } from "@/lib/crystals";

/** POST { email } → on the list for the launch email (Friday 11 Dec, 9am UK). */
export const runtime = "nodejs";

export async function POST(req: Request) {
  const d = await req.json().catch(() => ({}));
  if (d.website) return Response.json({ ok: true }); // bots
  const email = String(d.email || "").trim().toLowerCase().slice(0, 200);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return Response.json({ error: "Please check your email address." }, { status: 400 });
  const { error } = await createAdminClient().from("crystal_waitlist").upsert({ email, event: EVENT.id }, { onConflict: "email", ignoreDuplicates: true });
  if (error) return Response.json({ error: "That didn't go through. Please try again." }, { status: 500 });
  return Response.json({ ok: true });
}
