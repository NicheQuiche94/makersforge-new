"use client";

import Link from "next/link";
import { track } from "@/lib/analytics";

/** A stage button that records which route people take (e.g. core card: start a search vs see pricing). */
export function StageLink({ href, stage, className, children }: { href: string; stage: string; className?: string; children: React.ReactNode }) {
  return (
    <Link href={href} className={className} onClick={() => track("stage_cta_clicked", { stage, to: href })}>
      {children}
    </Link>
  );
}
