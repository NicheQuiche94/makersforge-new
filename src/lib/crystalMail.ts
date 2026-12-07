/**
 * Crystal event emails (lib/crystals). Draft copy for Andre's approval.
 * Gift invites go to someone who didn't ask, so they use leadLayout (with the
 * one-click unsubscribe) and are never sent to the do-not-contact list.
 */
import { layout, leadLayout } from "@/lib/clientEmails";
import { sendMail } from "@/lib/onboarding/mail";
import { EVENT, gbpText } from "@/lib/crystals";

const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://www.makersforge.gg";
const INK = "#16181d";
const DIM = "#5b5f69";
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const h1 = (t: string) => `<h1 style="margin:0 0 14px;font-size:24px;line-height:1.25;color:${INK}">${t}</h1>`;
const p = (t: string) => `<p style="margin:0 0 14px">${t}</p>`;
const button = (label: string, href: string) =>
  `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:6px 0 20px"><tr><td bgcolor="#ff5d00" style="border-radius:999px"><a href="${href}" style="display:inline-block;padding:13px 24px;font-weight:700;font-size:15px;color:#fff;text-decoration:none;border-radius:999px">${label}</a></td></tr></table>`;
const signoff = p(`Andre<br><span style="color:${DIM};font-size:14px">Founder, MakersForge</span>`);
const useBy = new Date(`${EVENT.useBy}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

export const crystalUrl = (token: string) => `${SITE}/crystals?t=${encodeURIComponent(token)}`;
export const giftUrl = (token: string) => `${SITE}/crystals?g=${encodeURIComponent(token)}`;

export function sendCrystalLink(to: string, studio: string, token: string) {
  return sendMail({
    to,
    subject: "Your crystal is ready to open",
    html: layout(
      h1("Your crystal is ready.") +
        p(`Here's the crystal for ${esc(studio)}. Open it to see how much comes off your next hire.`) +
        button("Open your crystal", crystalUrl(token)) +
        p("Once it's open you'll get a second crystal to gift to another studio.") +
        signoff,
      "Open it to see how much comes off your next hire.",
    ),
  });
}

export function sendGiftInvite(to: string, fromStudio: string, token: string) {
  return sendMail({
    to,
    subject: `${fromStudio} sent you a crystal`,
    html: leadLayout(
      h1(`${esc(fromStudio)} sent you a crystal.`) +
        p("Open it to see how much comes off your next hire with MakersForge. Anything from £1,000 to £10,000.") +
        button("Open your crystal", giftUrl(token)) +
        signoff,
      `${fromStudio} sent you a crystal.`,
    ),
  });
}

export function sendApproved(to: string, total: number, code: string) {
  const link = `${SITE}/start?code=${code}`;
  return sendMail({
    to,
    subject: `Your ${gbpText(total)} reward is ready`,
    html: layout(
      h1(`${gbpText(total)} off your next hire.`) +
        p(`Your reward is confirmed. Your code is <strong>${code}</strong>, and it's already in the link below. Book a search by ${useBy} to use it.`) +
        button("Book a search", link) +
        signoff,
      `Your code is ${code}.`,
    ),
  });
}

export function sendDeclined(to: string) {
  return sendMail({
    to,
    subject: "About your crystal",
    html: layout(
      h1("About your crystal.") +
        p("This event is for mobile game studios that haven't hired with us before, so I can't confirm this reward. If I've got that wrong, just reply and I'll take another look.") +
        signoff,
      "About your crystal.",
    ),
  });
}

export function sendPowerUp(to: string, giftStudio: string, total: number) {
  return sendMail({
    to,
    subject: `${giftStudio} opened your gift`,
    html: layout(
      h1("Your reward just went up.") +
        p(`${esc(giftStudio)} opened the crystal you sent them, so your reward is now <strong>${gbpText(total)}</strong> off your next hire.`) +
        signoff,
      `Your reward is now ${gbpText(total)}.`,
    ),
  });
}
