import Link from "next/link";

/* Questions for the hiring planner landing page (2026-12-03, DRAFT copy for Andre).
   "Where the numbers come from" lives here now, instead of its own section. */
export const PLAN_FAQ = [
  {
    q: "Is it really free?",
    a: <p>Yes. Your work email unlocks the planner for every role you hire, and every guide and report we publish. No card, no trial.</p>,
  },
  {
    q: "What do I get?",
    a: (
      <p>
        A plan for each role: whether to hire at all, the role brief, how many applicants your team can handle, your interview plan and the KPIs to
        track, a dated timeline to an accepted offer, a salary range, the job description and a job ad scored out of 100. Read it full screen, save it
        as a PDF, or have it emailed to you.
      </p>
    ),
  },
  {
    q: "How long does it take?",
    a: <p>About five minutes for your studio, once. Then about ten minutes for each role, answered in your own words.</p>,
  },
  {
    q: "Where do the salary ranges come from?",
    a: (
      <p>
        2026 games salary surveys (the 8Bit Gamedev Salary Pulse, Skillsearch&apos;s Games and Immersive report, and the Games Industry Employment
        Survey), blended with salaries from our own placements. You see the market range next to your own.
      </p>
    ),
  },
  {
    q: "Where do the other numbers come from?",
    a: (
      <p>
        Candidates per hire comes from Lever&apos;s study of 4 million candidates across about 1,000 employers, and our own record: 232 candidates
        sent, 26 hired. The method is the Assess stage from The Hiring Playbook: when to hire, what you&apos;re hiring for, capacity and interview
        planning.
      </p>
    ),
  },
  {
    q: "Do I have to use MakersForge to make the hire?",
    a: (
      <p>
        No. The plan works for any route: referrals, a job ad, or your own sourcing. If a role needs someone who isn&apos;t looking, going direct to
        them is what our <Link href="/pricing">search</Link> does.
      </p>
    ),
  },
  {
    q: "Where is my plan kept?",
    a: <p>In your browser, and in your inbox when you email it to yourself. Nothing to keep up to date with us.</p>,
  },
];
