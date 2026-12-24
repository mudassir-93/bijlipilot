import { createEvents, EventAttributes } from "ics";
import { ScheduledTask } from "./types";
import { toMinutes } from "./time";

/** Builds an .ics file (floating local time) for the scheduled tasks on `date` (YYYY-MM-DD). */
export function buildIcs(tasks: ScheduledTask[], date: string): string | null {
  const [y, m, d] = date.split("-").map(Number);
  const events: EventAttributes[] = tasks
    .filter((t) => t.status === "scheduled")
    .map((t) => {
      const s = toMinutes(t.startTime);
      const e = toMinutes(t.endTime);
      return {
        title: t.title,
        start: [y, m, d, Math.floor(s / 60), s % 60],
        end: [y, m, d, Math.floor(e / 60), e % 60],
        startInputType: "local",
        startOutputType: "local",
        endInputType: "local",
        endOutputType: "local",
      } as EventAttributes;
    });
  if (events.length === 0) return null;
  const { error, value } = createEvents(events);
  return error || !value ? null : value;
}
