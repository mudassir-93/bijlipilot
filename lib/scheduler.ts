import { Task, ScheduledTask, UserPreferences, Fix } from "./types";
import { OutageRecord } from "@/data/fixtures";
import { toHHmm, toMinutes } from "./time";

interface Interval {
  start: number;
  end: number;
}

const PRIORITY_ORDER = { high: 0, medium: 1, low: 2 } as const;

const overlapMinutes = (a: Interval, b: Interval) => Math.max(0, Math.min(a.end, b.end) - Math.max(a.start, b.start));
const overlaps = (a: Interval, b: Interval) => overlapMinutes(a, b) > 0;
const fmt = (i: Interval) => `${toHHmm(i.start)}–${toHHmm(i.end)}`;

/** Backup runtime per outage in minutes. 0 = none, Infinity = unlimited. */
export function backupBudget(prefs: UserPreferences): number {
  if (!prefs.hasBackup) return 0;
  return prefs.backupMinutes === undefined ? Infinity : Math.max(0, prefs.backupMinutes);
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
 *  - overlaps an outage only if the task does not need electricity, or the backup
 *    still has enough runtime left for that outage (see `backupBudget`).
 *
 * Tasks are handled by priority, then deadline. A later task may use a gap
 * that an earlier, higher-priority task left free.
 * Results are returned in that handling order.
 * Scheduled tasks get a `note` when an outage moved them or they run on backup;
 * impossible tasks get `suggestions` and applicable `fixes`.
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

  const budget = backupBudget(prefs);
  const remaining = outageIntervals.map(() => budget);
  const placed: Interval[] = [];
  const sorted = [...tasks].sort(
    (a, b) =>
      PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority] ||
      toMinutes(a.deadline) - toMinutes(b.deadline)
  );

  /** Earliest start where the slot hits no placed task and, if `useOutages`, fits the backup budget. */
  function findSlot(lower: number, upper: number, duration: number, useOutages: boolean, budgetLeft = remaining): Interval | null {
    const candidates = [lower, ...placed.map((b) => b.end), ...(useOutages ? outageIntervals.map((o) => o.end) : [])]
      .filter((s) => s >= lower)
      .sort((a, b) => a - b);
    for (const start of candidates) {
      const slot = { start, end: start + duration };
      if (slot.end > upper) return null;
      if (placed.some((b) => overlaps(slot, b))) continue;
      if (useOutages && outageIntervals.some((o, i) => overlapMinutes(slot, o) > budgetLeft[i])) continue;
      return slot;
    }
    return null;
  }

  const usedOutageMinutes = (slot: Interval) => outageIntervals.reduce((n, o) => n + overlapMinutes(slot, o), 0);

  return sorted.map((task) => {
    const earliest = toMinutes(task.earliestStart);
    const deadline = toMinutes(task.deadline);
    if ([availStart, availEnd, earliest, deadline].some(Number.isNaN) || task.duration <= 0) {
      return impossible(task, "Task or availability time is invalid.");
    }

    const checkOutages = task.electricityRequired && budget !== Infinity;
    const lower = Math.max(earliest, availStart);
    const upper = Math.min(deadline, availEnd);

    const slot = findSlot(lower, upper, task.duration, checkOutages);
    if (slot) {
      const ideal = checkOutages ? findSlot(lower, upper, task.duration, false) : null;
      const blocking = ideal && outageIntervals.find((o) => overlaps(ideal, o));
      const used = task.electricityRequired ? usedOutageMinutes(slot) : 0;
      let note: string | undefined;

      if (used > 0 && checkOutages) {
        outageIntervals.forEach((o, i) => (remaining[i] -= overlapMinutes(slot, o)));
        note = `Runs on backup for ${used} min of the outage.`;
      } else if (used > 0) {
        note = "Runs on backup power during the outage.";
      } else if (ideal && blocking && ideal.start < slot.start) {
        note = `Moved from ${toHHmm(ideal.start)} because of the ${fmt(blocking)} outage.`;
      }

      placed.push(slot);
      return {
        ...task,
        startTime: toHHmm(slot.start),
        endTime: toHHmm(slot.end),
        status: "scheduled" as const,
        note,
        onBackup: used > 0 || undefined,
      };
    }

    // Not placeable: find out which single change would fix it.
    const fixes: Fix[] = [];
    if (checkOutages) {
      const free = findSlot(lower, upper, task.duration, false);
      if (free) {
        const needed = usedOutageMinutes(free);
        fixes.push({
          kind: "backup",
          minutes: needed,
          label: `Works with ${needed} min of backup power (${fmt(free)}).`,
        });
      }
    }
    const later = findSlot(lower, availEnd, task.duration, checkOutages);
    if (later && later.end > deadline) {
      fixes.push({
        kind: "deadline",
        label: `Move the deadline to ${toHHmm(later.end)} or later to fit at ${fmt(later)}.`,
        deadline: toHHmm(later.end),
      });
    }
    const shorter = [45, 30, 15].find((d) => d < task.duration && findSlot(lower, upper, d, checkOutages) !== null);
    if (shorter) fixes.push({ kind: "shorten", label: `Shorten it to ${shorter} min to fit.`, duration: shorter });

    return impossible(
      task,
      checkOutages
        ? "No free slot before the deadline that avoids the outage."
        : "No free slot before the deadline inside your available hours.",
      fixes
    );
  });
}
