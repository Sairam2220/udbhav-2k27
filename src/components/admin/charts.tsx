import { useEffect, useRef, useState, type ReactNode } from "react";
import { AdminCard, EmptyState } from "@/components/admin/AdminShell";

/**
 * Series colours, checked for colour-blind separation and contrast on the
 * console surface (#10221a).
 */
export const SERIES = {
  green: "#17a673",
  blue: "#3f86ee",
  amber: "#cf8a12",
  red: "#dc4c5c",
} as const;

export interface Series<K extends string> {
  key: K;
  label: string;
  color: string;
}

const plain = (n: number) => n.toLocaleString("en-IN");
const dayLabel = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });

/** A card with a chart and, on request, the same numbers as a table. */
export function ChartCard({
  title,
  subtitle,
  columns,
  rows,
  empty,
  className,
  children,
}: {
  title: string;
  subtitle?: string;
  columns: string[];
  rows: (string | number)[][];
  empty?: string;
  className?: string;
  children: ReactNode;
}) {
  const [table, setTable] = useState(false);
  return (
    <AdminCard
      title={title}
      subtitle={subtitle}
      className={className}
      actions={
        rows.length > 0 ? (
          <button
            type="button"
            aria-pressed={table}
            onClick={() => setTable((v) => !v)}
            className="rounded-md px-2 py-1 text-xs font-medium text-slate-400 hover:bg-slate-800 hover:text-slate-100"
          >
            {table ? "Chart" : "Table"}
          </button>
        ) : null
      }
    >
      {rows.length === 0 ? (
        <EmptyState>{empty ?? "No data for these filters yet."}</EmptyState>
      ) : table ? (
        <div
          className="max-h-72 overflow-auto"
          tabIndex={0}
          role="region"
          aria-label="Table"
        >
          <table className="w-full text-left text-sm">
            <thead className="sticky top-0 bg-slate-900 text-xs text-slate-400">
              <tr>
                {columns.map((c, i) => (
                  <th
                    key={c}
                    className={`py-2 pr-3 font-medium ${i ? "text-right" : ""}`}
                  >
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, i) => (
                <tr key={i} className="border-t border-slate-800">
                  {row.map((cell, j) => (
                    <td
                      key={j}
                      className={`py-2 pr-3 text-slate-200 ${j ? "text-right tabular-nums" : ""}`}
                    >
                      {typeof cell === "number" ? plain(cell) : cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        children
      )}
    </AdminCard>
  );
}

function Legend({ series }: { series: readonly Series<string>[] }) {
  return (
    <ul className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-300">
      {series.map((s) => (
        <li key={s.key} className="flex items-center gap-1.5">
          <span
            className="h-2.5 w-2.5 rounded-sm"
            style={{ backgroundColor: s.color }}
            aria-hidden="true"
          />
          {s.label}
        </li>
      ))}
    </ul>
  );
}

/** A round axis maximum: 1, 2 or 5 times a power of ten. */
function niceMax(value: number): number {
  if (value <= 4) return 4;
  const power = 10 ** Math.floor(Math.log10(value));
  for (const step of [1, 2, 4, 5, 8, 10])
    if (value <= step * power) return step * power;
  return 10 * power;
}

const HEIGHT = 220;
const PAD = { top: 12, right: 8, bottom: 24, left: 46 };
/** More days than this are added up per week, so columns stay readable. */
const MAX_DAYS = 45;

type DayRow<K extends string> = { date: string } & Record<K, number>;

function byWeek<K extends string>(rows: DayRow<K>[], keys: K[]): DayRow<K>[] {
  if (rows.length <= MAX_DAYS) return rows;
  const weeks: DayRow<K>[] = [];
  rows.forEach((row, i) => {
    if (i % 7 === 0) weeks.push({ ...row });
    else
      for (const key of keys) {
        const week = weeks[weeks.length - 1]! as Record<K, number>;
        week[key] += row[key];
      }
  });
  return weeks;
}

/** Stacked daily (or weekly) columns with a tooltip per column. */
export function TimeColumns<K extends string>({
  data,
  series,
  format = plain,
  label,
}: {
  data: DayRow<K>[];
  series: readonly Series<K>[];
  format?: (n: number) => string;
  label: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(600);
  const [active, setActive] = useState<number | null>(null);
  useEffect(() => {
    if (!box.current) return;
    const observer = new ResizeObserver(([entry]) =>
      setWidth(Math.max(240, entry!.contentRect.width)),
    );
    observer.observe(box.current);
    return () => observer.disconnect();
  }, []);

  const keys = series.map((s) => s.key);
  const rows = byWeek(data, keys);
  const weekly = rows.length !== data.length;
  const total = (row: DayRow<K>) => keys.reduce((sum, k) => sum + row[k], 0);
  const max = niceMax(Math.max(...rows.map(total)));
  const plotW = width - PAD.left - PAD.right;
  const plotH = HEIGHT - PAD.top - PAD.bottom;
  const band = plotW / rows.length;
  const bar = Math.max(2, Math.min(24, band - 2));
  const every = Math.ceil(rows.length / Math.max(2, Math.floor(plotW / 64)));
  const y = (v: number) => PAD.top + plotH - (v / max) * plotH;
  const name = (row: DayRow<K>) =>
    `${weekly ? "Week from " : ""}${dayLabel(row.date)}`;
  const current = active === null ? null : rows[active];

  return (
    <div>
      {series.length > 1 ? <Legend series={series} /> : null}
      <div ref={box} className="relative">
        <svg
          width={width}
          height={HEIGHT}
          role="img"
          aria-label={`${label}. Use the Table button for the numbers.`}
          onPointerLeave={() => setActive(null)}
          className="block"
        >
          {[0, 0.25, 0.5, 0.75, 1].map((t) => (
            <g key={t}>
              <line
                x1={PAD.left}
                x2={width - PAD.right}
                y1={y(max * t)}
                y2={y(max * t)}
                stroke="var(--color-slate-800)"
              />
              <text
                x={PAD.left - 8}
                y={y(max * t) + 4}
                textAnchor="end"
                fontSize="11"
                fill="var(--color-slate-400)"
              >
                {(max * t).toLocaleString(
                  "en-IN",
                  max >= 10000 ? { notation: "compact" } : {},
                )}
              </text>
            </g>
          ))}
          {rows.map((row, i) => {
            const x = PAD.left + i * band + (band - bar) / 2;
            let base = 0;
            return (
              <g
                key={row.date}
                opacity={active === null || active === i ? 1 : 0.55}
              >
                {series.map((s) => {
                  const value = row[s.key];
                  if (!value) return null;
                  const top = y(base + value);
                  const height = y(base) - top - (base ? 2 : 0);
                  base += value;
                  const isTop = base === total(row);
                  const r = isTop ? Math.min(4, bar / 2, height) : 0;
                  return (
                    <path
                      key={s.key}
                      fill={s.color}
                      d={`M${x},${top + height}V${top + r}q0,${-r} ${r},${-r}h${bar - 2 * r}q${r},0 ${r},${r}V${top + height}Z`}
                    />
                  );
                })}
                <rect
                  x={PAD.left + i * band}
                  y={PAD.top}
                  width={band}
                  height={plotH}
                  fill="transparent"
                  onPointerEnter={() => setActive(i)}
                  onPointerDown={() => setActive(i)}
                />
                {i % every === 0 ? (
                  <text
                    x={PAD.left + i * band + band / 2}
                    y={HEIGHT - 6}
                    textAnchor="middle"
                    fontSize="11"
                    fill="var(--color-slate-400)"
                  >
                    {dayLabel(row.date)}
                  </text>
                ) : null}
              </g>
            );
          })}
        </svg>
        {current ? (
          <div
            className="pointer-events-none absolute top-0 z-10 w-max rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs shadow-xl"
            style={
              active! < rows.length / 2
                ? { left: PAD.left + (active! + 1) * band + 4 }
                : { right: width - PAD.left - active! * band + 4 }
            }
          >
            <p className="font-medium text-white">{name(current)}</p>
            {series.map((s) => (
              <p
                key={s.key}
                className="mt-1 flex items-center gap-1.5 text-slate-300"
              >
                <span
                  className="h-2 w-2 rounded-sm"
                  style={{ backgroundColor: s.color }}
                />
                {s.label}
                <span className="ml-auto pl-3 font-semibold text-white tabular-nums">
                  {format(current[s.key])}
                </span>
              </p>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}

/** Horizontal bars, one value each. */
export function BarList({
  items,
  format = plain,
  color = SERIES.green,
}: {
  items: { label: string; value: number; note?: string }[];
  format?: (n: number) => string;
  color?: string;
}) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <ul className="space-y-3">
      {items.map((item) => (
        <li key={item.label}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 text-slate-200">{item.label}</span>
            <span className="shrink-0 font-semibold text-white tabular-nums">
              {format(item.value)}
            </span>
          </div>
          <div className="mt-1 h-2 rounded-full bg-slate-800">
            <div
              className="h-2 rounded-full"
              style={{
                width: `${(item.value / max) * 100}%`,
                minWidth: item.value ? 4 : 0,
                backgroundColor: color,
              }}
            />
          </div>
          {item.note ? (
            <p className="mt-1 text-xs text-slate-400">{item.note}</p>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

/** Parts of a whole per row, e.g. evaluation progress of each domain. */
export function StackedBars<K extends string>({
  rows,
  series,
}: {
  rows: { label: string; values: Record<K, number> }[];
  series: readonly Series<K>[];
}) {
  const max = Math.max(
    1,
    ...rows.map((r) => series.reduce((sum, s) => sum + r.values[s.key], 0)),
  );
  return (
    <div>
      <Legend series={series} />
      <ul className="space-y-3.5">
        {rows.map((row) => (
          <li key={row.label}>
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
              <span className="text-slate-200">{row.label}</span>
              <span className="text-xs text-slate-400 tabular-nums">
                {series
                  .map((s) => `${s.label} ${plain(row.values[s.key])}`)
                  .join(" · ")}
              </span>
            </div>
            <div className="mt-1.5 flex h-2.5 gap-0.5">
              {series.map((s) =>
                row.values[s.key] ? (
                  <div
                    key={s.key}
                    title={`${s.label}: ${row.values[s.key]}`}
                    className="rounded-sm"
                    style={{
                      width: `${(row.values[s.key] / max) * 100}%`,
                      minWidth: 4,
                      backgroundColor: s.color,
                    }}
                  />
                ) : null,
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
