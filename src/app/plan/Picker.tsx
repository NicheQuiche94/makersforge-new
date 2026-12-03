"use client";

import { useEffect, useRef, useState } from "react";
import { GENRES, HAVE, HOURS, LENGTH, MODELS, PROBLEMS, SKILLS } from "@/lib/hiringNeeds";
import { HISTORY, STAKES } from "@/lib/compare";
import { companyMissing, type PickerId } from "@/lib/plan/status";
import { newGameId, type Company, type Game, type Role } from "@/lib/plan/model";
import s from "./app.module.css";

/**
 * Smart dropdowns (Andre 2026-12-03): for questions with set answers, quick
 * controls appear under the question one after another, then send a plain
 * sentence into the chat. Typing an answer still works. On-brand dropdowns,
 * not the browser's own menu.
 */
type Vals = Record<string, string>;
type Field = { key: string; label: string; type?: "select" | "text" | "date" | "multi"; placeholder?: string; optional?: boolean; options?: (v: Vals) => string[]; guess?: (v: Vals) => string };
/** What a picker saves directly (exact, no re-reading the sentence). */
export type PickApply = { company?: (c: Company) => Partial<Company>; role?: (r: Role, c: Company) => Partial<Role> };
export type PickerSpec = { id: PickerId; fields: Field[]; compose: (v: Vals) => string; apply?: (v: Vals) => PickApply };

/* ---------- Studio ---------- */
const APP_CATEGORIES = ["Health and fitness", "Education", "Finance", "Social and dating", "Productivity", "Photo and video", "Entertainment", "Lifestyle", "Utilities", "Something else"];
const GAME_GENRES = GENRES.filter((g) => g !== "An app, not a game");
const USUAL: Record<string, string> = { "Hybrid-casual": "Hybrid (IAP and ads)", Casual: "Hybrid (IAP and ads)", Puzzle: "Hybrid (IAP and ads)", "Mid-core": "In-app purchases", RPG: "In-app purchases", Strategy: "In-app purchases", "Casino-style": "In-app purchases", Sports: "In-app purchases", Simulation: "Hybrid (IAP and ads)" };
const MONEY: Record<string, string> = { "In-app purchases": "in-app purchases", Ads: "ads", "Hybrid (IAP and ads)": "a mix of in-app purchases and ads", Subscriptions: "subscriptions", Premium: "premium sales" };

const LOCATION_PICKER: PickerSpec = {
  id: "location",
  fields: [
    { key: "hq", label: "Based in", type: "text", placeholder: "City, country" },
    { key: "work", label: "People work", options: () => ["On-site", "Hybrid", "Remote"] },
    { key: "hire", label: "We hire in", type: "text", placeholder: "e.g. UK and Europe" },
    { key: "visa", label: "Visa sponsorship", options: () => ["Yes, we sponsor", "No, we don't"] },
  ],
  compose: (v) => `We're based in ${v.hq}, ${v.work.toLowerCase()}, and we hire in ${v.hire}. ${v.visa.startsWith("Yes") ? "We sponsor visas." : "We don't sponsor visas."}`,
};
/* One game at a time (Andre 2026-12-03): the first is required, the rest are optional. */
const GENRE_LIST = ["Casual", "Hybrid-casual", "Hyper-casual", "Puzzle", "Match-3", "Merge", "Idle", "Word", "Mid-core", "RPG", "Strategy", "Action", "Casino-style", "Sports", "Simulation"];
const MORE_USUAL: Record<string, string> = { "Match-3": "Hybrid (IAP and ads)", Merge: "Hybrid (IAP and ads)", Idle: "Hybrid (IAP and ads)", Word: "Hybrid (IAP and ads)", "Hyper-casual": "Ads", Action: "In-app purchases" };
export const GAME_PICKER: PickerSpec = {
  id: "game",
  fields: [
    { key: "category", label: "It's", options: () => ["A mobile game", "A mobile app"] },
    { key: "name", label: "Name", type: "text", placeholder: "Game or app name", optional: true },
    { key: "genre", label: "Genre", options: (v) => (v.category === "A mobile app" ? APP_CATEGORIES : GENRE_LIST) },
    { key: "model", label: "Money from", options: () => MODELS, guess: (v) => (v.category === "A mobile app" ? "Subscriptions" : MORE_USUAL[v.genre] ?? USUAL[v.genre] ?? "") },
    { key: "stage", label: "Stage", options: () => ["Live", "Soft launch", "In development"] },
  ],
  compose: (v) => {
    const kind = v.category === "A mobile app" ? `a ${v.genre.toLowerCase()} app` : `a ${v.genre.toLowerCase()} game`;
    const stage = v.stage === "Live" ? "live" : `in ${v.stage.toLowerCase()}`;
    return `${v.name?.trim() ? `${v.name.trim()}, ` : ""}${kind}, ${stage}, making money from ${MONEY[v.model] ?? v.model}.`;
  },
  apply: (v) => ({
    company: (c) => {
      const titles = [...(c.titles || []), { id: newGameId(), name: v.name?.trim() || "", genre: v.genre, model: v.model, stage: v.stage }];
      return { titles, genres: [...new Set(titles.map((g) => g.genre))], model: c.model || v.model, games: titles.map((g) => g.name).filter(Boolean).join(", ") };
    },
  }),
};
void GAME_GENRES;
export const SIZE_PICKER: PickerSpec = {
  id: "size",
  fields: [
    { key: "size", label: "Team size", options: () => ["1 to 10 people", "11 to 50 people", "51 to 200 people", "201 to 500 people", "Over 500 people"] },
    { key: "stage", label: "Stage", options: () => ["Bootstrapped", "Seed funded", "Series A or later", "Profitable", "Part of a larger group"] },
  ],
  compose: (v) => `${v.size}, ${v.stage.toLowerCase()}.`,
};

/* ---------- Role ---------- */
const TRIGGER_PICKER: PickerSpec = {
  id: "trigger",
  fields: [
    { key: "rev", label: "Revenue critical?", options: () => ["Yes, revenue critical", "Not really"] },
    { key: "now", label: "When", options: (v) => (v.rev === "Not really" ? [] : ["Needed now", "It can wait"]) },
  ],
  compose: (v) => (v.rev === "Not really" ? "It isn't really revenue critical." : `It's revenue critical, and ${v.now === "Needed now" ? "we need it now" : "it can wait a while"}.`),
};
const PROBLEM_PICKER: PickerSpec = {
  id: "problem",
  fields: [{ key: "p", label: "The problem", options: () => PROBLEMS.filter((p) => p.id !== "other").map((p) => p.label).concat("Something else") }],
  compose: (v) => (v.p === "Something else" ? "It's something else." : `${v.p}.`),
};
const SKILL_PICKER: PickerSpec = {
  id: "skill",
  fields: [{ key: "sk", label: "Core skill", options: () => SKILLS.map((x) => x.label) }],
  compose: (v) => `The core skill is ${v.sk.toLowerCase()}.`,
};
const havePicker = (skill: string): PickerSpec => ({
  id: "have",
  fields: [{ key: "h", label: skill, options: () => HAVE.map((h) => h.label) }],
  compose: (v) => `For ${skill.toLowerCase()}: ${v.h.toLowerCase()}.`,
});
const AMOUNT_PICKER: PickerSpec = {
  id: "amount",
  fields: [
    { key: "hrs", label: "Hours a week", options: () => HOURS.map((h) => h.label) },
    { key: "len", label: "How long", options: () => LENGTH.map((l) => l.label) },
  ],
  compose: (v) => `${v.hrs}, ${v.len.toLowerCase()}.`,
};
const DAYS_PICKER: PickerSpec = {
  id: "days",
  fields: [{ key: "d", label: "Decision within", options: () => ["7 days", "10 days", "14 days", "20 days", "30 days"] }],
  compose: (v) => `We'll decide within ${v.d} of the first interview.`,
};
const ROUTE_PICKER: PickerSpec = {
  id: "route",
  fields: [
    { key: "by", label: "Offer accepted by", type: "date" },
    { key: "st", label: "How important", options: () => STAKES.map((x) => x.label) },
    { key: "hi", label: "Hired this before?", options: () => HISTORY.map((x) => x.label) },
  ],
  compose: (v) => `We need an accepted offer by ${new Date(v.by).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}. ${v.st}. ${v.hi}.`,
};

/** Designing the interview process (Andre 2026-12-03): every stage they could have, pick what's worth it, then what someone must show. We tighten it after. */
export const STAGE_MENU = ["Intro call", "Hiring manager interview", "Skills or technical interview", "Take-home task", "Task review call", "Case study or portfolio walkthrough", "Culture and values call", "Meet the team", "Founder or CEO final", "References"];
const DESIGN_PICKER: PickerSpec = {
  id: "design",
  fields: [
    { key: "st", label: "Stages worth having", type: "multi", options: () => STAGE_MENU },
    { key: "cr", label: "To be comfortable making an offer, they must show", type: "text", placeholder: "e.g. has scaled a merge game, can run a big budget" },
  ],
  compose: (v) => `Stages we'd want: ${v.st.split("|").join(", ").toLowerCase()}. To be comfortable making an offer, they must show: ${v.cr.trim()}`,
  apply: (v) => ({ role: () => ({ stageWish: v.st.split("|"), criteria: v.cr.trim() }) }),
};

/** Which of the studio's games a role works on: tap one or more. */
const gameLabel = (g: Game) => g.name || `${g.genre} game`;
const gamesPicker = (c: Company): PickerSpec => ({
  id: "games",
  fields: [{ key: "g", label: "Works on", type: "multi", options: () => c.titles.map(gameLabel) }],
  compose: (v) => `They'll work on ${v.g.split("|").join(" and ")}.`,
  apply: (v) => ({ role: () => ({ gameIds: c.titles.filter((g) => v.g.split("|").includes(gameLabel(g))).map((g) => g.id) }) }),
});

/** Which dropdowns, if any, go with the question being asked now. */
export function pickerFor(c: Company, r?: Role): PickerSpec | undefined {
  if (!r) {
    const g = companyMissing(c)[0]?.key;
    return g === "location" ? LOCATION_PICKER : g === "product" ? GAME_PICKER : g === "size" ? SIZE_PICKER : undefined;
  }
  if (!r.task) return undefined;
  if (!r.revenue || (r.revenue === "yes" && !r.now)) return TRIGGER_PICKER;
  if (r.revenue === "no" || r.now === "no") return undefined;
  if ((c.titles || []).length > 1 && !(r.gameIds || []).length) return gamesPicker(c);
  if (!r.problem) return PROBLEM_PICKER;
  if (!r.outcome) return undefined;
  if (!r.skills.length) return SKILL_PICKER;
  const gap = r.skills.find((x) => !r.have[x]);
  if (gap) return havePicker(SKILLS.find((x) => x.id === gap)?.label ?? gap);
  if (!r.hours || !r.length) return AMOUNT_PICKER;
  if (!r.stages.length && (!(r.stageWish || []).length || !r.criteria)) return DESIGN_PICKER;
  if (!r.stages.length || r.stages.some((x) => !x.who || !x.hoursFree) || !r.screenHours) return undefined;
  if (!r.daysTarget) return DAYS_PICKER;
  if (!r.needBy || !r.stakes || !r.history) return ROUTE_PICKER;
  return undefined;
}

/* ---------- The on-brand dropdown ---------- */
function Select({ value, options, onChange, label }: { value: string; options: string[]; onChange: (v: string) => void; label: string }) {
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(Math.max(0, options.indexOf(value)));
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", away);
    return () => document.removeEventListener("mousedown", away);
  }, [open]);
  const choose = (o: string) => {
    onChange(o);
    setOpen(false);
  };
  return (
    <div className={s.sel} ref={box}>
      <button
        type="button"
        className={`${s.selBtn} ${value ? s.selOn : ""}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={label}
        onClick={() => setOpen(!open)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            if (!open) return setOpen(true);
            setHi((h) => (h + (e.key === "ArrowDown" ? 1 : options.length - 1)) % options.length);
          } else if (e.key === "Enter" && open) {
            e.preventDefault();
            choose(options[hi]);
          } else if (e.key === "Escape") setOpen(false);
        }}
      >
        {value || "Choose…"}
      </button>
      {open && (
        <ul className={s.selList} role="listbox" aria-label={label}>
          {options.map((o, i) => (
            <li key={o} role="option" aria-selected={o === value} className={`${i === hi ? s.selHi : ""} ${o === value ? s.selCur : ""}`} onMouseEnter={() => setHi(i)} onMouseDown={(e) => e.preventDefault()} onClick={() => choose(o)}>
              {o}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function Picker({ spec, onSend }: { spec: PickerSpec; onSend: (text: string, apply?: PickApply) => void }) {
  const [v, setV] = useState<Vals>({});
  const live = (f: Field) => f.type === "text" || f.type === "date" || (f.options?.(v).length ?? 0) > 0;
  const fields = spec.fields.filter(live);
  // Optional fields (like a game's name) never hold up the ones after them.
  const filled = (f: Field) => f.optional || !!v[f.key]?.trim();
  const shown = fields.filter((_, i) => i === 0 || fields.slice(0, i).every(filled));
  const done = fields.every(filled);
  const toggle = (key: string, o: string) => {
    const cur = (v[key] || "").split("|").filter(Boolean);
    setV({ ...v, [key]: (cur.includes(o) ? cur.filter((x) => x !== o) : [...cur, o]).join("|") });
  };
  const set = (key: string, value: string, typing = false) => {
    const i = fields.findIndex((f) => f.key === key);
    const next: Vals = typing ? { ...v, [key]: value } : { ...Object.fromEntries(fields.slice(0, i).map((f) => [f.key, v[f.key]])), [key]: value };
    const after = fields[i + 1];
    const g = after?.guess?.(next);
    if (!typing && after && g && after.options?.(next).includes(g)) next[after.key] = g;
    setV(next);
  };
  return (
    <div className={s.picker}>
      {shown.map((f) => (
        <div key={f.key} className={s.pickField}>
          <span>{f.label}</span>
          {f.type === "text" ? (
            <input className={s.pickInput} placeholder={f.placeholder} value={v[f.key] ?? ""} onChange={(e) => set(f.key, e.target.value, true)} />
          ) : f.type === "date" ? (
            <input className={s.pickInput} type="date" value={v[f.key] ?? ""} onChange={(e) => set(f.key, e.target.value)} />
          ) : f.type === "multi" ? (
            <div className={s.multi}>
              {f.options!(v).map((o) => {
                const on = (v[f.key] || "").split("|").includes(o);
                return (
                  <button key={o} type="button" className={`${s.multiChip} ${on ? s.multiOn : ""}`} aria-pressed={on} onClick={() => toggle(f.key, o)}>
                    {on ? "✓ " : ""}
                    {o}
                  </button>
                );
              })}
            </div>
          ) : (
            <Select label={f.label} value={v[f.key] ?? ""} options={f.options!(v)} onChange={(o) => set(f.key, o)} />
          )}
        </div>
      ))}
      {done && (
        <button className={s.pickSend} onClick={() => onSend(spec.compose(v), spec.apply?.(v))}>
          Send ↑
        </button>
      )}
    </div>
  );
}
