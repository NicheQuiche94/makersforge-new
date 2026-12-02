import Link from "next/link";
import styles from "./ThreeStages.module.css";

/**
 * The three stages of a hire, and our offer for each (Andre 2026-12-02).
 * Assess and Qualify are free; Search and engage is the paid MakersForge
 * service. First section under the logos. DRAFT copy for Andre.
 */
const STAGES = [
  {
    n: "01",
    name: "Assess",
    stage: "Work out exactly who you need, and plan the hire before you go to market.",
    offer: "Your hiring planner",
    price: "Free",
    what: "Talk the role through and get the whole plan: the brief, a dated timeline, the salary range, the JD and a scored job ad.",
    cta: { href: "/plan", label: "Plan a hire free" },
  },
  {
    n: "02",
    name: "Search and Engage",
    stage: "Find the right people, including the ones who aren't looking, and bring them into your process.",
    offer: "MakersForge D2C search",
    price: "From £9,000 per hire",
    what: "We go direct to the people who can do the job: a shortlist of about five within a week, each one already interviewed by us.",
    cta: { href: "/start", label: "Start a search" },
    us: true,
  },
  {
    n: "03",
    name: "Qualify",
    stage: "Run a fast, fair process that the best candidates say yes to.",
    offer: "Interview planning and guides",
    price: "Free",
    what: "Your interview plan, how many candidates you can handle, the KPIs to track, and every guide we publish.",
    cta: { href: "/resources", label: "Get the free guides" },
  },
];

export function ThreeStages() {
  return (
    <section className={styles.section}>
      <div className="container">
        <header className={`reveal ${styles.head}`}>
          <h2 className={styles.h2}>
            Every hire has <span className="gr">three stages.</span>
          </h2>
          <p className={styles.lede}>Two of them, we help you with for free.</p>
        </header>
        <ol className={`reveal ${styles.stages}`}>
          {STAGES.map((s) => (
            <li key={s.name} className={`${styles.stage} ${s.us ? styles.us : ""}`}>
              <div className={styles.top}>
                <span className={styles.num}>{s.n}</span>
                <h3>{s.name}</h3>
                <p>{s.stage}</p>
              </div>
              <div className={styles.offer}>
                <div className={styles.offerHead}>
                  <b>{s.offer}</b>
                  <span className={styles.price}>{s.price}</span>
                </div>
                <p>{s.what}</p>
                <Link href={s.cta.href} className={s.us ? styles.primary : styles.ghost}>
                  <span>{s.cta.label} →</span>
                </Link>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
