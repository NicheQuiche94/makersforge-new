/**
 * Draft Talent Directory profiles (Andre 2026-12-09): scripts/talent-intake.mjs
 * writes them to the private talent folder (never committed, the repo is
 * public), and the dev server shows them on /line-up/<id> and its spec, so
 * Andre reviews a draft looking exactly like the live profile. Production
 * never reads them.
 */
import fs from "node:fs";
import path from "node:path";
import type { Profile } from "@/data/roster";

/** TALENT_DIR, else the shared private folder next to this repo. */
export const talentDir = () => process.env.TALENT_DIR || path.join(process.cwd(), "..", "makersforge-new", "talent");

export function readDraft(id: string): Profile | null {
  if (process.env.NODE_ENV === "production" || !/^[a-z]{2,3}-\d{2}$/.test(id)) return null;
  try {
    const d = JSON.parse(fs.readFileSync(path.join(talentDir(), "drafts", `${id}.json`), "utf8"));
    return (d.profile as Profile) ?? null;
  } catch {
    return null;
  }
}
