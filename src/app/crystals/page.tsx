import type { Metadata } from "next";
import { CrystalsApp } from "./CrystalsApp";

/* The crystal opening event (Andre 2026-12-07). DRAFT copy for Andre's approval. */
export const metadata: Metadata = {
  title: "Open a crystal · MakersForge",
  description: "Open a crystal for up to £10,000 off a hire with MakersForge, and gift a second one to another studio. 12 to 23 December.",
  alternates: { canonical: "/crystals" },
  robots: { index: false },
};

export default function CrystalsPage() {
  return <CrystalsApp />;
}
