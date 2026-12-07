/**
 * The Talent Directory application (Andre 2026-12-03): what we ask people who
 * want MakersForge to represent them. Shared by the /join form and /api/join,
 * so both always agree. Built around the directory profile template
 * (docs/talent-profile-template.md): role, background, location, rates,
 * experience, motivations, plus pay for the salary survey (with consent).
 */
export const DISCIPLINES = ["UA and growth", "Product", "Game design", "Engineering", "Art", "Something else"] as const;
export const SENIORITY = ["Junior", "Mid-level", "Senior", "Lead", "Head of or above"] as const;
export const OPEN_TO = ["Permanent", "Contract", "Both"] as const;
export const AVAILABILITY = ["Available now", "Available with notice", "Happy where I am, but open to the right thing"] as const;
export const WORKING = ["Remote", "Hybrid", "On-site"] as const;
export const PAY_CURRENCIES = ["GBP", "EUR", "USD"] as const;
export const PAY_PERIOD = ["a year", "a day"] as const;

/** Every field, with the ones we must have. Long text is capped so one form can't flood the inbox. */
export const FIELDS = {
  name: { required: true, max: 120 },
  email: { required: true, max: 200 },
  linkedin: { required: true, max: 300 },
  location: { required: true, max: 160 },
  portfolio: { required: false, max: 300 },
  discipline: { required: true, max: 200 },
  role: { required: true, max: 160 },
  seniority: { required: true, max: 40 },
  years: { required: true, max: 10 },
  mobileYears: { required: false, max: 10 },
  shipped: { required: false, max: 2000 },
  skills: { required: false, max: 1500 },
  experience: { required: true, max: 8000 },
  proudest: { required: false, max: 4000 },
  openTo: { required: true, max: 40 },
  availability: { required: true, max: 80 },
  notice: { required: false, max: 80 },
  working: { required: false, max: 80 },
  whyMobile: { required: true, max: 3000 },
  next: { required: false, max: 3000 },
  currency: { required: false, max: 3 },
  payPeriod: { required: false, max: 10 },
  payNow: { required: false, max: 40 },
  payWant: { required: false, max: 40 },
  payMin: { required: false, max: 40 },
  surveyConsent: { required: false, max: 5 },
  game: { required: false, max: 120 },
  colour: { required: false, max: 60 },
  song: { required: false, max: 160 },
  consent: { required: true, max: 5 },
} as const;
export type Field = keyof typeof FIELDS;
export type Application = Partial<Record<Field, string>>;

/** 4MB: Vercel refuses requests over 4.5MB before our code runs, and the CV travels with the rest of the form (2026-12-07 bug: 4.5–5MB CVs failed silently). */
export const MAX_CV_BYTES = 4 * 1024 * 1024;

/** Labels for the email Andre gets, in the order of the form. */
export const LABELS: Record<Field, string> = {
  name: "Name", email: "Email", linkedin: "LinkedIn", location: "Based in", portfolio: "Portfolio or website",
  discipline: "Discipline", role: "Role", seniority: "Seniority", years: "Years in discipline", mobileYears: "Years in mobile",
  shipped: "Games or apps worked on", skills: "Tools and skills", experience: "Experience", proudest: "Proudest of",
  openTo: "Open to", availability: "Availability", notice: "Notice", working: "Working", whyMobile: "Why mobile", next: "Next role",
  currency: "Currency", payPeriod: "Pay is", payNow: "Pay now", payWant: "Wants", payMin: "Lowest they'd take", surveyConsent: "Salary survey consent",
  game: "Favourite game", colour: "Favourite colour", song: "Favourite song", consent: "Consent to store and contact",
};
