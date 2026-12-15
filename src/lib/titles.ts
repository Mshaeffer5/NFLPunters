/** Browser-tab titles, one per page and sub-tab, so open tabs and bookmarks are distinguishable. */
const SITE = "Punt Value";

const PAGES: Record<string, { title: string; tabs?: Record<string, string> }> = {
  "/leaderboard": { title: "Punter leaderboard" },
  "/punters": { title: "Punters" },
  "/stories": {
    title: "Stories",
    tabs: {
      stonehouse: "Ryan Stonehouse's 2024 season",
      whelan: "Daniel Whelan's 2025 season",
      great: "Great punts and games",
      pinning: "Pinning deep",
    },
  },
  "/skill": {
    title: "Skill and trades",
    tabs: {
      trade: "The trade board",
      repeat: "What repeats year to year",
      shrink: "How the shrinkage works",
      test2026: "2026 as an out-of-sample test",
      compare: "Compare two punters",
    },
  },
  "/value": { title: "What a punter is worth" },
  "/metric": { title: "How punt EPA works" },
  "/validation": {
    title: "Validation",
    tabs: {
      test: "Baseline model test",
      final: "Final baseline model",
      calibration: "Calibration",
      espn: "ESPN data check",
      fixes: "Data fixes and exclusions",
    },
  },
  "/about": {
    title: "About",
    tabs: {
      purpose: "About: purpose and findings",
      edge: "About: edge cases",
      problems: "About: data problems",
      glossary: "Glossary",
      sources: "Sources and methods",
    },
  },
};

export function pageTitle(pathname: string, search: URLSearchParams, names: Record<string, string>): string {
  if (pathname === "/") return `${SITE}: NFL punters measured in points`;
  const path = pathname.replace(/\/+$/, "");
  const prof = /^\/punters\/([^/]+)$/.exec(path);
  if (prof) {
    const name = names[decodeURIComponent(prof[1])];
    return name ? `${name}, punter profile | ${SITE}` : `Punter not found | ${SITE}`;
  }
  const page = PAGES[path];
  if (!page) return `Page not found | ${SITE}`;
  if (path === "/leaderboard") {
    const s = search.get("season") ?? "2025";
    const label = s === "career" ? "careers, 2021–2026" : s === "2026" ? "2026 (partial)" : s;
    return `${page.title}, ${label} | ${SITE}`;
  }
  const tab = page.tabs && (page.tabs[search.get("tab") ?? ""] ?? Object.values(page.tabs)[0]);
  if (tab) return `${tab} | ${SITE}`;
  return `${page.title} | ${SITE}`;
}
