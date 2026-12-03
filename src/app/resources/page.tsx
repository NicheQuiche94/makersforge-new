import type { Metadata } from "next";
import Link from "next/link";
import { TOOLS, GUIDES_LINK, DOWNLOADS, PLANNER, PLANNER_DELIVERABLES } from "@/lib/resources";
import { GROUPS, liveGuides } from "@/lib/guides";
import { GuideDownload } from "./GuideDownload";
import styles from "../guides/guides.module.css";
import r from "./resources.module.css";

export const metadata: Metadata = {
  title: "Free hiring resources for mobile games studios · MakersForge",
  description: "Free hiring resources for mobile games and app studios. A hiring planner, live salary data, the 4 ways to find talent, a job ad grader and a way to compare every hiring route.",
  alternates: { canonical: "/resources" },
};

/* Tool colours follow the guide's method palette (resource style v2). */
const TOOL_STYLE: Record<string, { tone: string; icon: React.ReactNode }> = {
  "/salaries": {
    tone: "linear-gradient(135deg, #f5b300, #c27c00)",
    icon: (
      <svg viewBox="0 0 48 48" aria-hidden="true"><path d="M8 40h32M12 40V26M20 40V16M28 40V22M36 40V10" /></svg>
    ),
  },
  "/job-ad-grading-tool": {
    tone: "linear-gradient(135deg, #22c55e, #15803d)",
    icon: (
      <svg viewBox="0 0 48 48" aria-hidden="true"><rect x="9" y="6" width="30" height="36" rx="5" /><path d="M16 18h16M16 26h16M16 34h9" /></svg>
    ),
  },
  "/compare": {
    tone: "linear-gradient(135deg, #3b82f6, #1d4ed8)",
    icon: (
      /* Three routes branching from one start (2026-12-03: the old scales icon looked unfinished). */
      <svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 42V27M24 27L12 15M24 27V13M24 27l12-12" /><circle cx="12" cy="11" r="4" /><circle cx="24" cy="9" r="4" /><circle cx="36" cy="11" r="4" /></svg>
    ),
  },
};

/* The Resources hub (Andre 2026-11-08, redesigned 2026-11-24 in the guide
   style). 2026-11-25: the hub is open; only a guide download asks for an email.
   The tools ask for one inside, to send the result. DRAFT copy for Andre. */
export default function ResourcesPage() {
  const guides = liveGuides();
  return (
    <section className={r.wrap}>
      <div className="container">
        <header className={r.head}>
          <h1>
            Hire better, <span className="gr">for free</span>
          </h1>
          <p>Guides, reports and tools for hiring in mobile games and apps.</p>
        </header>

        <>
          {/* The two headline pieces share the top (Andre 2026-12-03): the planner and the guide. */}
          <div className={r.heroPair}>
            <Link href={PLANNER.href} className={`heat-glow ${r.heroCard} ${r.plannerCard}`}>
              <h2>{PLANNER.title}</h2>
              <p className={r.blurb}>{PLANNER.blurb}</p>
              <p className={r.lead}>You&apos;ll get the following deliverables:</p>
              <ul className={r.inside}>
                {PLANNER_DELIVERABLES.map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ul>
              <span className={r.whitePill}>Plan your hire now</span>
            </Link>
            {DOWNLOADS.map((d) => (
              <GuideDownload key={d.file} d={d} card />
            ))}
          </div>

          <h2 className={r.section}>
            More free <span className="gr">tools and data</span>
          </h2>
          <div className={r.rows}>
            {TOOLS.map((t) => {
              const s = TOOL_STYLE[t.href];
              return (
                <Link key={t.href} href={t.href} className={r.row}>
                  <span className={r.tab} style={{ background: s?.tone }}>{s?.icon}</span>
                  <span className={r.rowBody}>
                    <strong>{t.title}</strong>
                    <span>{t.blurb}</span>
                  </span>
                  <em>Use now</em>
                </Link>
              );
            })}
          </div>

          {guides.length > 0 && (
            <div className={styles.groups} style={{ marginTop: 72 }}>
              <div className={styles.groupHead}>
                <h2>{GUIDES_LINK.title}</h2>
                <p>{GUIDES_LINK.blurb}</p>
              </div>
              {GROUPS.map((g) => {
                const items = guides.filter((x) => x.group === g.id);
                return items.length ? (
                  <div key={g.id} className={styles.list}>
                    {items.map((x) => (
                      <Link key={x.slug} href={`/guides/${x.slug}`} className={styles.q}>
                        <strong>{x.q}</strong>
                        <span>{x.magnet ? `${x.teaser} Includes: ${x.magnet.name}.` : x.teaser}</span>
                        <em>Read</em>
                      </Link>
                    ))}
                  </div>
                ) : null;
              })}
            </div>
          )}

          <div className={r.closing}>
            <p>
              More guides and reports <span className="gr">on the way.</span>
            </p>
          </div>
        </>
      </div>
    </section>
  );
}
