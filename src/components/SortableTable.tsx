import { useMemo, useState, type ReactElement, type ReactNode } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import * as RT from "@radix-ui/react-tooltip";
import { cn } from "@/lib/format";

export interface Column<T> {
  key: string;
  label: ReactNode;
  tip?: ReactNode; // definition shown on hover/focus of the header
  align?: "left" | "right";
  value?: (r: T) => number | string | null | undefined; // sort value
  render?: (r: T) => ReactNode;
  width?: string;
  defaultDir?: "asc" | "desc";
  className?: string;
}

export interface SortState {
  key: string;
  dir: "asc" | "desc";
}

export function SortableTable<T>({
  rows,
  columns,
  sort: sortProp,
  onSort,
  defaultSort,
  rowKey,
  topRow,
  highlight,
  onRowClick,
  maxHeight = 620,
  caption,
  dim,
}: {
  rows: T[];
  columns: Column<T>[];
  sort?: SortState;
  onSort?: (s: SortState) => void;
  defaultSort?: SortState;
  rowKey: (r: T) => string;
  topRow?: { label: ReactNode; cells: Record<string, ReactNode> };
  highlight?: (r: T) => boolean;
  onRowClick?: (r: T) => void;
  maxHeight?: number | "none";
  caption?: ReactNode;
  dim?: (r: T) => boolean;
}) {
  const [inner, setInner] = useState<SortState | undefined>(defaultSort);
  const sort = sortProp ?? inner;
  const setSort = (s: SortState) => (onSort ? onSort(s) : setInner(s));

  const sorted = useMemo(() => {
    if (!sort) return rows;
    const col = columns.find((c) => c.key === sort.key);
    if (!col?.value) return rows;
    const v = col.value;
    const out = [...rows];
    out.sort((a, b) => {
      const x = v(a), y = v(b);
      const xn = x == null || (typeof x === "number" && Number.isNaN(x));
      const yn = y == null || (typeof y === "number" && Number.isNaN(y));
      if (xn && yn) return 0;
      if (xn) return 1;
      if (yn) return -1;
      const c = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y));
      return sort.dir === "asc" ? c : -c;
    });
    return out;
  }, [rows, columns, sort]);

  return (
    <div className="panel overflow-auto" style={{ maxHeight: maxHeight === "none" ? undefined : maxHeight }}>
      <table className="w-full border-collapse text-[14.5px]">
        {caption && <caption className="sr-only">{caption}</caption>}
        <thead className="sticky top-0 z-10 bg-white shadow-[0_1px_0_#E1E4E0]">
          <tr>
            {columns.map((c) => {
              const active = sort?.key === c.key;
              const sortable = !!c.value;
              const ariaSort = active ? (sort!.dir === "asc" ? "ascending" : "descending") : "none";
              const head = (
                <span className="inline-flex items-center gap-1">
                  <span className={c.tip ? "term" : undefined}>{c.label}</span>
                  {active && (sort!.dir === "asc" ? <ArrowUp size={13} aria-hidden /> : <ArrowDown size={13} aria-hidden />)}
                </span>
              );
              return (
                <th
                  key={c.key}
                  aria-sort={sortable ? (ariaSort as "ascending" | "descending" | "none") : undefined}
                  className={cn(
                    "whitespace-nowrap px-3 py-2.5 text-[13.5px] font-semibold text-ink-2",
                    c.align === "right" ? "text-right" : "text-left",
                    active && "text-ink",
                  )}
                  style={{ width: c.width }}
                >
                  {sortable ? (
                    <HeadTip tip={c.tip}>
                    <button
                      className={cn("-my-1 inline-flex min-h-[30px] items-center hover:text-ink", c.align === "right" && "flex-row-reverse")}
                      onClick={(e) => {
                        // clicks on the definition tooltip still sort
                        e.preventDefault();
                        setSort({
                          key: c.key,
                          dir: active ? (sort!.dir === "asc" ? "desc" : "asc") : c.defaultDir ?? (c.align === "right" ? "desc" : "asc"),
                        });
                      }}
                    >
                      {head}
                    </button>
                    </HeadTip>
                  ) : (
                    <HeadTip tip={c.tip}>
                      <span tabIndex={c.tip ? 0 : undefined}>{head}</span>
                    </HeadTip>
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {topRow && (
            <tr className="border-b border-rule bg-turf-light/70 font-medium">
              {columns.map((c, i) => (
                <td key={c.key} className={cn("px-3 py-2 num", c.align === "right" ? "text-right" : "text-left")}>
                  {i === 0 && topRow.cells[c.key] === undefined ? topRow.label : topRow.cells[c.key] ?? ""}
                </td>
              ))}
            </tr>
          )}
          {sorted.map((r, i) => (
            <tr
              key={rowKey(r)}
              onClick={onRowClick ? () => onRowClick(r) : undefined}
              className={cn(
                "border-b border-rule/70 last:border-0",
                i % 2 === 1 && "bg-[#FAFBF9]",
                onRowClick && "cursor-pointer hover:bg-turf-light/60",
                highlight?.(r) && "!bg-pylon-wash",
                dim?.(r) && "text-ink-3",
              )}
            >
              {columns.map((c) => (
                <td
                  key={c.key}
                  className={cn("px-3 py-[7px]", c.align === "right" ? "num text-right" : "text-left", c.className)}
                >
                  {c.render ? c.render(r) : String(c.value?.(r) ?? (r as Record<string, unknown>)[c.key] ?? "")}
                </td>
              ))}
            </tr>
          ))}
          {sorted.length === 0 && (
            <tr>
              <td colSpan={columns.length} className="px-3 py-6 text-center text-ink-2">
                No rows match. Clear the search or lower the minimum.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

/** Small diverging chip for EPA-like values: blue = better than average, red = worse. */
export function EpaCell({ v, d = 3, scale = 0.25 }: { v: number; d?: number; scale?: number }) {
  if (v == null || Number.isNaN(v)) return <span className="text-ink-3">–</span>;
  const a = Math.min(Math.abs(v) / scale, 1);
  const bg = v >= 0 ? `rgba(37,125,224,${0.06 + 0.22 * a})` : `rgba(236,70,71,${0.06 + 0.22 * a})`;
  const s = Math.abs(v).toFixed(d);
  const zero = Number(s) === 0;
  return (
    <span className="num inline-block rounded px-1.5 py-[1px] text-ink" style={{ background: zero ? "rgba(0,0,0,0.04)" : bg }}>
      {zero ? "" : v > 0 ? "+" : "−"}
      {s}
    </span>
  );
}

function HeadTip({ tip, children }: { tip?: ReactNode; children: ReactElement }) {
  if (!tip) return children;
  return (
    <RT.Root delayDuration={200}>
      <RT.Trigger asChild>{children}</RT.Trigger>
      <RT.Portal>
        <RT.Content
          side="top"
          sideOffset={6}
          className="z-50 max-w-[300px] rounded-md bg-ink px-3 py-2 text-left text-[13px] font-normal leading-snug text-white shadow-lg"
        >
          {tip}
          <RT.Arrow className="fill-ink" />
        </RT.Content>
      </RT.Portal>
    </RT.Root>
  );
}
