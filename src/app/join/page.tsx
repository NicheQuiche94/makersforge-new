import type { Metadata } from "next";
import { JoinForm } from "./JoinForm";

/* Talent Directory sign-up (Andre 2026-12-03). DRAFT copy for Andre, lifted from his own words. */
export const metadata: Metadata = {
  title: "Join the Talent Directory · MakersForge",
  description: "Want MakersForge to represent you for roles in mobile games and apps? Tell Andre about your experience. He'll book a call before your profile goes live.",
  alternates: { canonical: "/join" },
};

export default function JoinPage() {
  return <JoinForm />;
}
