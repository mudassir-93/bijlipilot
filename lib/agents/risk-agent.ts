import { OutageRecord } from "@/data/fixtures";
import { ScheduledTask, Task, UserPreferences } from "@/lib/types";
import { scheduleTasks } from "@/lib/scheduler";
import { toHHmm, toMinutes } from "@/lib/time";

export interface RiskItem {
  title: string;
  was: string;
  /** New slot, or null when the task no longer fits at all. */
  now: string | null;
}

export interface RiskReport {
  overrunMinutes: number;
  survives: boolean;
  items: RiskItem[];
}

/** Outages often run late. Re-plans with every outage ending `overrun` minutes later and reports what changes. */
export function stressTest(
  tasks: Task[],
  outages: OutageRecord[],
  prefs: UserPreferences,
  baseline: ScheduledTask[],
  overrun = 60
): RiskReport {
  // Only announced outages are stretched. Predicted windows come from reports and stay as they are.
  const stretched = outages.map((o) =>
    o.kind === "predicted" ? o : { ...o, end: toHHmm(Math.min(23 * 60 + 59, toMinutes(o.end) + overrun)) }
  );
  const stressed = scheduleTasks(tasks, stretched, prefs);

  const items: RiskItem[] = [];
  for (const base of baseline) {
    if (base.status !== "scheduled") continue;
    const after = stressed.find((t) => (t.id ?? t.title) === (base.id ?? base.title));
    const was = `${base.startTime}–${base.endTime}`;
    if (!after || after.status !== "scheduled") items.push({ title: base.title, was, now: null });
    else if (after.startTime !== base.startTime) items.push({ title: base.title, was, now: `${after.startTime}–${after.endTime}` });
  }
  return { overrunMinutes: overrun, survives: items.length === 0, items };
}

/** Share of task priority weight that got a slot, 0–100. High counts 3, medium 2, low 1. */
export function planScore(schedule: ScheduledTask[]): number {
  const weight = { high: 3, medium: 2, low: 1 } as const;
  const total = schedule.reduce((n, t) => n + weight[t.priority], 0);
  if (total === 0) return 0;
  const got = schedule.filter((t) => t.status === "scheduled").reduce((n, t) => n + weight[t.priority], 0);
  return Math.round((got / total) * 100);
}
