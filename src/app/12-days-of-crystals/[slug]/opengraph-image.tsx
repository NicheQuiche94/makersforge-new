import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { createAdminClient } from "@/lib/supabase/admin";
import { getInvite } from "@/lib/crystalInvites";

/**
 * A studio's personal link preview (Andre 2026-12-09): pasted into a DM or an
 * email, the card reads "A Holiday crystal for Kabam." on the heat, so they
 * see their own name before they click.
 */
export const alt = "A Holiday crystal from MakersForge";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

async function whiteSvg(file: string) {
  const svg = await readFile(join(process.cwd(), "public/images", file), "utf8");
  const white = svg.replace(/fill:\s*#000;?/g, "fill: #fff;").replace(/stroke:\s*#f0532d;?/g, "stroke: #fff;");
  return `data:image/svg+xml;base64,${Buffer.from(white).toString("base64")}`;
}

export default async function InviteImage({ params }: { params: Promise<{ slug: string }> }) {
  const invite = await getInvite(createAdminClient(), (await params).slug);
  const studio = invite?.studio ?? "your studio";
  const [calSans, logo, mark] = await Promise.all([
    readFile(join(process.cwd(), "node_modules/@fontsource/cal-sans/files/cal-sans-latin-400-normal.woff")),
    whiteSvg("Full Logo white.svg"),
    whiteSvg("Logo W.svg"),
  ]);
  const big = studio.length > 14 ? 92 : 112;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "56px 72px 60px",
          position: "relative",
          background:
            "radial-gradient(ellipse 70% 90% at 85% 100%, rgba(255,190,90,0.55), transparent 70%), linear-gradient(135deg, #FF8A00 0%, #FF4A00 55%, #E03A00 100%)",
          color: "#ffffff",
          fontFamily: "Cal Sans",
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={mark} width={330} height={357} style={{ position: "absolute", right: -40, bottom: -50, opacity: 0.14 }} alt="" />
        <div style={{ display: "flex", width: 345, height: 78, overflow: "hidden", position: "relative" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={logo} width={424} height={175} style={{ position: "absolute", left: -62, top: -44 }} alt="" />
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: 52, letterSpacing: -1, opacity: 0.92 }}>A Holiday crystal for</div>
          <div style={{ display: "flex", fontSize: big, lineHeight: 1.02, letterSpacing: -3, marginTop: 6, maxWidth: 1000 }}>{studio}.</div>
        </div>
        <div style={{ display: "flex", fontSize: 28, letterSpacing: -0.2, opacity: 0.9 }}>The 12 Days of Crystals · 11 to 23 December</div>
      </div>
    ),
    { ...size, fonts: [{ name: "Cal Sans", data: calSans, weight: 400, style: "normal" }] },
  );
}
