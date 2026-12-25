import { OutageRecord, PLAN_DATE } from "@/data/fixtures";
import { toHHmm } from "@/lib/time";

/** One tap from a user: power went off, or power came back. */
export interface Report {
  feeder: string;
  type: "off" | "on";
  /** Unix ms. */
  ts: number;
}

export interface Forecast {
  /** Probability (0–1) of an outage for each hour of the day, Karachi time. */
  hours: number[];
  /** Number of distinct days the estimate is based on. */
  days: number;
}

export const MIN_DAYS = 3;
const KARACHI_OFFSET_MS = 5 * 60 * 60 * 1000;
const OPEN_OUTAGE_CAP_MS = 6 * 60 * 60 * 1000;
const HOUR = 60 * 60 * 1000;

const local = (ts: number) => ts + KARACHI_OFFSET_MS;
const dayKey = (ts: number) => Math.floor(local(ts) / (24 * HOUR));

/** Pairs each "off" with the next "on". An "off" with no "on" lasts until `now`, at most 6 hours. */
export function toIntervals(reports: Report[], now: number): { start: number; end: number }[] {
  const sorted = [...reports].sort((a, b) => a.ts - b.ts);
  const result: { start: number; end: number }[] = [];
  let open: number | null = null;
  for (const r of sorted) {
    if (r.type === "off" && open === null) open = r.ts;
    else if (r.type === "on" && open !== null) {
      result.push({ start: open, end: r.ts });
      open = null;
    }
  }
  if (open !== null) result.push({ start: open, end: Math.min(now, open + OPEN_OUTAGE_CAP_MS) });
  return result;
}

/** Share of observed days on which each hour had an outage. */
export function buildForecast(reports: Report[], now: number): Forecast {
  const intervals = toIntervals(reports, now);
  const observedDays = new Set<number>(reports.map((r) => dayKey(r.ts)));
  const hit: Set<number>[] = Array.from({ length: 24 }, () => new Set<number>());

  for (const { start, end } of intervals) {
    for (let t = Math.floor(local(start) / HOUR) * HOUR; t < local(end); t += HOUR) {
      const day = Math.floor(t / (24 * HOUR));
      observedDays.add(day);
      hit[Math.floor((t % (24 * HOUR)) / HOUR)].add(day);
    }
  }
  const days = observedDays.size;
  return { days, hours: hit.map((h) => (days === 0 ? 0 : h.size / days)) };
}

/** Merges consecutive hours with probability >= threshold into outage-like windows. */
export function predictedWindows(forecast: Forecast, feeder: string, threshold = 0.5): OutageRecord[] {
  if (forecast.days < MIN_DAYS) return [];
  const out: OutageRecord[] = [];
  let startHour: number | null = null;
  for (let h = 0; h <= 24; h++) {
    const hot = h < 24 && forecast.hours[h] >= threshold;
    if (hot && startHour === null) startHour = h;
    if (!hot && startHour !== null) {
      out.push({
        feeder,
        start: toHHmm(startHour * 60),
        end: toHHmm(Math.min(h * 60, 23 * 60 + 59)),
        date: PLAN_DATE,
        source: "community reports",
        timestamp: new Date().toISOString(),
        kind: "predicted",
      });
      startHour = null;
    }
  }
  return out;
}

/** Highest outage probability over the hours a slot touches. */
export function slotRisk(forecast: Forecast, startHHmm: string, endHHmm: string): number {
  if (forecast.days < MIN_DAYS) return 0;
  const [sh] = startHHmm.split(":").map(Number);
  const [eh, em] = endHHmm.split(":").map(Number);
  const lastHour = em > 0 ? eh : eh - 1;
  let max = 0;
  for (let h = sh; h <= Math.min(lastHour, 23); h++) max = Math.max(max, forecast.hours[h] ?? 0);
  return max;
}

/**
 * Deterministic made-up history for demos: 7 days, an outage around 14:00–16:00 on 6 of them,
 * 20:00–21:00 on 3, and a short one at 09:00 on day 4. It is NOT real data and the UI must say so.
 */
export function sampleReports(feeder: string, now: number): Report[] {
  const reports: Report[] = [];
  const midnight = (daysAgo: number) => Math.floor(local(now) / (24 * HOUR)) * 24 * HOUR - daysAgo * 24 * HOUR - KARACHI_OFFSET_MS;
  for (let d = 1; d <= 7; d++) {
    const base = midnight(d);
    if (d !== 4) {
      reports.push({ feeder, type: "off", ts: base + 14 * HOUR + (d % 3) * 10 * 60_000 });
      reports.push({ feeder, type: "on", ts: base + 16 * HOUR - (d % 2) * 15 * 60_000 });
    }
    if (d === 4) {
      reports.push({ feeder, type: "off", ts: base + 9 * HOUR });
      reports.push({ feeder, type: "on", ts: base + 9 * HOUR + 20 * 60_000 });
    }
    if (d % 2 === 1 && d < 7) {
      reports.push({ feeder, type: "off", ts: base + 20 * HOUR });
      reports.push({ feeder, type: "on", ts: base + 21 * HOUR });
    }
  }
  return reports;
}
