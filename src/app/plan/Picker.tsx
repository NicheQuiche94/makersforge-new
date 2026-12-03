"use client";

import { useState } from "react";
import { GENRES, MODELS } from "@/lib/hiringNeeds";
import s from "./app.module.css";

/**
 * Quick dropdowns for the questions with too many options for chips
 * (Andre 2026-12-03). They appear in succession, one after the other, and
 * send a plain sentence into the chat. Typing an answer still works.
 */
type Vals = Record<string, string>;
export type PickerSpec = {
  fields: { key: string; label: string; options: (v: Vals) => string[]; guess?: (v: Vals) => string }[];
  compose: (v: Vals) => string;
};

const APP_CATEGORIES = ["Health and fitness", "Education", "Finance", "Social and dating", "Productivity", "Photo and video", "Entertainment", "Lifestyle", "Utilities", "Something else"];
const GAME_GENRES = GENRES.filter((g) => g !== "An app, not a game");
// The usual monetisation for a genre, proposed for them to keep or change.
const USUAL: Record<string, string> = {
  "Hybrid-casual": "Hybrid (IAP and ads)",
  Casual: "Hybrid (IAP and ads)",
  Puzzle: "Hybrid (IAP and ads)",
  "Mid-core": "In-app purchases",
  RPG: "In-app purchases",
  Strategy: "In-app purchases",
  "Casino-style": "In-app purchases",
  Sports: "In-app purchases",
  Simulation: "Hybrid (IAP and ads)",
};

/** Monetisation in a sentence (keeps IAP readable). */
const MONEY: Record<string, string> = { "In-app purchases": "in-app purchases", Ads: "ads", "Hybrid (IAP and ads)": "a mix of in-app purchases and ads", Subscriptions: "subscriptions", Premium: "premium sales" };

export const PRODUCT_PICKER: PickerSpec = {
  fields: [
    { key: "category", label: "We make", options: () => ["Mobile games", "A mobile app"] },
    { key: "genre", label: "Genre", options: (v) => (v.category === "A mobile app" ? APP_CATEGORIES : GAME_GENRES) },
    { key: "model", label: "Money from", options: () => MODELS, guess: (v) => (v.category === "A mobile app" ? "Subscriptions" : USUAL[v.genre] ?? "") },
  ],
  compose: (v) => (v.category === "A mobile app" ? `A ${v.genre.toLowerCase()} app, making money from ${MONEY[v.model] ?? v.model}.` : `${v.genre} games, making money from ${MONEY[v.model] ?? v.model}.`),
};

const SIZES: [string, string][] = [
  ["1-10", "1 to 10 people"],
  ["11-50", "11 to 50 people"],
  ["51-200", "51 to 200 people"],
  ["201-500", "201 to 500 people"],
  ["500+", "Over 500 people"],
];
export const SIZE_PICKER: PickerSpec = {
  fields: [
    { key: "size", label: "Team size", options: () => SIZES.map(([, l]) => l) },
    { key: "stage", label: "Stage", options: () => ["Bootstrapped", "Seed funded", "Series A or later", "Profitable", "Part of a larger group"] },
  ],
  compose: (v) => `${v.size}, ${v.stage.toLowerCase()}.`,
};

export function Picker({ spec, onSend }: { spec: PickerSpec; onSend: (text: string) => void }) {
  const [v, setV] = useState<Vals>({});
  const shown = spec.fields.filter((_, i) => i === 0 || spec.fields.slice(0, i).every((f) => v[f.key]));
  const done = spec.fields.every((f) => v[f.key]);
  const pick = (key: string, value: string) => {
    const i = spec.fields.findIndex((f) => f.key === key);
    // Changing an earlier choice clears the later ones, then proposes a guess for the next.
    const next: Vals = { ...Object.fromEntries(spec.fields.slice(0, i).map((f) => [f.key, v[f.key]])), [key]: value };
    const after = spec.fields[i + 1];
    const g = after?.guess?.(next);
    if (after && g && after.options(next).includes(g)) next[after.key] = g;
    setV(next);
  };
  return (
    <div className={s.picker}>
      {shown.map((f) => (
        <label key={f.key} className={s.pickField}>
          <span>{f.label}</span>
          <select value={v[f.key] ?? ""} onChange={(e) => pick(f.key, e.target.value)}>
            <option value="" disabled>
              Choose…
            </option>
            {f.options(v).map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>
        </label>
      ))}
      {done && (
        <button className={s.pickSend} onClick={() => onSend(spec.compose(v))}>
          Send ↑
        </button>
      )}
    </div>
  );
}
