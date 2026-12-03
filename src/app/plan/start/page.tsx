"use client";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useWorkspace } from "@/lib/plan/model";
import { captureLeadParam, getLead, setLead } from "@/lib/lead";
import { capturePlanParam, setPlanKey } from "@/lib/plan/access";
import { arrivalUtm } from "@/lib/analytics";
import { EmailNotice } from "@/components/legal/EmailNotice";
import { Logo } from "@/components/atoms/Logo";
import s from "../landing.module.css";

/* One work email unlocks the planner and every free resource (Andre 2026-12-02).
   Known visitors (any free tool, or the link in our email) go straight in. */
function Go() {
  const { ws, ready, addRole } = useWorkspace();
  const router = useRouter();
  const q = useSearchParams();
  const [known, setKnown] = useState<boolean | null>(null);
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"" | "sending">("");
  const [err, setErr] = useState("");
  const [check, setCheck] = useState(false);

  useEffect(() => {
    captureLeadParam();
    capturePlanParam();
    setKnown(!!getLead());
  }, []);

  useEffect(() => {
    if (!ready || !known) return;
    if (!ws.companyDone) {
      router.replace("/plan/studio");
      return;
    }
    const last = ws.roles.at(-1);
    router.replace(`/plan/role/${q.get("new") || !last ? addRole() : last.id}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, known]);

  const unlock = async () => {
    setState("sending");
    setErr("");
    const r = await fetch("/api/plan/unlock", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, utm: arrivalUtm() }) })
      .then((x) => x.json())
      .catch(() => null);
    setState("");
    if (!r?.ok) return setErr(r?.error || "That didn't go through. Please try again.");
    if (r.check) return setCheck(true);
    setPlanKey(r.plan);
    setLead(r.lead);
    setKnown(true);
  };

  // While we work out where to send them: a full-screen holding state, never a bare footer.
  if (known !== false)
    return (
      <div className={s.opening} data-plan-full>
        <span className={s.openingRing} aria-hidden />
        <p>Opening your planner…</p>
      </div>
    );
  return (
    <div className={s.page}>
      <header className={s.top}>
        <Link href="/plan" className={s.brand}>
          <Logo size={52} monochrome="#fff" wordmarkColor="#fff" markColor="#fff" />
          <span className={s.tag}>Hiring plan</span>
        </Link>
      </header>
      <section className={s.gate}>
        <h1>{check ? "Check your inbox" : "Start your hiring plan"}</h1>
        <p>
          {check
            ? `Your plans are saved. We've emailed ${email} a link that opens them on this device.`
            : "It's free. Your work email unlocks the planner for every role, and every guide and report we publish."}
        </p>
        {!check && (<form
          className={s.gateForm}
          onSubmit={(e) => {
            e.preventDefault();
            if (email && state !== "sending") unlock();
          }}
        >
          <input type="email" required placeholder="you@studio.com" value={email} onChange={(e) => setEmail(e.target.value)} autoFocus />
          <button className={s.primary} disabled={!email || state === "sending"}>
            {state === "sending" ? "One moment…" : "Start free"}
          </button>
        </form>)}
        {err && <p className={s.gateErr}>{err}</p>}
        <div className={s.gateNotice}>
          <EmailNotice deliver="the link to your planner and resources" about="hiring" />
        </div>
      </section>
    </div>
  );
}

export default function Start() {
  return (
    <Suspense>
      <Go />
    </Suspense>
  );
}
