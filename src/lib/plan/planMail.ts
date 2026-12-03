/** The "open your hiring plans" email (server only). DRAFT copy for Andre. */
import { sendMail } from "@/lib/onboarding/mail";
import { leadLayout } from "@/lib/clientEmails";
import { withPlan } from "@/lib/leadToken";

export const plansLink = (origin: string, email: string) => withPlan(`${origin}/plan/start?utm_source=email&utm_medium=plan&utm_campaign=return`, email);
export const planButton = (href: string, label: string) =>
  `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:6px 0 16px"><tr><td bgcolor="#ff5d00" style="border-radius:999px"><a href="${href}" style="display:inline-block;padding:13px 24px;font-weight:700;font-size:15px;color:#fff;text-decoration:none;border-radius:999px">${label}</a></td></tr></table>`;

export function sendPlansLink(origin: string, email: string) {
  const html = leadLayout(
    `<p style="margin:0 0 14px">Hi there,</p>
<p style="margin:0 0 14px">Here's the link to your hiring plans. It opens them on any device:</p>
${planButton(plansLink(origin, email), "Open your hiring plans →")}
<p style="margin:0 0 14px">Any questions, just reply. It comes straight to me.</p>
<p style="margin:0 0 14px">Andre<br><span style="color:#5b5f69;font-size:14px">Founder, MakersForge</span></p>`,
    "Your hiring plans",
  );
  return sendMail({ to: email, subject: "Your hiring plans from MakersForge", html });
}
