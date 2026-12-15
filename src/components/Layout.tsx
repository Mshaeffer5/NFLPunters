import { NavLink, Outlet, useLocation } from "react-router-dom";
import { useEffect } from "react";
import { cn } from "@/lib/format";
import { useData } from "@/lib/data";
import { pageTitle } from "@/lib/titles";

const NAV = [
  { to: "/", label: "Home", end: true },
  { to: "/leaderboard", label: "Leaderboard" },
  { to: "/punters", label: "Punters" },
  { to: "/stories", label: "Stories" },
  { to: "/skill", label: "Skill & trades" },
  { to: "/value", label: "What a punter is worth" },
  { to: "/metric", label: "The metric" },
  { to: "/validation", label: "Validation" },
  { to: "/about", label: "About" },
];

function Mark() {
  return (
    <svg width="30" height="30" viewBox="0 0 32 32" aria-hidden>
      <rect width="32" height="32" rx="6" fill="#2D6A4D" />
      <path d="M6 23 Q16 4 26 23" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeDasharray="3.5 2.5" />
      <ellipse cx="26" cy="23" rx="3.2" ry="2.2" fill="#F47230" />
    </svg>
  );
}

export default function Layout() {
  const { pathname, search } = useLocation();
  const { names } = useData();
  useEffect(() => {
    window.scrollTo(0, 0); // newer Chrome returns a Promise here; never hand it back to React as a cleanup
  }, [pathname]);
  useEffect(() => {
    document.title = pageTitle(pathname, new URLSearchParams(search), names);
  }, [pathname, search, names]);
  return (
    <div className="min-h-screen">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:bg-white focus:px-3 focus:py-2">
        Skip to content
      </a>
      <header className="sticky top-0 z-40 border-b border-rule bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-page items-center gap-3 px-5 pt-3">
          <NavLink to="/" className="flex items-center gap-2.5">
            <Mark />
            <span className="display text-[26px] leading-none">Punt Value</span>
          </NavLink>
          <span className="ml-auto hidden text-[13.5px] text-ink-2 md:block">
            Every NFL punt, 2021 to week 12 of 2026, measured in points
          </span>
        </div>
        <nav
          aria-label="Main"
          className="mx-auto max-w-page overflow-x-auto px-3 [mask-image:linear-gradient(to_right,black_85%,transparent)] lg:[mask-image:none]"
        >
          <ul className="flex gap-0.5 whitespace-nowrap">
            {NAV.map((n) => (
              <li key={n.to}>
                <NavLink
                  to={n.to}
                  end={n.end}
                  className={({ isActive }) =>
                    cn(
                      "block border-b-[3px] px-2.5 pb-2 pt-2.5 text-[15px] font-medium",
                      isActive ? "border-turf text-ink" : "border-transparent text-ink-2 hover:text-ink",
                      n.to === "/validation" && "text-[14.5px]",
                    )
                  }
                >
                  {n.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </header>
      <main id="main" className="mx-auto max-w-page px-5 pb-20 pt-9">
        <Outlet />
      </main>
      <footer className="border-t border-rule bg-white">
        <div className="mx-auto max-w-page px-5 py-6 text-[13.5px] text-ink-2">
          Punt data: course file of every punt 2021–2026 (wk 12) with nflfastR expected points; reference stats from ESPN. Field-goal and
          game-result comparisons use nflverse public data. Built for Columbia B8131 Sports Analytics.{" "}
          <NavLink to="/about" className="link">
            Sources and methods
          </NavLink>
        </div>
      </footer>
    </div>
  );
}
