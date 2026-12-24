import { Task, ScheduledTask, UserPreferences, Fix } from "./types";
import { OutageRecord } from "@/data/fixtures";
import { toHHmm, toMinutes } from "./time";

interface Interval {
  start: number;
  end: number;
}

const PRIORITY_ORDER = { high: 0, medium: 1, low: 2 } as const;

const overlaps = (a: Interval, b: Interval) => a.start < b.end && a.end > b.start;
const fmt = (i: Interval) => `${toHHmm(i.start)}–${toHHmm(i.end)}`;

/** Earliest start in [lower, upper - duration] where the slot overlaps no blocker. */
function findSlot(blockers: Interval[], lower: number, upper: number, duration: number): Interval | null {
  const candidates = [lower, ...blockers.map((b) => b.end)].filter((s) => s >= lower).sort((a, b) => a - b);
  for (const start of candidates) {
    const slot = { start, end: start + duration };
    if (slot.end > upper) return null;
    if (!blockers.some((b) => overlaps(slot, b))) return slot;
  }
  return null;
}

function impossible(task: Task, reason: string, fixes: Fix[] = []): ScheduledTask {
  return {
    ...task,
    startTime: "",
    endTime: "",
    status: "impossible",
    conflictReason: reason,
    suggestions: fixes.map((f) => f.label),
    fixes,
  };
}

/**
 * Places each task in the earliest free slot that:
 *  - lies inside the user's availability window,
 *  - starts at or after the task's earliestStart,
 *  - ends at or before the task's deadline,
 *  - does not overlap a task already placed,
 *  - does not overlap an outage (only if the task needs electricity and there is no backup).
 *
 * Tasks are handled by priority, then deadline. A later task may use a gap
 * that an earlier, higher-priority task left free.
 * Results are returned in that handling order.
 * Scheduled tasks get a `note` when an outage moved them; impossible tasks get `suggestions`.
 */
export function scheduleTasks(
  tasks: Task[],
  outages: OutageRecord[],
  prefs: UserPreferences
): ScheduledTask[] {
  const availStart = toMinutes(prefs.availableStart);
  const availEnd = toMinutes(prefs.availableEnd);
  const outageIntervals: Interval[] = outages
    .map((o) => ({ start: toMinutes(o.start), end: toMinutes(o.end) }))
    .filter((i) => !Number.isNaN(i.start) && !Number.isNaN(i.end) && i.end > i.start);

  const placed: Interval[] = [];
  const sorted = [...tasks].sort(
    (a, b) =>
      PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority] ||
      toMinutes(a.deadline) - toMinutes(b.deadline)
  );

  return sorted.map((task) => {
    const earliest = toMinutes(task.earliestStart);
    const deadline = toMinutes(task.deadline);
    if ([availStart, availEnd, earliest, deadline].some(Number.isNaN) || task.duration <= 0) {
      return impossible(task, "Task or availability time is invalid.");
    }

    const mustAvoidOutage = task.electricityRequired && !prefs.hasBackup;
    const withOutages = mustAvoidOutage ? [...placed, ...outageIntervals] : placed;
    const lower = Math.max(earliest, availStart);
    const upper = Math.min(deadline, availEnd);

    const slot = findSlot(withOutages, lower, upper, task.duration);
    if (slot) {
      placed.push(slot);
      let note: string | undefined;
      if (mustAvoidOutage) {
        const ideal = findSlot(placed.slice(0, -1), lower, upper, task.duration);
        const blocking = ideal && outageIntervals.find((o) => overlaps(ideal, o));
        if (ideal && blocking && ideal.start < slot.start) {
          note = `Moved from ${toHHmm(ideal.start)} because of the ${fmt(blocking)} outage.`;
        }
      }
      return { ...task, startTime: toHHmm(slot.start), endTime: toHHmm(slot.end), status: "scheduled" as const, note };
    }

    // Not placeable: find out which single change would fix it.
    const fixes: Fix[] = [];
    if (mustAvoidOutage) {
      const noOutage = findSlot(placed, lower, upper, task.duration);
      if (noOutage) fixes.push({ kind: "backup", label: `Works with backup power (${fmt(noOutage)}).` });
    }
    const later = findSlot(withOutages, lower, availEnd, task.duration);
    if (later && later.end > deadline) {
      fixes.push({
        kind: "deadline",
        label: `Move the deadline to ${toHHmm(later.end)} or later to fit at ${fmt(later)}.`,
        deadline: toHHmm(later.end),
      });
    }
    const shorter = [45, 30, 15].find(
      (d) => d < task.duration && findSlot(withOutages, lower, upper, d) !== null
    );
    if (shorter) fixes.push({ kind: "shorten", label: `Shorten it to ${shorter} min to fit.`, duration: shorter });

    return impossible(
      task,
      mustAvoidOutage
        ? "No free slot before the deadline that avoids the outage."
        : "No free slot before the deadline inside your available hours.",
      fixes
    );
  });
}
