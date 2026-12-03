import type { Metadata } from "next";

/* The landing page (/plan) is public and indexed. The app screens under it
   (studio, roles, the email gate) set noindex in their own layouts. */
export const metadata: Metadata = {
  title: "Free hiring planner for mobile games and app studios | MakersForge",
  description: "Plan your hire before you go to market. Get the brief, a dated timeline, an interview plan, a salary range and a job ad that sells the role, free.",
  alternates: { canonical: "/plan" },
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
