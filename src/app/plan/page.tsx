import Link from "next/link";
import { Logo } from "@/components/atoms/Logo";
import { StagesB } from "@/components/sections/stages/Variants";
import { FAQ } from "@/components/sections/FAQ";
import { PLAN_FAQ } from "./faq";
import s from "./landing.module.css";

/* Landing for the hiring planner (DRAFT copy for Andre). Shows the product
   instead of describing it: a live mini app in the hero, the plan as a
   document, the three stages, questions (incl. where the numbers come from),
   then one big call to start. */
const SHEET = [
  { t: "Should you hire?", d: "This is a hire. It's revenue critical, needed now, and nobody has the room." },
  { t: "The role brief", d: "A permanent Senior UA Manager, hired to scale spend to £100k a month at 110% D90 ROAS." },
  { t: "Applicant cap", d: "Take the ad down at 150. That's what six hours a week of screening gets through." },
  { t: "Interview plan", d: "Three stages, a decision within 15 days, and the KPIs to track." },
  { t: "Salary", d: "Your range against the market for the level and location." },
  { t: "Job description and ad", d: "Ready to post, scored out of 100." },
];

function MiniApp() {
  return (
    <div className={s.mini} aria-hidden>
      <div className={s.miniChat}>
        <p className={`${s.mb} ${s.mb1}`}>What needs doing? The work, not the job title.</p>
        <p className={`${s.mb} ${s.mu} ${s.mb2}`}>Scale paid UA on our new hybrid-casual game.</p>
        <p className={`${s.mb} ${s.mb3}`}>Is it revenue critical, and needed now?</p>
        <p className={`${s.mb} ${s.mu} ${s.mb4}`}>Yes, both.</p>
        <div className={s.miniInput} />
      </div>
      <div className={s.miniPack}>
        <div className={s.miniHead}>
          <span className={s.miniRing} />
          <b>Hiring plan</b>
        </div>
        {["Should you hire?", "The brief", "Capacity", "Timeline", "Salary"].map((t, i) => (
          <div key={t} className={s.miniBlock} style={{ animationDelay: `${2.4 + i * 0.9}s` }}>
            <span className={s.miniTick} style={{ animationDelay: `${2.4 + i * 0.9}s` }} />
            <span>{t}</span>
            <i style={{ animationDelay: `${2.4 + i * 0.9}s` }} />
          </div>
        ))}
      </div>
    </div>
  );
}

export default function PlanLanding() {
  return (
    <div className={s.page}>
      <header className={s.top}>
        <Link href="/plan" className={s.brand}>
          <Logo size={52} monochrome="#fff" wordmarkColor="#fff" markColor="#fff" />
        </Link>
        <Link href="/plan/start" className={s.login}>
          Log in
        </Link>
      </header>

      <section className={s.hero}>
        <div className={s.heroCopy}>
          <h1>
            Plan every hire <span>before</span> you go to market.
          </h1>
          <p>Talk it through with your hiring planner. Fifteen minutes later you have the whole plan, covering who to hire, when to start, what to pay and the ad itself. Free.</p>
          <div className={s.ctas}>
            <Link href="/plan/start" className={s.primary}>
              Start free
            </Link>
            <a href="#get" className={s.textLink}>
              See what you get ↓
            </a>
          </div>
        </div>
        <MiniApp />
      </section>

      <section className={s.flow}>
        {[
          ["Tell us about your studio", "Five minutes, once."],
          ["Talk through the role", "About ten minutes, in your own words."],
          ["Get your plan", "Full screen, as a PDF, or in your inbox."],
        ].map(([t, d], i) => (
          <div key={t} className={s.flowStep}>
            <span className={s.flowNum}>0{i + 1}</span>
            <h3>{t}</h3>
            <p>{d}</p>
          </div>
        ))}
      </section>

      <div className={s.bandDeep}>
      <section id="get" className={s.get}>
        <div className={s.getCopy}>
          <h2>One plan for every role. Every decision made before you post.</h2>
          <p>It&apos;s yours to keep, so download it, email it or hand it to your team. Nothing to keep up to date here.</p>
        </div>
        <div className={s.sheet}>
          <div className={s.sheetHead}>
            <span>Sample hiring plan</span>
            <b>Senior User Acquisition Manager</b>
          </div>
          <div className={s.sheetTl}>
            <p>Your timeline</p>
            {[
              ["Referrals", 0, 18],
              ["Job ad", 14, 46],
              ["Screening", 46, 58],
              ["Interviews", 52, 86],
            ].map(([l, a, b]) => (
              <div key={l as string} className={s.lane}>
                <span>{l}</span>
                <div>
                  <i style={{ left: `${a}%`, width: `${(b as number) - (a as number)}%` }} />
                </div>
              </div>
            ))}
            <div className={s.offer}>Accepted offer by 23 Feb</div>
          </div>
          {SHEET.map((x) => (
            <div key={x.t} className={s.sheetRow}>
              <span className={s.check}>✓</span>
              <div>
                <b>{x.t}</b>
                <p>{x.d}</p>
              </div>
            </div>
          ))}
        </div>
      </section>
      </div>

      <StagesB />

      <div className={s.bandDeep}>
        <FAQ compact items={PLAN_FAQ} />
      </div>

      <section className={s.cta}>
        <div className={s.glow} aria-hidden />
        <h2>
          Plan your next hire <span>free.</span>
        </h2>
        <Link href="/plan/start" className={`${s.primary} ${s.big}`}>
          Start free
        </Link>
      </section>
    </div>
  );
}
