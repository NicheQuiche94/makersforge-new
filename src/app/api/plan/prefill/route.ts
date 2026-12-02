import { NextResponse } from "next/server";

/* Pre-fills the company profile from the studio's own website: name and a one-line description. */
export async function POST(req: Request) {
  const { domain } = await req.json().catch(() => ({ domain: "" }));
  const d = String(domain || "").trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/.*$/, "");
  if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(d)) return NextResponse.json({ error: "Enter a domain like studio.com" }, { status: 400 });
  const fallback = d.split(".")[0].replace(/[-_]/g, " ").replace(/\b\w/g, (m) => m.toUpperCase());
  try {
    const r = await fetch(`https://${d}`, { headers: { "User-Agent": "Mozilla/5.0 (compatible; MakersForgePlan/1.0)" }, signal: AbortSignal.timeout(6000), redirect: "follow" });
    const html = (await r.text()).slice(0, 200_000);
    const decode = (t: string) =>
      t.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCharCode(parseInt(h, 16))).replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n))
        .replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&rsquo;|&lsquo;/g, "'").replace(/&nbsp;/g, " ");
    const meta = (re: RegExp) => decode(html.match(re)?.[1] ?? "").replace(/\s+/g, " ").trim();
    const site = meta(/<meta[^>]+property=["']og:site_name["'][^>]+content=["']([^"']+)/i);
    const title = meta(/<title[^>]*>([^<]+)<\/title>/i).split(/\s[|\-–—:]\s/)[0];
    const about = meta(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)/i) || meta(/<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']+)/i);
    const root = d.split(".")[0].replace(/[^a-z0-9]/g, "");
    const titleOk = title && title.toLowerCase().replace(/[^a-z0-9]/g, "").includes(root);
    return NextResponse.json({ domain: d, name: site || (titleOk ? title : fallback), about: about.slice(0, 220) });
  } catch {
    return NextResponse.json({ domain: d, name: fallback, about: "" });
  }
}
