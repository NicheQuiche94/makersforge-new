import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { eventState, EVENT } from "@/lib/crystals";
import { getInvite } from "@/lib/crystalInvites";
import { CrystalsApp } from "../CrystalsApp";

/* A studio's personal crystal page (Andre 2026-12-09). DRAFT copy for Andre's approval. */
export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const invite = await getInvite(createAdminClient(), (await params).slug);
  if (!invite) return { title: "The 12 Days of Crystals · MakersForge", robots: { index: false } };
  return {
    title: `A Holiday crystal for ${invite.studio} · MakersForge`,
    description: `${invite.studio}, your Holiday crystal from MakersForge is waiting. The 12 Days of Crystals, 11 to 23 December.`,
    robots: { index: false },
  };
}

export default async function InvitePage({ params }: Props) {
  const invite = await getInvite(createAdminClient(), (await params).slug);
  if (!invite) notFound();
  const opensOn = new Date(EVENT.start).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/London" });
  const state = eventState();
  return <CrystalsApp live={state === "live"} before={state === "before"} startsAt={EVENT.start} opensOn={opensOn} preview={process.env.VERCEL_ENV !== "production"} invite={invite} />;
}
