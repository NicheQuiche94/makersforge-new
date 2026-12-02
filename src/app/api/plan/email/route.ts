import { NextResponse } from "next/server";
import { sendEmail } from "@/lib/email";
import { buildPack, packEmail } from "@/lib/plan/pack";
import type { Company, Role } from "@/lib/plan/model";

/* Emails the hiring pack. The email is rebuilt here from the plan data, never from client HTML. */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { email?: string; company?: Company; role?: Role } | null;
  const email = String(body?.email || "").trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return NextResponse.json({ error: "Enter a valid email" }, { status: 400 });
  if (!body?.company || !body?.role) return NextResponse.json({ error: "Missing plan" }, { status: 400 });
  const pack = buildPack(body.role, body.company);
  if (!pack) return NextResponse.json({ error: "Finish the brief first" }, { status: 400 });
  const sent = await sendEmail({ to: email, subject: `Your hiring pack: ${pack.title}`, html: packEmail(pack), replyTo: "andre@makersforge.gg" }).catch(() => ({ success: false }));
  if (!sent?.success) return NextResponse.json({ error: "Couldn't send just now. Try again in a minute." }, { status: 500 });
  return NextResponse.json({ ok: true });
}
