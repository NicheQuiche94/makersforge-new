import type { Metadata } from "next";

/* An app screen of the hiring planner: private to the person using it, never indexed. */
export const metadata: Metadata = { title: "Hiring plan | MakersForge", robots: { index: false, follow: false } };

export default function Private({ children }: { children: React.ReactNode }) {
  return children;
}
