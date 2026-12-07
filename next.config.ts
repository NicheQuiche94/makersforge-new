import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* Headless Chrome for the one-click spec PDF; keep it out of the bundle. */
  serverExternalPackages: ["@sparticuz/chromium-min", "puppeteer-core"],
  /* /roster renamed to /line-up 2026-07-02 to match the nav label.
     Permanent redirect so any external links, prior share URLs, or
     cached search results still resolve. Covers the base path plus
     any nested paths (e.g. /roster/cp-01/spec → /line-up/cp-01/spec)
     and query strings. */
  async redirects() {
    return [
      // The crystal event moved here (Andre 2026-12-07). Query strings (?t= crystal, ?g= gift) carry over.
      { source: "/crystals", destination: "/12-days-of-crystals", permanent: true },
      {
        source: "/roster",
        destination: "/line-up",
        permanent: true,
      },
      /* The long enquiry form never converted; it now goes straight to
         the 15-minute Cal.com booking page (2026-10-27). */
      {
        source: "/enquire",
        destination: "https://cal.com/makersforge/15",
        permanent: false,
      },
      /* Short, sayable address for the client portal (2026-11-04). */
      {
        source: "/login",
        destination: "/account",
        permanent: false,
      },
      /* The old UA-only talent application (closed 2026-11-06) is replaced by /join
         (Andre 2026-12-03), for every discipline. */
      {
        source: "/apply",
        destination: "/join",
        permanent: false,
      },
      /* Retired 2026-11-25 (Andre): nothing that isn't part of the current site
         stays reachable. Old segment pages, the talent page, the v1 jobs board,
         the unlinked "What am I hiring for" tool and old test pages. Temporary
         redirects, so any of them can come back. */
      { source: "/games", destination: "/", permanent: false },
      { source: "/apps", destination: "/", permanent: false },
      { source: "/talent", destination: "/", permanent: false },
      { source: "/jobs", destination: "/", permanent: false },
      { source: "/jobs/:path*", destination: "/", permanent: false },
      { source: "/what-am-i-hiring-for", destination: "/resources", permanent: false },
      { source: "/what-am-i-hiring-for/:path*", destination: "/resources", permanent: false },
      { source: "/lab", destination: "/", permanent: false },
      { source: "/lab/:path*", destination: "/", permanent: false },
      { source: "/playground", destination: "/", permanent: false },
      { source: "/playground/:path*", destination: "/", permanent: false },
      { source: "/sandbox", destination: "/", permanent: false },
      { source: "/sandbox/:path*", destination: "/", permanent: false },
      /* Short links for mailshots (2026-11-06): plain addresses that open
         the Talent Directory already filtered (?d= picks the discipline). */
      {
        source: "/growth",
        destination: "/line-up?d=ua",
        permanent: false,
      },
      {
        source: "/ua",
        destination: "/line-up?d=ua",
        permanent: false,
      },
      /* Short link for ads and posts (2026-11-08); the query (UTMs) carries over. */
      {
        source: "/grade",
        destination: "/job-ad-grading-tool",
        permanent: false,
      },
      /* Removed 2026-11-25 (Andre): the job-ad timeline tool is covered by
         "Design your hiring route", and What's Appening is retired. */
      { source: "/hire-timeline/:path*", destination: "/compare", permanent: true },
      { source: "/hire-timeline", destination: "/compare", permanent: true },
      { source: "/whats-appening/:path*", destination: "/", permanent: true },
      { source: "/whats-appening", destination: "/", permanent: true },
      {
        source: "/roster/:path*",
        destination: "/line-up/:path*",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
