/**
 * Crystal event emails (lib/crystals). Draft copy for Andre's approval.
 * Gift invites go to someone who didn't ask, so they use leadLayout (with the
 * one-click unsubscribe) and are never sent to the do-not-contact list.
 */
import { layout, leadLayout } from "@/lib/clientEmails";
import { sendMail } from "@/lib/onboarding/mail";
import { bookingUrl } from "@/lib/site";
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

export const crystalUrl = (token: string) => `${SITE}/12-days-of-crystals?t=${encodeURIComponent(token)}`;
/** base: the site the gift was made on (a preview's gifts stay on that preview). */
export const giftUrl = (token: string, base = SITE) => `${base}/12-days-of-crystals?g=${encodeURIComponent(token)}`;

/**
 * After they claim: their code straight away (Andre 2026-12-09: no approval step, the one-per-studio
 * and work-email checks do the vetting), the booking link, and their three gift links.
 */
export function sendClaimed(to: string, studio: string, total: number, token: string, giftLinks: string[] = [], code?: string | null) {
  // Their three gift links, kept in their inbox so they can send them whenever (Andre 2026-12-09)
  const links = giftLinks.length
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 18px;width:100%">${giftLinks
        .map(
          (l, i) =>
            `<tr><td style="padding:10px 14px;border:1px solid #ece6dc;border-radius:12px;background:#faf6ef"><b style="color:${INK}">Gift ${i + 1}</b><br><a href="${l}" style="color:#e14b00;font-size:14px;word-break:break-all">${l}</a></td></tr><tr><td style="height:8px"></td></tr>`,
        )
        .join("")}</table>`
    : "";
  return sendMail({
    to,
    subject: `Your ${gbpText(total)} reward is ready`,
    html: layout(
      h1(`${gbpText(total)} off your next hire.`) +
        (code
          ? p(`Your crystal is claimed for ${esc(studio)}. Your code is <strong>${code}</strong>. Book a search online, or book a call with me and I'll apply it. Either way, book by ${useBy} and it comes off your first hire.`) +
            // Both ways in (Andre 2026-12-09); the call's notes carry the code so Andre knows it came from a crystal
            `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:6px 0 20px"><tr>` +
            `<td bgcolor="#ff5d00" style="border-radius:999px"><a href="${SITE}/start?code=${code}" style="display:inline-block;padding:13px 24px;font-weight:700;font-size:15px;color:#fff;text-decoration:none;border-radius:999px">Book a search</a></td>` +
            `<td style="width:10px"></td>` +
            `<td style="border-radius:999px;border:1px solid #d6cfc4"><a href="${bookingUrl(`Crystal ${code}, ${gbpText(total)} off, for ${studio}`)}" style="display:inline-block;padding:12px 22px;font-weight:700;font-size:15px;color:${INK};text-decoration:none;border-radius:999px">Book a call</a></td>` +
            `</tr></table>`
          : p(`Your crystal is claimed for ${esc(studio)}.`)) +
        p("You've also got three gifting crystals for other studios. Send each link to someone at another mobile game studio. Every one they claim adds £500 to your reward.") +
        links +
        p(`<a href="${crystalUrl(token)}" style="color:#e14b00;font-weight:700">See your crystal</a>`) +
        signoff,
      code ? `Your code is ${code}.` : "Your crystal is claimed.",
    ),
  });
}

export function sendGiftInvite(to: string, fromStudio: string, token: string, base = SITE) {
  return sendMail({
    to,
    subject: `${fromStudio} sent you a crystal`,
    html: leadLayout(
      h1(`${esc(fromStudio)} sent you a crystal.`) +
        p("Open it to see how much comes off your next hire with MakersForge. Anything from £1,000 to £10,000.") +
        button("Open your crystal", giftUrl(token, base)) +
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
    subject: `${giftStudio} claimed your gift`,
    html: layout(
      h1("Your reward just went up.") +
        p(`${esc(giftStudio)} claimed the crystal you sent them, so your reward is now <strong>${gbpText(total)}</strong> off your next hire.`) +
        signoff,
      `Your reward is now ${gbpText(total)}.`,
    ),
  });
}

/** Launch day, to everyone who asked to be told (Friday 11 Dec, 9am UK). */
export function sendLaunch(to: string, token?: string | null) {
  return sendMail({
    to,
    subject: "Your crystals are ready to open",
    html: leadLayout(
      h1("The 12 Days of Crystals is live.") +
        p("Your holiday crystal is ready to open. See how much comes off your next hire, then send your three gifting crystals to other studios.") +
        button("Open your crystal", token ? crystalUrl(token) : `${SITE}/12-days-of-crystals`) +
        signoff,
      "Your holiday crystal is ready to open.",
    ),
  });
}
