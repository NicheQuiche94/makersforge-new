/** The three stages of a hire and our offer for each (Andre 2026-12-02). DRAFT copy for Andre. */
export type Stage = {
  n: string;
  name: string;
  stage: string;
  offer: string;
  price: string;
  priceBig: string;
  what: string;
  included: string[];
  bestFor: string;
  cta: { href: string; label: string };
  alt?: { href: string; label: string };
  core?: boolean;
  soon?: boolean; // not live yet: free once it is, and the button says so (Andre 2026-12-03)
};

export const STAGES: Stage[] = [
  {
    n: "01",
    name: "Assess",
    stage: "Work out exactly who you need, and plan the hire before you go to market.",
    offer: "Your hiring planner",
    price: "Free",
    priceBig: "£0",
    what: "Talk the role through and get the whole plan, ready to hand to your team.",
    included: ["Should you hire? A straight answer", "The role brief and job description", "A dated timeline to an accepted offer", "Salary range against the market", "A job ad, scored out of 100"],
    bestFor: "Before any role goes live.",
    cta: { href: "/plan", label: "Plan a hire free" },
  },
  {
    n: "02",
    name: "Search and Engage",
    stage: "Find the right people, including the ones who aren't looking, and bring them into your process.",
    offer: "MakersForge D2C search",
    price: "From £9,000 per hire",
    priceBig: "From £9k",
    what: "We go direct to the people who can do the job, and bring the right ones to you ready to talk.",
    included: ["Direct outreach to people who aren't looking", "A shortlist of about five within a week", "Each one already interviewed by us", "1 in 9 of the people we send get hired", "A flat fee by level, not a percentage"],
    bestFor: "Roles that matter too much to leave to an ad.",
    cta: { href: "/start", label: "Start a search" },
    alt: { href: "/pricing", label: "See pricing" },
    core: true,
  },
  {
    n: "03",
    name: "Qualify",
    stage: "Run a fast, fair process that the best candidates say yes to.",
    offer: "Interview planning and guides",
    price: "Free",
    priceBig: "£0",
    what: "Everything you need to run a process people want to finish.",
    included: ["Your interview plan and stages", "How many candidates you can handle", "The KPIs to track", "Every guide and report we publish"],
    bestFor: "Turning a shortlist into a hire.",
    // Live with the planner (#13): interview planning is part of the hiring plan. DRAFT label for Andre.
    cta: { href: "/plan", label: "Plan your interviews free" },
  },
];
