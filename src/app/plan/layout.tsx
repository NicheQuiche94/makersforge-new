import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Hiring plan | MakersForge",
  description: "Plan every hire before you go to market.",
  robots: { index: false, follow: false },
};

/* The app runs without the marketing site's nav and footer. */
const HIDE = `body:has([data-plan-app]) nav[aria-label="Primary"], body:has([data-plan-app]) footer#contact { display: none !important; }`;

export default function PlanLayout({ children }: { children: React.ReactNode }) {
  return (
    <div data-plan-app>
      <style>{HIDE}</style>
      {children}
    </div>
  );
}
