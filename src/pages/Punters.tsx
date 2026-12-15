import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Search } from "lucide-react";
import { useData, loadDescriptions, type Punt } from "@/lib/data";
import { summarize, MIN_PUNTS, type PunterSeason } from "@/lib/aggregate";
import { usePunterSeasons, teamLabel } from "@/lib/hooks";
import { PageHead, H2, H3, Figure, Note, Tip } from "@/components/ui";
import { SortableTable, EpaCell, type Column } from "@/components/SortableTable";
import { C, TipBox, axisLine, niceTicks, tick, xLabel, yLabel } from "@/components/charts/kit";
import { fmt, oppSpot, signed, spot, pct } from "@/lib/format";
import { TERMS } from "@/lib/terms";

export default function Punters() {
  const { pid } = useParams();
  return pid ? <Profile pid={pid} /> : <Directory />;
}

function Directory() {
  const { punts, names, skill } = useData();
  const nav = useNavigate();
  const [q, setQ] = useState("");
  const careers = useMemo(() => {
    const g = new Map<string, Punt[]>();
    for (const p of punts) if (p.st === "R") (g.get(p.pid) ?? g.set(p.pid, []).get(p.pid)!).push(p);
    const post = new Map(skill.career_all.map((r) => [r.pid, r]));
    return [...g.entries()].map(([pid, a]) => {
      const s = summarize(pid, a, names);
      const seasons = [...new Set(a.map((p) => p.season))].sort();
      return { ...s, seasons, post: post.get(pid)?.post ?? NaN };
    });
  }, [punts, names, skill]);
  const rows = careers.filter((r) => !q || r.name.toLowerCase().includes(q.toLowerCase()) || r.teams.join(" ").toLowerCase().includes(q.toLowerCase()));
  const cols: Column<(typeof careers)[0]>[] = [
    { key: "name", label: "Punter", value: (r) => r.name, render: (r) => <span className="font-medium">{r.name}</span> },
    { key: "teams", label: "Teams", value: (r) => r.teams.join(" "), render: (r) => <span className="text-[13.5px]">{teamLabel(r.teams)}</span> },
    { key: "seasons", label: "Seasons", value: (r) => r.seasons[0], render: (r) => (r.seasons.length > 1 ? `${r.seasons[0]}–${r.seasons[r.seasons.length - 1]}` : r.seasons[0]) },
    { key: "punts", label: "Punts", align: "right", tip: TERMS.punts, value: (r) => r.punts },
    { key: "gross", label: "Gross avg", align: "right", tip: TERMS.gross, value: (r) => r.gross, render: (r) => fmt(r.gross, 1) },
    { key: "net", label: "Net avg", align: "right", tip: TERMS.net, value: (r) => r.net, render: (r) => fmt(r.net, 1) },
    { key: "epa", label: "Punt EPA / punt", align: "right", tip: TERMS.epa, value: (r) => r.epa, render: (r) => <EpaCell v={r.epa} d={3} /> },
    { key: "epaTot", label: "Career points vs avg", align: "right", tip: TERMS.epaTot, value: (r) => r.epaTot, render: (r) => signed(r.epaTot, 1) },
    { key: "post", label: "Expected punt EPA", align: "right", tip: "Career average shrunk toward the league average (see Skill & trades).", value: (r) => r.post, render: (r) => (Number.isNaN(r.post) ? "–" : signed(r.post, 3)) },
  ];
  return (
    <div>
      <PageHead title="Punters">Every player who punted in a regular-season game from 2021 to week 12 of 2026, including kickers who punted once. Click a name for his season-by-season record, form chart and best and worst punts.</PageHead>
      <div className="relative mb-4 w-64">
        <Search size={16} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-3" aria-hidden />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a punter or team" aria-label="Find a punter or team" className="h-9 w-full rounded-md border border-rule bg-white pl-8 pr-3 text-[14.5px] placeholder:text-ink-3" />
      </div>
      <SortableTable rows={rows} columns={cols} defaultSort={{ key: "punts", dir: "desc" }} rowKey={(r) => r.pid} onRowClick={(r) => nav(`/punters/${r.pid}`)} maxHeight={640} />
      <p className="mt-2 text-[13px] text-ink-2">Regular season only. Career figures pool every season, so punters with few punts can look extreme; the expected punt EPA column accounts for that.</p>
    </div>
  );
}

function Profile({ pid }: { pid: string }) {
  const { punts, names, skill } = useData();
  const reg = usePunterSeasons("R").filter((r) => r.pid === pid).sort((a, b) => a.season - b.season);
  const post = usePunterSeasons("P").filter((r) => r.pid === pid).sort((a, b) => a.season - b.season);
  const mine = useMemo(() => punts.filter((p) => p.pid === pid), [punts, pid]);
  const [descs, setDescs] = useState<string[] | null>(null);
  useEffect(() => {
    loadDescriptions().then(setDescs);
  }, []);
  if (!mine.length)
    return (
      <Note>
        No punter with that ID. <Link className="link" to="/punters">Back to all punters</Link>
      </Note>
    );
  const name = names[pid] ?? pid;
  const career = summarize(pid, mine.filter((p) => p.st === "R"), names);
  const shr = skill.career_all.find((r) => r.pid === pid);
  const metricPunts = mine.filter((p) => p.m && p.epa != null);
  const W = 40;
  const form = metricPunts.map((p, i) => {
    const lo = Math.max(0, i - W + 1);
    const win = metricPunts.slice(lo, i + 1);
    return { i: i + 1, v: win.length >= Math.min(W, 15) ? win.reduce((a, x) => a + x.epa!, 0) / win.length : null, season: p.season, st: p.st, week: p.week };
  });
  const firstOf = new Map<number, number>();
  form.forEach((f) => !firstOf.has(f.season) && firstOf.set(f.season, f.i));
  const vals = form.map((f) => f.v).filter((v): v is number => v != null);
  const yr = niceTicks(Math.min(-0.3, ...vals), Math.max(0.3, ...vals));
  const best = [...metricPunts].sort((a, b) => b.epa! - a.epa!).slice(0, 5);
  const worst = [...metricPunts].sort((a, b) => a.epa! - b.epa!).slice(0, 5);

  const cols: Column<PunterSeason & { label: string; order: number }>[] = [
    { key: "label", label: "Season", value: (r) => r.order, defaultDir: "asc", render: (r) => r.label },
    { key: "team", label: "Team", value: (r) => teamLabel(r.teams), render: (r) => teamLabel(r.teams) },
    { key: "punts", label: "Punts", align: "right", tip: TERMS.punts, value: (r) => r.punts, render: (r) => r.punts },
    { key: "gross", label: "Gross avg", align: "right", tip: TERMS.gross, value: (r) => r.gross, render: (r) => fmt(r.gross, 1) },
    { key: "net", label: "Net avg", align: "right", tip: TERMS.net, value: (r) => r.net, render: (r) => fmt(r.net, 1) },
    { key: "in20", label: "In-20", align: "right", tip: TERMS.in20, value: (r) => r.in20, render: (r) => r.in20 },
    { key: "tb", label: "TB", align: "right", tip: TERMS.tb, value: (r) => r.tb, render: (r) => r.tb },
    { key: "blk", label: "Blk", align: "right", tip: TERMS.blk, value: (r) => r.blk, render: (r) => r.blk },
    { key: "epa", label: "Punt EPA / punt", align: "right", tip: TERMS.epa, value: (r) => r.epa, render: (r) => <EpaCell v={r.epa} d={3} /> },
    { key: "epaTot", label: "Points vs avg", align: "right", tip: TERMS.epaTot, value: (r) => r.epaTot, render: (r) => signed(r.epaTot, 1) },
    { key: "leg", label: "Distance & placement", align: "right", tip: TERMS.leg, value: (r) => r.leg * r.nMetric, render: (r) => signed(r.leg * r.nMetric, 1) },
    { key: "ret", label: "Returns", align: "right", tip: TERMS.ret, value: (r) => r.ret * r.nMetric, render: (r) => signed(r.ret * r.nMetric, 1) },
    { key: "blkc", label: "Blocks", align: "right", tip: TERMS.blkc, value: (r) => r.blkc * r.nMetric, render: (r) => signed(r.blkc * r.nMetric, 1) },
  ];
  const tableRows = [
    ...reg.map((r) => ({ ...r, label: r.season === 2026 ? "2026 (partial)" : String(r.season) })),
    ...post.map((r) => ({ ...r, key: r.key + "P", label: `${r.season} playoffs` })),
  ].map((r, i) => ({ ...r, order: i }));

  return (
    <div>
      <div className="mb-2 text-[14px]">
        <Link className="link" to="/punters">
          All punters
        </Link>
      </div>
      <PageHead title={name}>
        {teamLabel(career.teams)}. {career.punts} regular-season punts from {reg[0]?.season} to {reg[reg.length - 1]?.season}
        {post.length ? `, plus ${post.reduce((a, r) => a + r.att, 0)} in the playoffs` : ""}.
      </PageHead>
      <div className="flex flex-wrap gap-x-10 gap-y-5">
        <Figure label="Career gross / net" value={`${fmt(career.gross, 1)} / ${fmt(career.net, 1)}`} />
        <Figure label={<Tip label={TERMS.epa}>Career punt EPA per punt</Tip>} value={signed(career.epa, 3)} note={`${signed(career.epaTot, 1)} points over ${career.nMetric} punts`} />
        {shr && (
          <Figure
            label={<Tip label="Career average pulled toward the league average in proportion to how much of it is noise. The best guess for next season.">Expected punt EPA</Tip>}
            value={signed(shr.post, 3)}
            note={`${signed(shr.post * 65.75, 1)} points per full season; ${pct(shr.p_above, 0)} chance he's above average`}
          />
        )}
      </div>

      <H2 className="mt-10">Season by season</H2>
      <SortableTable rows={tableRows} columns={cols} rowKey={(r) => r.key} maxHeight="none" dim={(r) => r.punts < MIN_PUNTS(r.season)} />
      <p className="mt-2 text-[13px] text-ink-2">Points columns are season totals. Grey rows have fewer punts than the ranking minimum. Playoff rows are not part of the leaderboard.</p>

      <H2 className="mt-10">Form: rolling {W}-punt average</H2>
      <div className="panel p-4">
        <div style={{ height: 300 }} role="img" aria-label="Line chart: rolling 40-punt average punt EPA over his career">
<div aria-hidden="true" style={{ height: "100%" }}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={form} margin={{ top: 8, right: 16, bottom: 30, left: 18 }}>
              <CartesianGrid stroke={C.grid} vertical={false} />
              <XAxis dataKey="i" type="number" domain={[0, niceTicks(0, form.length, 5).domain[1]]} ticks={niceTicks(0, form.length, 5).ticks} tick={tick} axisLine={axisLine} tickLine={false} label={xLabel("Career punt number (incl. playoffs)")} />
              <YAxis domain={yr.domain} ticks={yr.ticks} tickFormatter={(v) => signed(v, 2)} tick={tick} axisLine={axisLine} tickLine={false} label={yLabel(`Punt EPA, last ${W} punts`)} width={62} />
              <ReferenceLine y={0} stroke={C.axis} strokeWidth={1.5} />
              {[...firstOf.entries()].map(([s, i]) => (
                <ReferenceLine key={s} x={i} stroke={C.grid} strokeWidth={1} label={{ value: String(s), position: "insideTopLeft", fill: C.ink2, fontSize: 12 }} />
              ))}
              <Tooltip
                content={({ active, payload }) =>
                  active && payload?.length && payload[0].payload.v != null ? (
                    <TipBox
                      title={`Punt ${payload[0].payload.i}: ${payload[0].payload.st === "P" ? "playoffs" : `week ${payload[0].payload.week}`}, ${payload[0].payload.season}`}
                      rows={[{ k: `avg of last ${W} punts`, v: signed(payload[0].payload.v, 3), color: C.orange }]}
                    />
                  ) : null
                }
              />
              <Line dataKey="v" stroke={C.orange} strokeWidth={2} dot={false} connectNulls isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
</div>
        </div>
        <p className="mt-1 text-[13px] text-ink-2">Zero is the average NFL punter. A {W}-punt window is about two-thirds of a season, so swings of ±0.15 are common even for a steady punter.</p>
      </div>

      <div className="mt-10 grid gap-6 lg:grid-cols-2">
        {[
          ["Best five punts", best],
          ["Worst five punts", worst],
        ].map(([t, list]) => (
          <div key={t as string}>
            <H3 className="mt-0">{t as string}</H3>
            <div className="panel divide-y divide-rule">
              {(list as Punt[]).map((p) => (
                <div key={p.idx} className="grid grid-cols-[1fr_70px] gap-2 px-4 py-3">
                  <div className="text-[14px]">
                    <div>
                      {p.team} vs {p.opp}, {p.st === "P" ? "playoffs" : `week ${p.week}`} {p.season}. From the {spot(p.yfog)}
                      {p.opp_own != null ? `; opponent's next snap ${oppSpot(p.opp_own, p.team, p.opp)}.` : "."}
                    </div>
                    <div className="mt-0.5 text-[13px] text-ink-2">{descs ? descs[p.idx] : "Loading play text…"}</div>
                  </div>
                  <div className="text-right">
                    <EpaCell v={p.epa!} d={2} scale={1.5} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
      <p className="mt-6 text-[14px]">
        <Link className="link" to="/skill?tab=compare">
          Test whether he really differs from another punter
        </Link>
      </p>
    </div>
  );
}
