"use client";

import { useMemo, useState } from "react";
import { GitCommit } from "lucide-react";
import type { ActivityItem } from "../api";
import UiIcon from "./ui-icon";

interface ContributionHeatmapProps {
  activity: ActivityItem[];
  theme: "dark" | "light";
}

interface DayCell {
  date: string;
  count: number;
  monthIndex: number;
  dayOfMonth: number;
  inRange: boolean;
}

const MONTH_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

const WEEKDAY_LABELS = ["", "Mon", "", "Wed", "", "Fri", ""];

const manilaDateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Manila",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function getTodayManilaYear(): number {
  const iso = manilaDateFormatter.format(new Date());
  return Number(iso.slice(0, 4));
}

function formatUtcIso(utcMs: number): string {
  const d = new Date(utcMs);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function formatReadableDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return `${MONTH_NAMES[m - 1]} ${d}, ${y}`;
}

function getHeatColor(count: number, theme: "dark" | "light"): string {
  if (theme === "light") {
    if (count <= 0) return "bg-slate-200 border-slate-300";
    if (count === 1) return "bg-emerald-200 border-emerald-300";
    if (count === 2) return "bg-emerald-400 border-emerald-500";
    if (count === 3) return "bg-emerald-500 border-emerald-600";
    return "bg-emerald-700 border-emerald-800 shadow-[0_0_6px_rgba(4,120,87,0.35)]";
  }
  if (count <= 0) return "bg-slate-800/80 border-slate-800";
  if (count === 1) return "bg-emerald-900 border-emerald-700";
  if (count === 2) return "bg-emerald-700 border-emerald-500";
  if (count === 3) return "bg-emerald-500 border-emerald-400";
  return "bg-emerald-400 border-emerald-200 shadow-[0_0_8px_rgba(52,211,153,0.6)]";
}

export default function ContributionHeatmap({
  activity,
  theme,
}: ContributionHeatmapProps) {
  const currentYear = useMemo(() => getTodayManilaYear(), []);
  const [selectedYear, setSelectedYear] = useState<number>(currentYear);

  const availableYears = useMemo(() => {
    const years = new Set<number>([currentYear, currentYear - 1]);
    for (const item of activity) {
      const y = Number(item.date.slice(0, 4));
      if (Number.isInteger(y) && y >= 2020 && y <= currentYear) {
        years.add(y);
      }
    }
    return Array.from(years).sort((a, b) => b - a);
  }, [activity, currentYear]);

  const activityByDate = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of activity) {
      map.set(item.date, (map.get(item.date) ?? 0) + item.count);
    }
    return map;
  }, [activity]);

  const { weeks, monthLabels, yearTotal } = useMemo(() => {
    const DAY_MS = 86_400_000;
    const startUtcMs = Date.UTC(selectedYear, 0, 1);
    const endUtcMs = Date.UTC(selectedYear, 11, 31);

    const startDayOfWeek = new Date(startUtcMs).getUTCDay();
    const gridStartMs = startUtcMs - startDayOfWeek * DAY_MS;
    const endDayOfWeek = new Date(endUtcMs).getUTCDay();
    const gridEndMs = endUtcMs + (6 - endDayOfWeek) * DAY_MS;

    const builtWeeks: DayCell[][] = [];
    let currentWeek: DayCell[] = [];
    let total = 0;

    for (let ms = gridStartMs; ms <= gridEndMs; ms += DAY_MS) {
      const dateObj = new Date(ms);
      const iso = formatUtcIso(ms);
      const inRange = ms >= startUtcMs && ms <= endUtcMs;
      const count = inRange ? (activityByDate.get(iso) ?? 0) : 0;
      if (inRange) total += count;

      currentWeek.push({
        date: iso,
        count,
        monthIndex: dateObj.getUTCMonth(),
        dayOfMonth: dateObj.getUTCDate(),
        inRange,
      });

      if (currentWeek.length === 7) {
        builtWeeks.push(currentWeek);
        currentWeek = [];
      }
    }

    const labels: Array<{ colIndex: number; label: string }> = [];
    let lastLabeledMonth = -1;

    builtWeeks.forEach((week, colIndex) => {
      const firstValidDay = week.find((d) => d.inRange);
      if (!firstValidDay) return;

      const monthStartDay = week.find((d) => d.inRange && d.dayOfMonth === 1);
      const targetDay = monthStartDay ?? (colIndex === 0 ? firstValidDay : undefined);

      if (targetDay && targetDay.monthIndex !== lastLabeledMonth) {
        const prev = labels[labels.length - 1];
        if (prev && colIndex - prev.colIndex < 3) {
          labels.pop();
        }
        labels.push({ colIndex, label: MONTH_NAMES[targetDay.monthIndex] });
        lastLabeledMonth = targetDay.monthIndex;
      }
    });

    return { weeks: builtWeeks, monthLabels: labels, yearTotal: total };
  }, [activityByDate, selectedYear]);

  const monthByColumn = useMemo(() => {
    const map = new Map<number, string>();
    for (const item of monthLabels) {
      map.set(item.colIndex, item.label);
    }
    return map;
  }, [monthLabels]);

  const legendCounts = [0, 1, 2, 3, 4];

  return (
    <div className="cpe-card p-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
        <div>
          <h3 className="text-xs font-semibold text-[var(--text-primary)] flex items-center gap-2">
            <UiIcon icon={GitCommit} size="md" className="text-emerald-500" />
            Code Push &amp; Commit Activity ({selectedYear})
          </h3>
          <p className="text-[11px] text-[var(--text-muted)]">
            {yearTotal} total code contribution{yearTotal === 1 ? "" : "s"} recorded in{" "}
            {selectedYear}
          </p>
        </div>

        <div className="flex items-center gap-1.5 text-[10px] text-[var(--text-muted)]">
          <span>Less</span>
          {legendCounts.map((count) => (
            <span
              key={count}
              className={`w-3.5 h-3.5 rounded-[3px] border ${getHeatColor(count, theme)}`}
            />
          ))}
          <span>More</span>
        </div>
      </div>

      <div className="flex flex-col lg:flex-row lg:items-start gap-4">
        <div className="flex-1 min-w-0 overflow-x-auto pb-1">
          <div className="w-max">
            {/* Month Labels */}
            <div className="flex items-center gap-1 pl-8 mb-1.5 h-4">
              {weeks.map((_, colIdx) => (
                <div
                  key={colIdx}
                  className="w-3.5 text-[10px] leading-none text-[var(--text-muted)] whitespace-nowrap overflow-visible"
                >
                  {monthByColumn.get(colIdx) ?? ""}
                </div>
              ))}
            </div>

            {/* Weekday Labels + Heatmap Squares */}
            <div className="flex gap-1.5">
              <div className="grid grid-rows-7 gap-1 w-6 shrink-0">
                {WEEKDAY_LABELS.map((label, rowIdx) => (
                  <div
                    key={rowIdx}
                    className="h-3.5 flex items-center text-[10px] leading-none text-[var(--text-muted)]"
                  >
                    {label}
                  </div>
                ))}
              </div>

              <div
                role="group"
                aria-label={`Daily contribution activity for ${selectedYear}; ${yearTotal} contributions in total`}
                className="grid grid-rows-7 grid-flow-col gap-1"
              >
                {weeks.map((week, colIdx) =>
                  week.map((day, rowIdx) =>
                    day.inRange ? (
                      <div
                        key={`${colIdx}-${rowIdx}`}
                        role="img"
                        aria-label={`${formatReadableDate(day.date)}: ${day.count} contribution${
                          day.count === 1 ? "" : "s"
                        }`}
                        title={`${formatReadableDate(day.date)}: ${day.count} push(es)`}
                        className={`w-3.5 h-3.5 rounded-[3px] border transition ${getHeatColor(
                          day.count,
                          theme
                        )}`}
                      />
                    ) : (
                      <div
                        key={`${colIdx}-${rowIdx}`}
                        className="w-3.5 h-3.5"
                        aria-hidden="true"
                      />
                    )
                  )
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Year Selector Buttons */}
        <div
          className="flex flex-row lg:flex-col gap-1.5 shrink-0"
          role="group"
          aria-label="Select year"
        >
          {availableYears.map((yr) => (
            <button
              key={yr}
              type="button"
              onClick={() => setSelectedYear(yr)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium text-left transition ${
                selectedYear === yr
                  ? "bg-indigo-600 text-white"
                  : "text-[var(--text-muted)] hover:bg-[var(--surface-control)] hover:text-[var(--text-primary)]"
              }`}
            >
              {yr}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
