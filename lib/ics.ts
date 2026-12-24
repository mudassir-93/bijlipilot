import { createEvents, EventAttributes } from "ics";
import { ScheduledTask } from "./types";
import { toMinutes } from "./time";

interface Range {
  start: string;
  end: string;
}

const ALARM_MINUTES = 30;

function times(date: string, range: Range) {
  const [y, m, d] = date.split("-").map(Number);
  const s = toMinutes(range.start);
  const e = toMinutes(range.end);
  return {
    start: [y, m, d, Math.floor(s / 60), s % 60] as [number, number, number, number, number],
    end: [y, m, d, Math.floor(e / 60), e % 60] as [number, number, number, number, number],
    startInputType: "local" as const,
    startOutputType: "local" as const,
    endInputType: "local" as const,
    endOutputType: "local" as const,
  };
}

/**
 * Builds an .ics file (floating local time) for `date` (YYYY-MM-DD):
 * one event per scheduled task, plus one event per outage with an alarm
 * 30 minutes before it starts. Returns null when there is nothing to export.
 */
export function buildIcs(tasks: ScheduledTask[], outages: Range[], date: string): string | null {
  const taskEvents: EventAttributes[] = tasks
    .filter((t) => t.status === "scheduled")
    .map((t) => ({
      ...times(date, { start: t.startTime, end: t.endTime }),
      title: t.title,
      description: t.note,
    }));
  if (taskEvents.length === 0) return null;

  const outageEvents: EventAttributes[] = outages.map((o) => ({
    ...times(date, o),
    title: "Power outage",
    description: "Announced maintenance outage. Charge devices and save work before it starts.",
    alarms: [
      {
        action: "display",
        description: `Outage starts in ${ALARM_MINUTES} min. Charge devices and save work.`,
        trigger: { minutes: ALARM_MINUTES, before: true },
      },
    ],
  }));

  const { error, value } = createEvents([...taskEvents, ...outageEvents]);
  return error || !value ? null : value;
}
