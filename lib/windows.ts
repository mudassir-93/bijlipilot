import { toHHmm, toMinutes } from "./time";

/** Time ranges inside [availStart, availEnd] that no outage covers. */
export function powerWindows(
  outages: { start: string; end: string }[],
  availStart: string,
  availEnd: string
): { start: string; end: string }[] {
  const from = toMinutes(availStart);
  const to = toMinutes(availEnd);
  if (Number.isNaN(from) || Number.isNaN(to) || to <= from) return [];
  const sorted = outages
    .map((o) => ({ start: toMinutes(o.start), end: toMinutes(o.end) }))
    .filter((o) => !Number.isNaN(o.start) && !Number.isNaN(o.end) && o.end > o.start)
    .sort((a, b) => a.start - b.start);

  const result: { start: string; end: string }[] = [];
  let cursor = from;
  for (const o of sorted) {
    if (o.start > cursor) result.push({ start: toHHmm(cursor), end: toHHmm(Math.min(o.start, to)) });
    cursor = Math.max(cursor, o.end);
    if (cursor >= to) break;
  }
  if (cursor < to) result.push({ start: toHHmm(cursor), end: toHHmm(to) });
  return result.filter((w) => w.start !== w.end);
}
