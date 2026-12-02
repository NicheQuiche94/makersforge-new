import Link from "next/link";
import { Logo } from "@/components/atoms/Logo";
import s from "./landing.module.css";

/* Landing for the hiring planner (DRAFT copy for Andre). What it is, what you get,
   how it works, where the numbers come from, price, then start or log in. */
const DELIVERABLES = [
  { t: "Should you hire?", d: "A straight answer: hire, give it to the team, or plan it for later." },
  { t: "The role brief", d: "What you're really hiring for: level, hours, contract or permanent, and the must-haves." },
  { t: "Your hiring timeline", d: "Dated, from today to an accepted offer: when to ask for referrals, when the ad goes up and comes down, when to bring in help." },
  { t: "Applicant cap", d: "How many applicants your team can actually handle, so the ad comes down before it buries you." },
  { t: "Interview plan and KPIs", d: "Your stages, who runs them, and the numbers to track." },
  { t: "Salary range", d: "Your range against the market for the level and location." },
  { t: "Job description", d: "The internal spec your team agrees on." },
  { t: "Job ad, scored", d: "Ready to post, and scored out of 100 against what candidates look for first." },
];
const SOURCES = [
  { t: "Salary ranges", d: "2026 games salary surveys (8Bit Gamedev Salary Pulse, Skillsearch Games & Immersive, the Games Industry Employment Survey), blended with salaries from our own placements." },
  { t: "Candidates per hire", d: "Lever's study of 4 million candidates across about 1,000 employers, and our own record: 232 candidates sent, 26 hired." },
  { t: "The method", d: "The Assess stage from The Hiring Playbook: triggers to hire, what you're hiring for, capacity, and interview planning." },
];

export default function PlanLanding() {
  return (
    <div className={s.page}>
      <header className={s.top}>
        <Link href="/plan" className={s.brand}>
          <Logo size={26} />
          <span className={s.tag}>Hiring plan</span>
        </Link>
        <Link href="/plan/start" className={s.login}>
          Log in
        </Link>
      </header>

      <section className={s.hero}>
        <h1>Plan every hire before you go to market.</h1>
        <p>Talk it through with your hiring planner. Fifteen minutes later you have the whole plan: who to hire, when to start, what to pay, and the ad itself.</p>
        <div className={s.ctas}>
          <Link href="/plan/start" className={s.primary}>
            Start your plan
          </Link>
          <a href="#get" className={s.secondary}>
            See what you get
          </a>
        </div>
      </section>

      <section className={s.how}>
        {[
          ["Tell us about your studio", "Five minutes, once. Every role you plan uses it."],
          ["Talk through the role", "About ten minutes. Answer in your own words; the plan builds as you go."],
          ["Get your plan", "Open it full screen, download it, or have it emailed. Nothing to keep up to date here."],
        ].map(([t, d], i) => (
          <div key={t} className={s.step}>
            <span className={s.num}>{i + 1}</span>
            <h3>{t}</h3>
            <p>{d}</p>
          </div>
        ))}
      </section>

      <section id="get" className={s.block}>
        <h2>What you get, for every role</h2>
        <div className={s.grid}>
          {DELIVERABLES.map((x) => (
            <div key={x.t} className={s.card}>
              <h3>{x.t}</h3>
              <p>{x.d}</p>
            </div>
          ))}
        </div>
      </section>

      <section className={s.block}>
        <h2>Where the numbers come from</h2>
        <div className={s.sources}>
          {SOURCES.map((x) => (
            <div key={x.t}>
              <h3>{x.t}</h3>
              <p>{x.d}</p>
            </div>
          ))}
        </div>
      </section>

      <section className={s.price}>
        <div>
          <h2>£29 a month</h2>
          <p>Unlimited roles. Cancel any time. Roles planned here can go straight into a MakersForge search if you want help finding the person.</p>
        </div>
        <Link href="/plan/start" className={s.primary}>
          Start your plan
        </Link>
      </section>
    </div>
  );
}
