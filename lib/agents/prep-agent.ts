import { OutageRecord } from "@/data/fixtures";
import { Task, UserPreferences } from "@/lib/types";
import { toHHmm, toMinutes } from "@/lib/time";

export const PREP_DURATION = 30;
const CHARGE = /\b(charge|charging)\b/i;

/**
 * Adds a "charge devices" task that must finish before the first outage starts.
 * Skipped when: the user has backup power, no outage exists, no task needs electricity,
 * the user already plans to charge, or there is no room before the outage.
 */
export function addPrepTasks(tasks: Task[], outages: OutageRecord[], prefs: UserPreferences): Task[] {
  const unlimitedBackup = prefs.hasBackup && prefs.backupMinutes === undefined;
  if (unlimitedBackup || outages.length === 0) return tasks;
  if (!tasks.some((t) => t.electricityRequired)) return tasks;
  if (tasks.some((t) => CHARGE.test(t.title))) return tasks;

  const firstStart = Math.min(...outages.map((o) => toMinutes(o.start)).filter((m) => !Number.isNaN(m)));
  const from = toMinutes(prefs.availableStart);
  if (!Number.isFinite(firstStart) || Number.isNaN(from) || firstStart - from < PREP_DURATION) return tasks;

  return [
    ...tasks,
    {
      id: "auto-prep",
      title: "Charge phone and laptop before the outage",
      duration: PREP_DURATION,
      deadline: toHHmm(firstStart),
      priority: "high",
      earliestStart: prefs.availableStart,
      electricityRequired: true,
      assumptions: [],
      auto: true,
    },
  ];
}
