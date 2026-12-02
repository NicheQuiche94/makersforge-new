import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/atoms/Logo";
import s from "./plan.module.css";

export const metadata: Metadata = {
  title: "Hiring plan | MakersForge",
  description: "Plan every hire before you go to market.",
  robots: { index: false, follow: false },
};

/* The app runs without the marketing site's nav and footer. */
const HIDE = `body:has([data-plan-app]) nav[aria-label="Primary"], body:has([data-plan-app]) footer#contact { display: none !important; }`;

export default function PlanLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={s.app} data-plan-app>
      <style>{HIDE}</style>
      <header className={s.top}>
        <Link href="/plan" className={s.brand}>
          <Logo size={26} />
          <small>Hiring plan · beta</small>
        </Link>
        <Link href="/plan/company" className={s.link}>
          Company profile
        </Link>
      </header>
      {children}
    </div>
  );
}
