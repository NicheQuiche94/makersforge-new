import Link from "next/link";
import { Logo } from "@/components/atoms/Logo";
import s from "./landing.module.css";

/* Landing for the hiring planner (DRAFT copy for Andre). Shows the product
   instead of describing it: a live mini app in the hero, the plan as a
   document, then how it works, sources and price. */
const SHEET = [
  { t: "Should you hire?", d: "This is a hire. It's revenue critical, needed now, and nobody has the room." },
  { t: "The role brief", d: "A permanent Senior UA Manager, hired to scale spend to £100k a month at 110% D90 ROAS." },
  { t: "Applicant cap", d: "Take the ad down at 150. That's what six hours a week of screening gets through." },
  { t: "Interview plan", d: "Three stages, a decision within 15 days, and the KPIs to track." },
  { t: "Salary", d: "Your range against the market for the level and location." },
  { t: "Job description and ad", d: "Ready to post, scored out of 100." },
];
const SOURCES = [
  { t: "Salary ranges", d: "2026 games salary surveys (8Bit Gamedev Salary Pulse, Skillsearch Games & Immersive, the Games Industry Employment Survey), blended with salaries from our own placements." },
  { t: "Candidates per hire", d: "Lever's study of 4 million candidates across about 1,000 employers, and our own record: 232 candidates sent, 26 hired." },
  { t: "The method", d: "The Assess stage from The Hiring Playbook: triggers to hire, what you're hiring for, capacity and interview planning." },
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
          <span className={s.tag}>Hiring plan</span>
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
          <p>Talk it through with your hiring planner. Fifteen minutes later you have the whole plan: who to hire, when to start, what to pay, and the ad itself. Free.</p>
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

      <section id="get" className={s.get}>
        <div className={s.getCopy}>
          <h2>One plan for every role. Every decision made before you post.</h2>
          <p>It&apos;s yours to keep: download it, email it, hand it to your team. Nothing to keep up to date here.</p>
        </div>
        <div className={s.sheet}>
          <div className={s.sheetHead}>
            <span>Sample · Hiring plan</span>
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
            <div className={s.offer}>Accepted offer · 23 Feb</div>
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

      <section className={s.stages}>
        <h2>Every hire has three stages. Two of them are on us.</h2>
        <p>Plan the hire and run a good interview process for free. When you want the right people found and brought to you, that&apos;s what we do.</p>
        <div className={s.stageRow}>
          <div className={s.stage}>
            <span className={s.badge}>Free</span>
            <h3>Assess</h3>
            <p>Work out exactly who you need, and plan the hire before you go to market.</p>
            <ul>
              <li>Your hiring planner</li>
              <li>Brief, JD and a scored job ad</li>
              <li>Dated timeline and salary range</li>
            </ul>
          </div>
          <div className={`${s.stage} ${s.paid}`}>
            <span className={s.badge}>MakersForge</span>
            <h3>Search and engage</h3>
            <p>We go direct to the people who aren&apos;t looking, and bring the right ones into your process ready to talk.</p>
            <ul>
              <li>A shortlist of about five within a week</li>
              <li>Each one already interviewed by us</li>
              <li>1 in 9 of the people we send get hired</li>
            </ul>
            <Link href="/pricing" className={s.stageLink}>
              How it works →
            </Link>
          </div>
          <div className={s.stage}>
            <span className={s.badge}>Free</span>
            <h3>Qualify</h3>
            <p>Run a fast, fair process that the best candidates say yes to.</p>
            <ul>
              <li>Your interview plan and KPIs</li>
              <li>How many candidates you can handle</li>
              <li>Every guide and report we publish</li>
            </ul>
          </div>
        </div>
      </section>

      <section className={s.sources}>
        <h2>Where the numbers come from</h2>
        <ol>
          {SOURCES.map((x) => (
            <li key={x.t}>
              <b>{x.t}</b>
              <p>{x.d}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className={s.price}>
        <div className={s.glow} aria-hidden />
        <h2>Free.</h2>
        <p>Just your work email. It unlocks the planner for every role you hire, and every guide and report we publish.</p>
        <Link href="/plan/start" className={s.primary}>
          Start free
        </Link>
      </section>
    </div>
  );
}
