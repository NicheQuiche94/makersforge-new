"use client";
import { useEffect, useState } from "react";
import { ROSTER, type Profile } from "@/data/roster";

/** A live profile, or (dev server only) a draft from scripts/talent-intake.mjs. */
export function useProfile(id: string | undefined): Profile | undefined {
  const live = ROSTER.find((p) => p.id === id);
  const [draft, setDraft] = useState<Profile | undefined>();
  useEffect(() => {
    if (live || !id || process.env.NODE_ENV === "production") return;
    fetch(`/api/talent-drafts?id=${encodeURIComponent(id)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d?.profile && setDraft(d.profile))
      .catch(() => {});
  }, [id, live]);
  return live ?? draft;
}
