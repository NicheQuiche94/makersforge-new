import type { Metadata } from "next";
import { StagesA, StagesB, StagesC } from "@/components/sections/stages/Variants";

export const metadata: Metadata = { title: "Three stages: options | MakersForge", robots: { index: false, follow: false } };

/* Andre's review page (2026-12-02): three treatments of the three-stages section. */
const LABEL = (t: string) => (
  <p style={{ maxWidth: 1180, margin: "0 auto", padding: "40px 24px 0", fontWeight: 800, color: "#c2410c" }}>{t}</p>
);

export default function StagesLab() {
  return (
    <>
      {LABEL("A · Spectrum core: hover a card to open “What you get”")}
      <StagesA />
      {LABEL("B · Expanding row: hover a stage to grow it")}
      <StagesB />
      {LABEL("C · Plan cards: hover a card to slide the details up")}
      <StagesC />
    </>
  );
}
