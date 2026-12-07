import type { Metadata } from "next";
import { eventState, EVENT } from "@/lib/crystals";
import { CrystalsApp } from "./CrystalsApp";

/* The 12 Days of Crystals (Andre 2026-12-07). DRAFT copy for Andre's approval. */
export const metadata: Metadata = {
  title: "The 12 Days of Crystals · MakersForge",
  description: "Open a crystal to see how much comes off your next hire with MakersForge, and send gifting crystals to other studios. Live 11 to 23 December.",
  alternates: { canonical: "/12-days-of-crystals" },
  robots: { index: false },
};
// Countdown before 9am UK on 11 Dec, the event after: worked out per request (cached for a minute).
export const revalidate = 60;

export default function CrystalsPage() {
  const opensOn = new Date(EVENT.start).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/London" });
  const state = eventState();
  return <CrystalsApp live={state === "live"} before={state === "before"} startsAt={EVENT.start} opensOn={opensOn} preview={process.env.VERCEL_ENV !== "production"} />;
}
