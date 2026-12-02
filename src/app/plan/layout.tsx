import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Hiring plan | MakersForge",
  description: "Plan every hire before you go to market.",
  robots: { index: false, follow: false },
};

/* The planner has its own toolbar, so the site nav is hidden everywhere under /plan.
   The site footer shows on the landing page and the email gate, and is hidden only
   inside the app screens (the chat workspace and the full-screen plan), which mark
   themselves with data-plan-full. */
const HIDE = `body:has([data-plan-app]) nav[aria-label="Primary"], body:has([data-plan-full]) footer#contact { display: none !important; }`;

export default function PlanLayout({ children }: { children: React.ReactNode }) {
  return (
    <div data-plan-app>
      <style>{HIDE}</style>
      {children}
    </div>
  );
}
