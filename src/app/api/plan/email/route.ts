import { NextResponse } from "next/server";
import { sendMail } from "@/lib/onboarding/mail";
import { leadLayout } from "@/lib/clientEmails";
import { planButton, plansLink } from "@/lib/plan/planMail";
import { buildPack, packEmail } from "@/lib/plan/pack";
import { allow, verifyLead } from "@/lib/plan/guard";
import type { Company, Role } from "@/lib/plan/model";

/* Emails the hiring pack. The email is rebuilt here from the plan data, never from client HTML,
   and only ever goes to the address that unlocked the planner (so it can't be used to send to others). */
export async function POST(req: Request) {
  const email = verifyLead(req.headers.get("x-mf-lead"));
  if (!email) return NextResponse.json({ error: "Start from makersforge.gg/plan to use the planner." }, { status: 401 });
  if (!allow(`email:${email}`, 5, 10 * 60_000, 20)) return NextResponse.json({ error: "You've sent a few already. Try again in a little while." }, { status: 429 });
  const body = (await req.json().catch(() => null)) as { company?: Company; role?: Role } | null;
  if (!body?.company || !body?.role) return NextResponse.json({ error: "Missing plan" }, { status: 400 });
  const pack = buildPack(body.role, body.company);
  if (!pack) return NextResponse.json({ error: "Finish the brief first" }, { status: 400 });
  // The lead layout adds the one-click unsubscribe, like every other lead email.
  const sent = await sendMail({ to: email, subject: `Your hiring pack: ${pack.title}`, html: leadLayout(packEmail(pack) + `<p style="margin:22px 0 6px">Your plans are saved, so you can open them on any device:</p>${planButton(plansLink(process.env.VERCEL_ENV === "production" ? "https://www.makersforge.gg" : new URL(req.url).origin, email), "Back to your hiring plans →")}`, "Your hiring pack"), replyTo: "andre@makersforge.gg" }).catch(() => null);
  if (!sent) return NextResponse.json({ error: "Couldn't send just now. Try again in a minute." }, { status: 500 });
  // dev: the local test server has no email key, so it saves the email instead of sending it.
  return NextResponse.json({ ok: true, to: email, dev: "dev" in sent && !!sent.dev });
}
