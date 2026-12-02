"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useWorkspace } from "@/lib/plan/model";
import { progress, roleTitle, SECTIONS } from "@/lib/plan/logic";
import s from "./plan.module.css";

/* Home: the company card, then a card per role with its pack progress. */
export default function PlanHome() {
  const { ws, ready, addRole } = useWorkspace();
  const router = useRouter();
  if (!ready) return null;
  const c = ws.company;

  if (!ws.companyDone)
    return (
      <div className={s.wrap}>
        <div className={s.narrow}>
          <h1 className={s.h}>Plan every hire before you go to market.</h1>
          <p className={s.lede}>
            Tell us about your studio once. Then each role takes about ten minutes, and you get a hiring pack: the brief, how many
            candidates you can handle, your interview plan, how to find them, the salary, the JD and the job ad.
          </p>
          <Link href="/plan/company" className={`${s.btn} ${s.heatBtn}`}>
            Start with your studio
          </Link>
        </div>
      </div>
    );

  const start = () => router.push(`/plan/role/${addRole()}`);
  return (
    <div className={s.wrap}>
      <p className={s.kicker}>{c.name || c.domain}</p>
      <h1 className={s.h}>Your roles</h1>
      <p className={s.lede}>Each role builds a hiring pack. Finish all {SECTIONS.length} sections and it's emailed to you.</p>
      <div className={s.grid3}>
        {ws.roles.map((r) => {
          const p = progress(r);
          return (
            <Link key={r.id} href={`/plan/role/${r.id}`} className={s.roleCard}>
              <span className={`${s.badge} ${p === 100 ? s.badgeDone : ""}`}>{p === 100 ? "Pack ready" : `${p}% built`}</span>
              <h3>{roleTitle(r, c)}</h3>
              <div className={s.bar}>
                <i style={{ width: `${p}%` }} />
              </div>
            </Link>
          );
        })}
        <button className={s.addCard} onClick={start}>
          + Plan a new role
        </button>
      </div>
    </div>
  );
}
