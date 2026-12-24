import { Task, ScheduledTask, UserPreferences } from "./types";
import { OutageRecord } from "@/data/fixtures";
import { toHHmm, toMinutes } from "./time";

interface Interval {
  start: number;
  end: number;
}

const PRIORITY_ORDER = { high: 0, medium: 1, low: 2 } as const;

const overlaps = (a: Interval, b: Interval) => a.start < b.end && a.end > b.start;

function impossible(task: Task, reason: string): ScheduledTask {
  return { ...task, startTime: "", endTime: "", status: "impossible", conflictReason: reason };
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

    const blockers: Interval[] = [...placed];
    const mustAvoidOutage = task.electricityRequired && !prefs.hasBackup;
    if (mustAvoidOutage) blockers.push(...outageIntervals);

    const lowerBound = Math.max(earliest, availStart);
    const upperBound = Math.min(deadline, availEnd);

    // Candidate starts: the lower bound, plus the end of every blocker.
    const candidates = [lowerBound, ...blockers.map((b) => b.end)]
      .filter((s) => s >= lowerBound)
      .sort((a, b) => a - b);

    for (const start of candidates) {
      const slot = { start, end: start + task.duration };
      if (slot.end > upperBound) break;
      if (blockers.some((b) => overlaps(slot, b))) continue;
      placed.push(slot);
      return {
        ...task,
        startTime: toHHmm(slot.start),
        endTime: toHHmm(slot.end),
        status: "scheduled" as const,
      };
    }

    return impossible(
      task,
      mustAvoidOutage
        ? "No free slot before the deadline that avoids the outage."
        : "No free slot before the deadline inside your available hours."
    );
  });
}
