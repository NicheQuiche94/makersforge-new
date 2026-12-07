import type { Metadata } from "next";
import { eventState, EVENT } from "@/lib/crystals";
import { CrystalsApp } from "./CrystalsApp";

/* The crystal opening event (Andre 2026-12-07). DRAFT copy for Andre's approval. */
export const metadata: Metadata = {
  title: "Open a crystal · MakersForge",
  description: "Open a crystal for up to £10,000 off a hire with MakersForge, and gift a second one to another studio. 12 to 23 December.",
  alternates: { canonical: "/crystals" },
  robots: { index: false },
};
// Whether it's open depends on the date, so work it out per request (cached briefly).
export const revalidate = 300;

export default function CrystalsPage() {
  const opensOn = new Date(EVENT.start).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "Europe/London" });
  return <CrystalsApp live={eventState() === "live"} opensOn={opensOn} preview={process.env.VERCEL_ENV !== "production"} />;
}
