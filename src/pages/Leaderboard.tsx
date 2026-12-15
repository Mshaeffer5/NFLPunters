import { useMemo } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Search } from "lucide-react";
import { usePunterSeasons, usePunterCareers, teamLabel } from "@/lib/hooks";
import { CAREER, leagueRow, MIN_PUNTS, PARTIAL_SEASON, SEASONS, type PunterSeason } from "@/lib/aggregate";
import { useData } from "@/lib/data";
import { bayesNormal } from "@/lib/course-skills/bayes";
import { SortableTable, EpaCell, type Column, type SortState } from "@/components/SortableTable";
import { PageHead, Segmented, Note } from "@/components/ui";
import { fmt, pct, signed } from "@/lib/format";
import { TERMS } from "@/lib/terms";

interface Row extends PunterSeason {
  half95: number; // 95% range for luck alone, ± around punt EPA per punt
  skill: number; // shrunk estimate (course Bayes normal update toward the league average of 0)
}

export default function Leaderboard() {
  const [sp, setSp] = useSearchParams();
  const nav = useNavigate();
  const { skill: sk, punts, model } = useData();
  const seasonParam = sp.get("season") ?? "2025";
  const season = seasonParam === "career" ? CAREER : Number(seasonParam);
  const sort: SortState = { key: sp.get("sort") ?? "epa", dir: (sp.get("dir") as "asc" | "desc") ?? "desc" };
  const qualifiedOnly = sp.get("all") !== "1";
  const breakdown = sp.get("parts") === "1";
  const q = sp.get("q") ?? "";
  const hl = sp.get("hl");
  const min = MIN_PUNTS(season);
  const isCareer = season === CAREER;

  const set = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(sp);
    for (const [k, v] of Object.entries(patch)) v == null ? next.delete(k) : next.set(k, v);
    setSp(next, { replace: true });
  };

  const all = usePunterSeasons("R");
  const careers = usePunterCareers();
  const seasonRows: Row[] = useMemo(() => {
    const base = isCareer ? careers : all.filter((r) => r.season === season);
    return base.map((r) => {
      const n = r.nMetric;
      const ok = n > 0 && Number.isFinite(r.epa);
      return {
        ...r,
        half95: ok ? (1.96 * sk.sigma_d) / Math.sqrt(n) : NaN,
        skill: ok ? bayesNormal(0, sk.sigma0, n, r.epa, sk.sigma_d).mean : NaN,
      };
    });
  }, [all, careers, season, isCareer, sk]);
  const qualified = useMemo(() => seasonRows.filter((r) => r.punts >= min), [seasonRows, min]);
  const league = useMemo(() => leagueRow(seasonRows, qualified), [seasonRows, qualified]);

  // Live figures for the roof note: average change per punt for indoor and outdoor punts in view.
  const roof = useMemo(() => {
    let inS = 0, inN = 0, outS = 0, outN = 0;
    for (const p of punts) {
      if (p.st !== "R" || !p.m || p.epa == null || p.epa_dome == null) continue;
      if (!isCareer && p.season !== season) continue;
      const d = p.epa_dome - p.epa;
      if (p.dome) { inS += d; inN++; } else { outS += d; outN++; }
    }
    return { inside: inN ? inS / inN : NaN, outside: outN ? outS / outN : NaN };
  }, [punts, season, isCareer]);

  const columns: Column<Row>[] = [
    { key: "rank", label: "Rank", align: "right", render: (r) => rankOf.get(r.key) ?? <span className="text-ink-3">–</span>, width: "56px" },
    {
      key: "name",
      label: "Punter",
      value: (r) => r.name,
      render: (r) => <span className="whitespace-nowrap font-medium">{r.name}</span>,
    },
    {
      key: "team",
      label: "Team",
      value: (r) => teamLabel(r.teams),
      render: (r) => <span className="whitespace-nowrap">{teamLabel(r.teams)}</span>,
      tip: isCareer
        ? "Every team he punted for between 2021 and 2026, in the order he played for them."
        : "A punter who played for two teams in a season gets one row, with both teams listed in the order he played for them.",
    },
    ...(isCareer
      ? ([{ key: "nSeasons", label: "Seasons", align: "right", tip: "Seasons with at least one regular-season punt, 2021 through week 12 of 2026.", value: (r) => r.seasons.length }] as Column<Row>[])
      : []),
    { key: "punts", label: "Punts", align: "right", tip: TERMS.punts, value: (r) => r.punts },
    { key: "gross", label: "Gross avg", align: "right", tip: TERMS.gross, value: (r) => r.gross, render: (r) => fmt(r.gross, 1) },
    { key: "net", label: "Net avg", align: "right", tip: TERMS.net, value: (r) => r.net, render: (r) => fmt(r.net, 1) },
    { key: "in20", label: "In-20", align: "right", tip: TERMS.in20, value: (r) => r.in20 },
    { key: "tb", label: "TB", align: "right", tip: TERMS.tb, value: (r) => r.tb },
    { key: "blk", label: "Blk", align: "right", tip: TERMS.blk, value: (r) => r.blk },
    {
      key: "epa",
      label: "Punt EPA / punt",
      align: "right",
      tip: (
        <span>
          {TERMS.epa}
          <br />
          <br />
          {TERMS.range}
        </span>
      ),
      value: (r) => r.epa,
      render: (r) => (
        <span className="inline-flex items-center justify-end gap-1.5 whitespace-nowrap">
          <EpaCell v={r.epa} d={3} />
          {Number.isFinite(r.half95) && <span className="w-[42px] text-left text-[12.5px] text-ink-3">±{fmt(r.half95, 2)}</span>}
        </span>
      ),
    },
    { key: "skill", label: "Skill estimate", align: "right", tip: TERMS.skill, value: (r) => r.skill, render: (r) => signed(r.skill, 3) },
    { key: "epaDome", label: "Roof-adjusted", align: "right", tip: TERMS.dome, value: (r) => r.epaDome, render: (r) => signed(r.epaDome, 3) },
    { key: "indoor", label: "Indoors", align: "right", tip: TERMS.indoor, value: (r) => r.indoor, render: (r) => pct(r.indoor, 0) },
    { key: "epaTot", label: "Points vs avg", align: "right", tip: isCareer ? "Total of punt EPA over every punt in the window." : TERMS.epaTot, value: (r) => r.epaTot, render: (r) => signed(r.epaTot, 1) },
    ...(breakdown
      ? ([
          { key: "leg", label: "Distance & placement", align: "right", tip: TERMS.leg, value: (r) => r.leg, render: (r) => signed(r.leg, 3) },
          { key: "ret", label: "Returns", align: "right", tip: TERMS.ret, value: (r) => r.ret, render: (r) => signed(r.ret, 3) },
          { key: "blkc", label: "Blocks", align: "right", tip: TERMS.blkc, value: (r) => r.blkc, render: (r) => signed(r.blkc, 3) },
          { key: "retTD", label: "Ret TD", align: "right", tip: TERMS.retTD, value: (r) => r.retTD },
          { key: "kept", label: "Muffs kept", align: "right", tip: TERMS.kept, value: (r) => r.kept },
        ] as Column<Row>[])
      : []),
  ];

  const rankOf = useMemo(() => {
    const col = columns.find((c) => c.key === sort.key);
    const m = new Map<string, number>();
    if (!col?.value || col.align !== "right") return m;
    const arr = [...qualified].sort((a, b) => {
      const x = col.value!(a) as number, y = col.value!(b) as number;
      return y - x; // rank 1 = highest value, whichever way the table is sorted
    });
    arr.forEach((r, i) => m.set(r.key, i + 1));
    return m;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qualified, sort.key, breakdown, isCareer]);

  const ql = q.toLowerCase();
  const shown = (qualifiedOnly ? qualified : seasonRows).filter((r) => !q || r.name.toLowerCase().includes(ql) || r.teams.join(" ").toLowerCase().includes(ql));
  const label = isCareer ? "2021–2026 career" : String(season);

  return (
    <div>
      <PageHead title="Punter leaderboard">
        Regular season only. Click any column to sort; click it again to flip the order. Hover a column name for its definition, and click a
        punter for his full record.
      </PageHead>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Segmented
          label="Season"
          value={seasonParam === "career" ? "career" : String(season)}
          onChange={(v) => set({ season: v, hl: null })}
          options={[
            ...SEASONS.map((s) => ({ value: String(s), label: s === PARTIAL_SEASON ? "2026 (partial)" : String(s) })),
            { value: "career", label: "Career" },
          ]}
        />
        <div className="relative">
          <Search size={16} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-3" aria-hidden />
          <input
            value={q}
            onChange={(e) => set({ q: e.target.value || null })}
            placeholder="Find a punter or team"
            aria-label="Find a punter or team"
            className="h-9 w-56 rounded-md border border-rule bg-white pl-8 pr-3 text-[14.5px] placeholder:text-ink-3"
          />
        </div>
      </div>
      <div className="mb-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-[14.5px]">
        <span className="text-ink-2">Quick sort:</span>
        <button className="link py-1" onClick={() => set({ sort: "gross", dir: "desc" })}>
          Gross average
        </button>
        <button className="link py-1" onClick={() => set({ sort: "net", dir: "desc" })}>
          Net average
        </button>
        <button className="link py-1" onClick={() => set({ sort: "epa", dir: "desc" })}>
          Punt EPA
        </button>
        <button className="link py-1" onClick={() => set({ sort: "skill", dir: "desc" })}>
          Skill estimate
        </button>
        <label className="ml-auto inline-flex items-center gap-2">
          <input type="checkbox" checked={breakdown} onChange={(e) => set({ parts: e.target.checked ? "1" : null })} />
          Show where the value came from
        </label>
        <label className="inline-flex items-center gap-2">
          <input type="checkbox" checked={!qualifiedOnly} onChange={(e) => set({ all: e.target.checked ? "1" : null })} />
          Include punters under {min} punts
        </label>
      </div>

      {season === PARTIAL_SEASON && (
        <div className="mb-4">
          <Note tone="pylon">
            <strong>2026 is a partial season</strong> (weeks 1–12, about 43 punts per team so far versus about 65 in a full season), so its
            averages are noisier. Ranked punters need {min} punts here instead of 30.
          </Note>
        </div>
      )}
      {isCareer && (
        <div className="mb-4">
          <Note>
            <strong>Career view</strong> pools every regular-season punt from 2021 through week 12 of 2026 (including the partial 2026 season).
            Ranked punters need {min} punts, about a season and a half. Gross and net averages here are career averages over all of those punts.
          </Note>
        </div>
      )}

      <SortableTable
        rows={shown}
        columns={columns}
        sort={sort}
        onSort={(s) => set({ sort: s.key, dir: s.dir })}
        rowKey={(r) => r.key}
        highlight={(r) => r.pid === hl}
        dim={(r) => r.punts < min}
        onRowClick={(r) => nav(isCareer ? `/punters/${r.pid}` : `/punters/${r.pid}?season=${r.season}`)}
        caption={`Punter leaderboard, ${label}`}
        topRow={{
          label: <span>League average</span>,
          cells: {
            rank: "",
            name: <span>League average</span>,
            punts: fmt(league.punts, 0),
            gross: fmt(league.gross, 1),
            net: fmt(league.net, 1),
            in20: fmt(league.in20, 0),
            tb: fmt(league.tb, 0),
            blk: fmt(league.blk, 1),
            epa: signed(league.epa, 3),
            skill: "0.000",
            epaDome: signed(league.epaDome, 3),
            indoor: pct(league.indoor, 0),
            epaTot: "–",
            leg: signed(league.leg, 3),
            ret: signed(league.ret, 3),
            blkc: signed(league.blkc, 3),
          },
        }}
      />
      <div className="mt-4 grid max-w-[90ch] gap-3 text-[13.5px] text-ink-2">
        <p>
          <strong className="text-ink">Reading small gaps.</strong> The ± next to punt EPA is a 95% range for luck alone. Over a full season of
          about 65 punts it is roughly ±{fmt((1.96 * sk.sigma_d) / Math.sqrt(65), 2)} points a punt, wider than the gap between most neighbouring
          rows. The skill estimate shrinks each average toward the league average by how much of it is likely luck, using the same Bayes update
          as the Skill &amp; trades page; sort by it to see who is most likely to be good next season.
        </p>
        <p>
          <strong className="text-ink">Indoor punters.</strong> The expected-points model rates the same field position a little lower when the
          game is under a roof, so official punt EPA charges indoor punters for their stadium. The roof-adjusted column rescores every punt against
          the quadratic + dome baseline from the Validation page. Here that moves an all-indoor punter by about {signed(roof.inside, 3)} a punt
          and an all-outdoor punter by about {signed(roof.outside, 3)}. The quadratic baseline stays the official one because the dome term did not
          pass the out-of-sample test; across 2021–26 punter-seasons the two versions rank punters almost identically (rank correlation{" "}
          {fmt(model.sensitivity["Quadratic + dome"]?.spearman, 3)}).
        </p>
        <p>
          Rank is by the sorted column, highest value first, among punters with at least {min} punts
          {season === PARTIAL_SEASON ? " (the 2026 threshold is scaled to the partial season)" : ""}. League-average row: punts, in-20, touchbacks
          and blocks are per qualified punter; the averages and punt EPA are over every punt in view. Punt EPA is measured against the average punt
          of 2021–25, so a single season's league average can sit slightly above or below zero. Punt EPA leaves out muffs the kicking team
          recovered (the returner's mistake), punts that ended a half, and playoff games. Points vs avg is the total of punt EPA.
        </p>
      </div>
    </div>
  );
}
