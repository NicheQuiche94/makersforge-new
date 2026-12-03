import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

/* Everyone may crawl. The search and AI answer bots are named explicitly
   (SEO/AEO plan, docs/seo-aeo-resources-plan.md, 2026-12-03) so a future
   blanket rule can't shut them out by accident. Private planner screens and
   per-person results carry noindex on the pages themselves. */
const BOTS = ["Googlebot", "Bingbot", "OAI-SearchBot", "ChatGPT-User", "PerplexityBot", "Claude-SearchBot", "Claude-User", "GPTBot", "ClaudeBot", "Google-Extended", "Applebot"];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [...BOTS.map((userAgent) => ({ userAgent, allow: "/" })), { userAgent: "*", allow: "/" }],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
