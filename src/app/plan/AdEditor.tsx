"use client";

import { useEffect, useRef, useState } from "react";
import { adGrade, adText, briefFor, roleGames } from "@/lib/plan/logic";
import { getLead } from "@/lib/lead";
import type { Company, Role } from "@/lib/plan/model";
import { AdText } from "./AdText";
import e from "./adEditor.module.css";

/**
 * The job ad (Andre 2026-12-03): written from the plan by Claude, scored, and
 * every gap the score finds gets a fix box. Type the detail (or tap a quick
 * answer) and the ad is rewritten and re-scored on the spot. They can also
 * edit it by hand, and a hand-edited ad is never overwritten.
 */
const QUICK: Record<string, string[]> = {
  titles: ["It's unannounced"],
  where: ["2 days a week in the office", "3 days a week in the office", "Fully remote"],
  read: ["Make the way to apply clearer"],
  process: ["Use our interview plan"],
};
const HINT: Record<string, string> = {
  titles: "The game's name, or tap unannounced",
  where: "Days in the office, or the countries and time zones",
  pay: "The salary range",
  team: "Who they report to and who they'll work with",
  state: "Players, downloads, funding, anything you can share",
};

async function call(body: object) {
  const r = await fetch("/api/plan/ad", { method: "POST", headers: { "Content-Type": "application/json", "x-mf-lead": getLead()?.token ?? "" }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => null);
  if (!r.ok || !j?.ad) throw new Error(j?.error || "Couldn't write the ad just now. Try again in a moment.");
  return j as { ad: string; bio: string };
}

export function AdEditor({ r, c, onRole, onCompany, compact = false }: { r: Role; c: Company; onRole: (p: Partial<Role>) => void; onCompany: (p: Partial<Company>) => void; compact?: boolean }) {
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [copied, setCopied] = useState(false);
  const tried = useRef(false);
  const ready = briefFor(r, c).kind === "hire";
  const text = adText(r, c);
  const g = adGrade(r, c);
  const gaps = (g?.items ?? []).filter((i) => i.got < i.weight).sort((a, b) => b.weight - b.got - (a.weight - a.got));

  const write = async () => {
    setBusy("write");
    setErr("");
    try {
      const out = await call({ company: c, role: r });
      onRole({ ad: out.ad, adEdited: false });
      if (out.bio && !c.bio) onCompany({ bio: out.bio });
    } catch (x) {
      setErr((x as Error).message);
    }
    setBusy("");
  };

  // Write it the first time the plan is ready for one.
  useEffect(() => {
    if (ready && !r.ad && !busy && !tried.current) {
      tried.current = true;
      write();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, r.ad]);

  const fix = async (item: { id: string; label: string; fix: string }, answer: string) => {
    setBusy(item.id);
    setErr("");
    try {
      const out = await call({ company: c, role: r, current: text, fix: { label: item.label, fix: item.fix, answer } });
      onRole({ ad: out.ad });
      // A game's real name is worth keeping on the studio too.
      const unnamed = roleGames(r, c).find((x) => !x.name);
      if (item.id === "titles" && answer && !/unannounced/i.test(answer) && unnamed)
        onCompany({ titles: c.titles.map((x) => (x.id === unnamed.id ? { ...x, name: answer.trim() } : x)) });
      setAnswers((a) => ({ ...a, [item.id]: "" }));
    } catch (x) {
      setErr((x as Error).message);
    }
    setBusy("");
  };

  if (!ready) return null;
  if (busy === "write" && !r.ad)
    return (
      <div className={e.writing}>
        <span className={e.dots} aria-hidden>
          <i />
          <i />
          <i />
        </span>
        Writing your ad from your plan.
      </div>
    );

  return (
    <div className={e.wrap}>
      {g && (
        <div className={e.score}>
          <div className={e.num}>
            <b>{g.score}</b>
            <span>out of 100</span>
          </div>
          <div>
            <p className={e.band}>{g.band.label}</p>
            <p className={e.line}>{g.band.line}</p>
          </div>
        </div>
      )}

      {!compact && gaps.length > 0 && !editing && (
        <div className={e.gaps}>
          <h3>Make it stronger</h3>
          {gaps.map((i) => (
            <div key={i.id} className={e.gap}>
              <div className={e.gapHead}>
                <b>{i.label}</b>
                <span>+{i.weight - i.got}</span>
              </div>
              <p>{i.fix}</p>
              {QUICK[i.id] && (
                <div className={e.quick}>
                  {QUICK[i.id].map((q) => (
                    <button key={q} type="button" disabled={!!busy} onClick={() => fix(i, q)}>
                      {q}
                    </button>
                  ))}
                </div>
              )}
              <form
                className={e.fixRow}
                onSubmit={(ev) => {
                  ev.preventDefault();
                  fix(i, answers[i.id] || "");
                }}
              >
                <input
                  value={answers[i.id] ?? ""}
                  placeholder={HINT[i.id] ?? "Add the detail, or leave it to us"}
                  onChange={(ev) => setAnswers((a) => ({ ...a, [i.id]: ev.target.value }))}
                  disabled={!!busy}
                />
                <button type="submit" disabled={!!busy}>
                  {busy === i.id ? "Fixing…" : "Fix it"}
                </button>
              </form>
            </div>
          ))}
        </div>
      )}

      {err && <p className={e.err}>{err}</p>}

      <div className={e.adCard}>
        {!compact && (
          <div className={e.tools}>
            {editing ? (
              <>
                <button type="button" className={e.toolMain} onClick={() => (onRole({ ad: draft, adEdited: true }), setEditing(false))}>
                  Save
                </button>
                <button type="button" onClick={() => setEditing(false)}>
                  Cancel
                </button>
              </>
            ) : (
              <>
                <button type="button" onClick={() => (setDraft(text), setEditing(true))} disabled={!!busy}>
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(text.replace(/\*\*/g, ""));
                    setCopied(true);
                    setTimeout(() => setCopied(false), 2000);
                  }}
                >
                  {copied ? "Copied" : "Copy"}
                </button>
                <button type="button" disabled={!!busy} onClick={() => (!r.adEdited || window.confirm("Rewrite it from your plan? Your edits will be replaced.")) && write()}>
                  {busy === "write" ? "Rewriting…" : "Rewrite"}
                </button>
              </>
            )}
          </div>
        )}
        {editing ? (
          <textarea className={e.edit} value={draft} onChange={(ev) => setDraft(ev.target.value)} rows={Math.min(40, draft.split("\n").length + 4)} aria-label="Edit your job ad" />
        ) : (
          <AdText className={`${e.ad} ${busy && busy !== "write" ? e.dim : ""}`} text={text} />
        )}
      </div>
    </div>
  );
}
