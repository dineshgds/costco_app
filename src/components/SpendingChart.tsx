import { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { Receipt } from "../types/receipt";
import {
  computeMonthlySeries,
  computeYearlySeries,
  computeYoYMonthlySeries,
} from "../lib/analytics";
import { formatCents } from "../lib/money";

type ChartMode = "monthly" | "yearly" | "yoy";

const YOY_COLORS = ["#94a3b8", "#0ea5e9", "#0060a9", "#f59e0b", "#10b981"];

interface SpendingChartProps {
  receipts: Receipt[];
  onSelectMonth: (month: string) => void;
}

export function SpendingChart({ receipts, onSelectMonth }: SpendingChartProps) {
  const [mode, setMode] = useState<ChartMode>("monthly");

  const monthly = useMemo(() => computeMonthlySeries(receipts), [receipts]);
  const yearly = useMemo(() => computeYearlySeries(receipts), [receipts]);
  const yoy = useMemo(() => computeYoYMonthlySeries(receipts), [receipts]);

  return (
    <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <div>
          <h2 className="text-base font-semibold tracking-tight">
            Spending Over Time
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {mode === "monthly"
              ? "Tap any month bar to view its receipts"
              : mode === "yearly"
                ? "Net spend by calendar year"
                : "Month-by-month comparison across years"}
          </p>
        </div>

        <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-0.5 text-xs font-medium">
          {(
            [
              ["monthly", "Monthly"],
              ["yearly", "Yearly"],
              ["yoy", "YoY"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setMode(id)}
              className={`px-3 py-1.5 rounded-lg transition-colors ${
                mode === id
                  ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs"
                  : "text-slate-500 dark:text-slate-400"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {receipts.length === 0 ? (
        <div className="h-64 flex items-center justify-center text-sm text-slate-400">
          No receipts match the current filters.
        </div>
      ) : (
        <div className="h-64 sm:h-72 w-full">
          {mode === "monthly" && (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={monthly}
                margin={{ top: 8, right: 8, left: 0, bottom: 8 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="rgba(148, 163, 184, 0.25)"
                />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: "#64748b" }}
                  axisLine={false}
                  tickLine={false}
                  minTickGap={16}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: "#64748b" }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `$${v}`}
                  width={54}
                />
                <Tooltip
                  cursor={{ fill: "rgba(148,163,184,0.12)" }}
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const p = payload[0].payload;
                    return (
                      <div className="rounded-xl bg-slate-900 dark:bg-slate-800 text-white px-3 py-2 text-xs shadow-lg border border-slate-700">
                        <div className="font-semibold mb-1">{p.month}</div>
                        <div className="tabular-nums">
                          Net spend: {formatCents(p.netSpendCents)}
                        </div>
                        <div className="tabular-nums text-slate-300">
                          Trips: {p.tripCount} • Avg: {formatCents(p.avgBasketCents)}
                        </div>
                      </div>
                    );
                  }}
                />
                <Bar
                  dataKey="netSpendDollars"
                  radius={[6, 6, 0, 0]}
                  cursor="pointer"
                  onClick={(data) => {
                    if (data && data.month) {
                      onSelectMonth(String(data.month));
                    }
                  }}
                >
                  {monthly.map((entry) => (
                    <Cell
                      key={entry.month}
                      fill={entry.netSpendCents < 0 ? "#ef4444" : "#0060a9"}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}

          {mode === "yearly" && (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={yearly}
                margin={{ top: 8, right: 8, left: 0, bottom: 8 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="rgba(148, 163, 184, 0.25)"
                />
                <XAxis
                  dataKey="year"
                  tick={{ fontSize: 12, fill: "#64748b" }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: "#64748b" }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `$${v}`}
                  width={60}
                />
                <Tooltip
                  cursor={{ fill: "rgba(148,163,184,0.12)" }}
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const p = payload[0].payload;
                    return (
                      <div className="rounded-xl bg-slate-900 dark:bg-slate-800 text-white px-3 py-2 text-xs shadow-lg border border-slate-700">
                        <div className="font-semibold mb-1">{p.year}</div>
                        <div className="tabular-nums">
                          Net spend: {formatCents(p.netSpendCents)}
                        </div>
                        <div className="tabular-nums text-slate-300">
                          Trips: {p.tripCount} • Avg: {formatCents(p.avgBasketCents)}
                        </div>
                      </div>
                    );
                  }}
                />
                <Bar dataKey="netSpendDollars" fill="#0060a9" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}

          {mode === "yoy" && (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={yoy.points}
                margin={{ top: 8, right: 12, left: 0, bottom: 8 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="rgba(148, 163, 184, 0.25)"
                />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: "#64748b" }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: "#64748b" }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `$${v}`}
                  width={54}
                />
                <Tooltip
                  content={({ active, payload, label }) => {
                    if (!active || !payload?.length) return null;
                    return (
                      <div className="rounded-xl bg-slate-900 dark:bg-slate-800 text-white px-3 py-2 text-xs shadow-lg border border-slate-700">
                        <div className="font-semibold mb-1">{label}</div>
                        {payload.map((entry) => (
                          <div
                            key={String(entry.dataKey)}
                            className="flex items-center justify-between gap-4 tabular-nums"
                          >
                            <span style={{ color: entry.color }}>
                              {String(entry.dataKey)}:
                            </span>
                            <span>
                              {formatCents(Math.round(Number(entry.value || 0) * 100))}
                            </span>
                          </div>
                        ))}
                      </div>
                    );
                  }}
                />
                <Legend wrapperStyle={{ fontSize: "12px" }} />
                {yoy.years.map((year, idx) => (
                  <Line
                    key={year}
                    type="monotone"
                    dataKey={year}
                    stroke={YOY_COLORS[idx % YOY_COLORS.length]}
                    strokeWidth={idx === yoy.years.length - 1 ? 2.5 : 1.75}
                    dot={{ r: 3 }}
                    activeDot={{ r: 5 }}
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>
      )}
    </section>
  );
}
