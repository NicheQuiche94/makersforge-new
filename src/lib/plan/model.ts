/**
 * Hiring planning platform (MVP, 2 Dec 2026). A company profile filled once,
 * then a file per role that walks the Assess stage and ends in a hiring pack.
 * v1 keeps everything in the browser (localStorage). Accounts, Supabase,
 * payment and the MCP come next, on the same shapes.
 */
"use client";

import { useCallback, useEffect, useState } from "react";
import type { Have } from "@/lib/hiringNeeds";
import { captureLeadParam, getLead } from "@/lib/lead";
import { capturePlanParam, getPlanKey, setPlanKey } from "./access";
import type { History, Stakes } from "@/lib/compare";

export type Runner = "ta" | "manager" | "founder";
export type Remote = "remote" | "hybrid" | "onsite";
/** One of the studio's games (Andre 2026-12-03): one is needed, the rest are optional. Roles link to them. */
export type Game = { id: string; name: string; genre: string; model: string; stage: string };
export const newGameId = () => Math.random().toString(36).slice(2, 9);

export type Company = {
  titles: Game[]; // their games, first one required
  domain: string;
  name: string;
  about: string; // one or two lines on the studio
  bio: string; // a short pitch for the studio, drafted from their website for the ad, editable
  hq: string;
  size: string; // "11-50" etc
  stage: string; // bootstrapped / seed / series A+ / profitable / part of a group
  games: string; // the games they make, comma separated
  genres: string[];
  model: string;
  // Who hires
  team: Record<"growth" | "art" | "product" | "eng", number>; // no longer asked (2026-12-03): kept so older saves still load
  hasTA: boolean;
  runner: Runner;
  taSetup: string; // in their words: "the COO runs it, no HR", "a TA team of four"
  interviewers: string; // who usually interviews
  // Hiring policies. null = not asked yet, so a default never counts as an answer.
  remote: Remote | "";
  locations: string; // where they hire
  showSalary: boolean | null;
  benefits: string;
  visa: boolean | null;
  currency: "GBP" | "EUR" | "USD";
};

export const EMPTY_COMPANY: Company = {
  titles: [],
  domain: "", name: "", about: "", bio: "", hq: "", size: "", stage: "", games: "", genres: [], model: "",
  team: { growth: 0, art: 0, product: 0, eng: 0 }, hasTA: false, runner: "founder", taSetup: "", interviewers: "",
  remote: "", locations: "", showSalary: null, benefits: "", visa: null, currency: "GBP",
};

export type Stage = { name: string; who: string; minutes: number; hoursFree: number; tests?: string }; // tests: what this stage checks, from their offer criteria
export type Msg = { role: "assistant" | "user"; text: string; chips?: string[]; picker?: string }; // picker: the dropdown this question is for (a PickerId)

export type Role = {
  id: string;
  created: number;
  // 1. Should you hire?
  task: string; // what needs doing
  revenue: "" | "yes" | "no"; // is it revenue critical?
  now: "" | "yes" | "no"; // right now?
  // 2. What am I hiring for
  problem: string;
  outcome: string;
  skills: string[];
  have: Record<string, Have>;
  hours: number;
  length: string;
  // 3. Capacity
  stageWish: string[]; // the stages they think are worth having, picked from the menu (before we tighten it)
  criteria: string; // what someone must show before they'd be comfortable making an offer
  screenHours: number; // hours a week someone can give to screening CVs
  stages: Stage[];
  // 4. Interview plan
  daysTarget: number; // first interview to offer
  // 5. Route
  needBy: string; // yyyy-mm-dd
  stakes: Stakes;
  history: History;
  // 6. Salary
  salaryMin: number;
  salaryMax: number;
  // progress
  done: string[]; // completed section ids
  chat: Msg[];
  title?: string; // their own name for the role; otherwise it's worked out from the brief
  gameIds: string[]; // which of the studio's games this role works on
  ad?: string; // the written job ad (AI, then fixed or edited by them). Falls back to the template
  adEdited?: boolean; // they changed it by hand: never overwrite it
};

export const DEFAULT_STAGES: Stage[] = [
  { name: "Intro call", who: "Hiring manager", minutes: 30, hoursFree: 4 },
  { name: "Task or case study review", who: "Hiring manager", minutes: 45, hoursFree: 3 },
  { name: "Final interview", who: "Founder and team", minutes: 60, hoursFree: 3 },
];

export const newRole = (): Role => ({
  id: Math.random().toString(36).slice(2, 10),
  created: Date.now(),
  // Nothing is pre-set: every value in the pack is one they gave or confirmed.
  task: "", revenue: "", now: "",
  problem: "", outcome: "", skills: [], have: {}, hours: 0, length: "",
  stageWish: [], criteria: "", screenHours: 0, stages: [],
  daysTarget: 0,
  needBy: "", stakes: "" as Stakes, history: "" as History,
  salaryMin: 0, salaryMax: 0,
  done: [],
  chat: [],
  gameIds: [],
});

export type Workspace = { company: Company; companyDone: boolean; companyChat: Msg[]; roles: Role[]; savedAt?: number };
const KEY = "mf-plan-v4"; // v4 (2026-12-03): grouped studio questions; a fresh start for everyone testing
const EMPTY: Workspace = { company: EMPTY_COMPANY, companyDone: false, companyChat: [], roles: [] };

function read(): Workspace {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return EMPTY;
    return tidy(JSON.parse(raw) as Workspace);
  } catch {
    return EMPTY;
  }
}
function tidy(w: Workspace): Workspace {
  try {
    const company = { ...EMPTY_COMPANY, ...w.company };
    // Older saves had one genre and model for the whole studio: turn that into their first game.
    if (!company.titles?.length && company.genres?.length && company.model)
      company.titles = [{ id: newGameId(), name: company.games || "", genre: company.genres[0], model: company.model, stage: "" }];
    return { ...EMPTY, ...w, company, roles: (w.roles || []).map((r) => ({ ...newRole(), ...r, chat: r.chat || [], gameIds: r.gameIds || [] })) };
  } catch {
    return EMPTY;
  }
}

/* ---------- Saved to their email (Andre 2026-12-03) ----------
   The browser keeps a copy, and every change is also saved to our database
   under the email that unlocked the planner, so the link in their emails opens
   their plans on any device. Last write wins, by savedAt. */
let pushTimer: ReturnType<typeof setTimeout> | undefined;
const auth = () => ({ "x-mf-lead": getLead()?.token ?? "", "x-mf-plan": getPlanKey() });
function push(w: Workspace, now = false) {
  if (!getLead() || !getPlanKey()) return;
  clearTimeout(pushTimer);
  const send = () =>
    fetch("/api/plan/workspace", { method: "PUT", headers: { "Content-Type": "application/json", ...auth() }, body: JSON.stringify({ data: w, savedAt: w.savedAt }), keepalive: true }).catch(() => {});
  if (now) send();
  else pushTimer = setTimeout(send, 1200);
}
function store(w: Workspace) {
  try {
    localStorage.setItem(KEY, JSON.stringify(w));
  } catch {}
}
const hasWork = (w: Workspace) => !!w.company.name || w.roles.length > 0;

/** The whole workspace. `ready` is false until it's loaded (from this browser, then their saved copy). */
export function useWorkspace() {
  const [ws, setWs] = useState<Workspace>(EMPTY);
  const [ready, setReady] = useState(false);
  // Their plans are saved under this email but this browser hasn't got the key (only their inbox link has).
  const [locked, setLocked] = useState(false);
  useEffect(() => {
    // An email link carries who they are (?l) and the key to their plans (?p).
    captureLeadParam();
    capturePlanParam();
    const local = read();
    const token = getLead()?.token;
    if (!token) {
      setWs(local);
      setReady(true);
      return;
    }
    let done = false;
    const finish = (w: Workspace) => {
      if (done) return;
      done = true;
      setWs(w);
      setReady(true);
    };
    // Don't hold the page up for long if the network is slow: fall back to this browser's copy.
    const slow = setTimeout(() => finish(local), 4000);
    fetch("/api/plan/workspace", { headers: auth() })
      .then((r) => (r.ok || r.status === 403 ? r.json() : null))
      .then((j: { data?: Workspace | null; updatedAt?: number; plan?: string; locked?: boolean } | null) => {
        clearTimeout(slow);
        if (j?.locked) {
          setLocked(true);
          return finish(local);
        }
        if (j?.plan) setPlanKey(j.plan); // nothing saved under this email yet: this browser claims it
        const remote = j?.data ? tidy(j.data) : null;
        const remoteAt = remote?.savedAt || j?.updatedAt || 0;
        if (remote && (!hasWork(local) || remoteAt > (local.savedAt || 0))) {
          store(remote);
          finish(remote);
        } else {
          if (hasWork(local) && (!remote || (local.savedAt || 0) > remoteAt)) push({ ...local, savedAt: local.savedAt || Date.now() }, true);
          finish(local);
        }
      })
      .catch(() => {
        clearTimeout(slow);
        finish(local);
      });
  }, []);
  const save = useCallback((fn: (w: Workspace) => Workspace) => {
    setWs((cur) => {
      const next = { ...fn(cur), savedAt: Date.now() };
      store(next);
      push(next);
      return next;
    });
  }, []);
  const setCompany = (p: Partial<Company>) => save((w) => ({ ...w, company: { ...w.company, ...p } }));
  const setRole = (id: string, p: Partial<Role>) => save((w) => ({ ...w, roles: w.roles.map((r) => (r.id === id ? { ...r, ...p } : r)) }));
  const addRole = () => {
    // Written straight away, so the role page that opens next can find it.
    const r = newRole();
    const cur = read();
    const next = { ...cur, roles: [...cur.roles, r], savedAt: Date.now() };
    store(next);
    push(next);
    setWs(next);
    return r.id;
  };
  const removeRole = (id: string) => save((w) => ({ ...w, roles: w.roles.filter((r) => r.id !== id) }));
  /** Wipes the studio and every role in this browser (the email unlock is kept). */
  const reset = () => {
    try {
      localStorage.removeItem(KEY);
    } catch {}
    // Clears their saved copy too, or it would come straight back.
    push({ ...EMPTY, savedAt: Date.now() }, true);
    setWs(EMPTY);
  };
  return { ws, ready, locked, save, setCompany, setRole, addRole, removeRole, reset };
}
