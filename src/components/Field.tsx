import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * A football field drawn left-to-right from the punting team's point of view:
 * its own goal line at x = 0, the opponent's at x = 100.
 */
export interface FieldPunt {
  from: number; // launch spot (yards from own goal)
  land?: number | null; // where the kick ended (before any return)
  end?: number | null; // where the opponent's next snap was (yards from punting team's goal)
  color?: string;
  label?: string;
  dim?: boolean;
}

const EZ = 10;
const W = 120;

export function Field({
  punts = [],
  vh = 34,
  children,
  ariaLabel,
  shade,
}: {
  punts?: FieldPunt[];
  vh?: number; // viewBox height in yards (width is always 120)
  children?: ReactNode;
  ariaLabel: string;
  shade?: { from: number; to: number; color: string } | null;
}) {
  // The SVG scales with its width, so text drawn in field units would shrink to 6px on a phone.
  // Measure the rendered width and size text and dots in pixels instead.
  const ref = useRef<SVGSVGElement>(null);
  const [px, setPx] = useState(800);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setPx(e.contentRect.width || 800));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const unit = W / Math.max(px, 1); // field units per screen pixel
  const fs = 11 * unit; // 11px text
  const stretch = punts.length > 1 ? Math.min(2, Math.max(1, 640 / px)) : 1; // more height per lane on narrow screens
  const H = vh * stretch;
  const X = (y: number) => EZ + Math.max(-EZ + 0.5, Math.min(100 + EZ - 0.5, y));
  const yardNums = [10, 20, 30, 40, 50, 60, 70, 80, 90];
  return (
    <svg ref={ref} viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: "block", height: "auto" }} role="img" aria-label={ariaLabel}>
      <rect x={0} y={0} width={W} height={H} fill="#2D6A4D" rx={0.8} />
      <rect x={0} y={0} width={EZ} height={H} fill="#245a41" />
      <rect x={EZ + 100} y={0} width={EZ} height={H} fill="#245a41" />
      {shade && <rect x={X(shade.from)} y={0} width={X(shade.to) - X(shade.from)} height={H} fill={shade.color} />}
      {Array.from({ length: 21 }, (_, i) => i * 5).map((y) => (
        <line key={y} x1={X(y)} x2={X(y)} y1={0} y2={H} stroke="rgba(255,255,255,0.55)" strokeWidth={y % 10 === 0 ? 0.22 : 0.12} />
      ))}
      {yardNums.map((y) => (
        <text key={y} x={X(y)} y={H - fs * 0.45} fontSize={fs} fill="rgba(255,255,255,0.85)" textAnchor="middle" fontWeight={600} aria-hidden>
          {y <= 50 ? y : 100 - y}
        </text>
      ))}
      {punts.map((p, i) => {
        const lane = punts.length > 1 ? 6 * stretch + (i * (H - 14 * stretch)) / Math.max(punts.length - 1, 1) : H / 2;
        const color = p.color ?? "#F47230";
        const land = p.land ?? p.end ?? p.from;
        const apex = Math.max(1.2, lane - 5 - Math.abs(land - p.from) * 0.06);
        return (
          <g key={i} opacity={p.dim ? 0.35 : 1}>
            <path
              d={`M ${X(p.from)} ${lane} Q ${(X(p.from) + X(land)) / 2} ${apex} ${X(land)} ${lane}`}
              fill="none"
              stroke="#fff"
              strokeWidth={Math.max(0.35, 1.5 * unit)}
              strokeDasharray={`${Math.max(0.9, 4 * unit)} ${Math.max(0.6, 3 * unit)}`}
            />
            {p.end != null && p.end !== land && (
              <line x1={X(land)} x2={X(p.end)} y1={lane} y2={lane} stroke={color} strokeWidth={Math.max(0.55, 2.5 * unit)} />
            )}
            <circle cx={X(p.from)} cy={lane} r={Math.max(0.75, 3.5 * unit)} fill="#fff" />
            {p.end != null && <circle cx={X(p.end)} cy={lane} r={Math.max(0.95, 4.5 * unit)} fill={color} stroke="#2D6A4D" strokeWidth={0.25} />}
            {p.label && (
              <text x={X(p.from) - Math.max(1.2, 6 * unit)} y={lane + fs * 0.35} fontSize={fs} fill="#fff" textAnchor="end" aria-hidden>
                {p.label}
              </text>
            )}
          </g>
        );
      })}
      {children}
    </svg>
  );
}

/** Small legend that explains the field marks. */
export function FieldKey() {
  return (
    <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-[13px] text-ink-2">
      <span className="inline-flex items-center gap-1.5">
        <span className="inline-block h-2.5 w-2.5 rounded-full border border-ink-3 bg-white" /> Line of scrimmage
      </span>
      <span className="inline-flex items-center gap-1.5">
        <svg width="22" height="8" aria-hidden>
          <line x1="1" y1="4" x2="21" y2="4" stroke="#8A908C" strokeWidth="1.5" strokeDasharray="3 2" />
        </svg>
        Kick
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span className="inline-block h-2.5 w-2.5 rounded-full bg-pylon" /> Opponent's next snap (after any return)
      </span>
      <span>Punting team drives left to right</span>
    </div>
  );
}
