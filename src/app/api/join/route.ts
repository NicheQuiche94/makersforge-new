import { createAdminClient } from "@/lib/supabase/admin";
import { sendMail, ANDRE } from "@/lib/onboarding/mail";
import { layout } from "@/lib/clientEmails";
import { toAndre } from "@/lib/chat/telegram";
import { FIELDS, LABELS, MAX_CV_BYTES, type Application, type Field } from "@/lib/talentApply";

/**
 * POST /api/join: an application to the Talent Directory (Andre 2026-12-03).
 * Saved in talent_applications (makersforge-portal), with a queue number:
 * how many are waiting, this one included. Andre gets every answer plus the
 * CV by email and a Telegram ping. The applicant gets a thank-you email.
 */
export const runtime = "nodejs";

const hits = new Map<string, number[]>();
const tooMany = (ip: string) => {
  const now = Date.now();
  const list = (hits.get(ip) || []).filter((t) => now - t < 60 * 60_000);
  list.push(now);
  hits.set(ip, list);
  return list.length > 5;
};
const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (tooMany(ip)) return Response.json({ error: "That's a few applications from here already. Email andre@makersforge.gg if something went wrong." }, { status: 429 });

  const form = await req.formData().catch(() => null);
  if (!form) return Response.json({ error: "That didn't come through. Please try again." }, { status: 400 });
  // A hidden field people can't see: bots fill it in, people don't.
  if (String(form.get("website") || "")) return Response.json({ ok: true, queue: 0 });

  const app: Application = {};
  for (const [k, def] of Object.entries(FIELDS) as [Field, { required: boolean; max: number }][]) {
    const v = form.getAll(k).map((x) => String(x).trim()).filter(Boolean).join(", ").slice(0, def.max);
    if (def.required && !v) return Response.json({ error: `Please fill in ${LABELS[k].toLowerCase()}.` }, { status: 400 });
    if (v) app[k] = v;
  }
  const email = app.email!.toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(email)) return Response.json({ error: "Please check your email address." }, { status: 400 });

  const cv = form.get("cv");
  let attachment: { filename: string; content: Buffer } | null = null;
  if (cv && typeof cv === "object" && "size" in cv && cv.size > 0) {
    if (cv.size > MAX_CV_BYTES) return Response.json({ error: "Your CV needs to be under 4MB. You can also email it to andre@makersforge.gg." }, { status: 400 });
    attachment = { filename: (cv as File).name || "cv.pdf", content: Buffer.from(await (cv as File).arrayBuffer()) };
  }

  // Save it, with a place in the queue.
  let queue = 0;
  const hasDb = !!process.env.NEXT_PUBLIC_PORTAL_SUPABASE_URL && !!process.env.PORTAL_SUPABASE_SERVICE_ROLE_KEY;
  if (hasDb) {
    const db = createAdminClient();
    const { count } = await db.from("talent_applications").select("id", { count: "exact", head: true }).eq("status", "new");
    queue = (count ?? 0) + 1;
    // The CV is kept too (private bucket), so scripts/talent-intake.mjs can draft the profile from it (Andre 2026-12-09).
    let cvPath: string | null = null;
    if (attachment) {
      const path = `${crypto.randomUUID()}/${attachment.filename.replace(/[^\w.\- ]+/g, "_").slice(-120)}`;
      const up = await db.storage.from("talent-cvs").upload(path, attachment.content, { contentType: (cv as File).type || "application/pdf" });
      if (up.error) console.error("join cv upload", up.error.message);
      else cvPath = path;
    }
    const { error } = await db.from("talent_applications").insert({ email, name: app.name, discipline: app.discipline, queue, data: { ...app, cv: attachment?.filename ?? null, cvPath } });
    if (error) {
      console.error("join save", error);
      return Response.json({ error: "That didn't save. Please try again in a minute." }, { status: 500 });
    }
  } else console.warn("join: no portal Supabase keys locally, application not saved", email);

  // Every answer to Andre, with the CV attached.
  const rows = (Object.keys(LABELS) as Field[])
    .filter((k) => app[k])
    .map((k) => `<tr><td style="padding:6px 14px 6px 0;color:#6b6b6b;font-weight:700;vertical-align:top;white-space:nowrap">${LABELS[k]}</td><td style="padding:6px 0;white-space:pre-wrap">${esc(app[k]!)}</td></tr>`)
    .join("");
  await sendMail({
    to: ANDRE,
    subject: `Directory application #${queue || "?"}: ${app.name}, ${app.role}`,
    html: `<div style="font-family:Arial,sans-serif;font-size:14px;line-height:1.5;color:#0e0f11"><p><b>${esc(app.name!)}</b> wants to join the Talent Directory. Number ${queue || "?"} in the queue.</p><table style="border-collapse:collapse">${rows}</table>${attachment ? "<p>CV attached.</p>" : "<p>No CV attached.</p>"}</div>`,
    replyTo: email,
    attachments: attachment ? [attachment] : undefined,
  }).catch((e) => console.error("join mail to Andre", e));

  // The thank-you. DRAFT copy for Andre, in his words.
  const first = app.name!.split(/\s+/)[0];
  await sendMail({
    to: email,
    subject: "Thanks for applying to the MakersForge Talent Directory",
    html: layout(
      `<p style="margin:0 0 14px">Hi ${esc(first)},</p>
<p style="margin:0 0 14px">Thank you for applying to be part of the MakersForge Talent Directory. We'll be in touch with you as soon as we can.</p>
<p style="margin:0 0 14px">We're just a one man band, but we'll try and get through as many as we can, as soon as we can.${queue ? ` You're number ${queue} in the queue.` : ""}</p>
<p style="margin:0 0 14px">If anything changes in the meantime, or there's something you'd like to add, just reply to this email.</p>
<p style="margin:0 0 14px">Andre<br><span style="color:#5b5f69;font-size:14px">Founder, MakersForge</span></p>`,
      "Thanks for applying to the MakersForge Talent Directory",
    ).replace(/ · <a href="[^"]*\/account"[^>]*>Your client portal<\/a>/, ""), // candidates have no client portal
  }).catch((e) => console.error("join mail to applicant", e));

  if (process.env.VERCEL_ENV === "production") await toAndre(`🎮 Directory application #${queue}\n${app.name}, ${app.role} (${app.discipline})\n${app.location}`).catch(() => {});
  return Response.json({ ok: true, queue });
}
