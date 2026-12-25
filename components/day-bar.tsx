import { toMinutes } from "@/lib/time";
import type { ScheduledTask } from "@/lib/types";

interface Range {
  start: string;
  end: string;
  kind?: "announced" | "predicted";
}

const DAY_START = 6 * 60;
const DAY_END = 24 * 60;
const pct = (m: number) => ((Math.min(Math.max(m, DAY_START), DAY_END) - DAY_START) / (DAY_END - DAY_START)) * 100;

/** One-line view of the day: outages in red, scheduled tasks in dark. */
export function DayBar({ outages, tasks }: { outages: Range[]; tasks: ScheduledTask[] }) {
  const hours = [6, 9, 12, 15, 18, 21, 24];
  return (
    <div aria-label="Day timeline from 06:00 to 24:00">
      <div className="relative h-8 rounded-md border bg-muted">
        {outages.map((o, i) => (
          <div
            key={`o${i}`}
            title={`${o.kind === "predicted" ? "Likely outage" : "Outage"} ${o.start}–${o.end}`}
            className={o.kind === "predicted" ? "absolute inset-y-0 bg-amber-400/40" : "absolute inset-y-0 bg-destructive/25"}
            style={{ left: `${pct(toMinutes(o.start))}%`, width: `${pct(toMinutes(o.end)) - pct(toMinutes(o.start))}%` }}
          />
        ))}
        {tasks
          .filter((t) => t.status === "scheduled")
          .map((t, i) => (
            <div
              key={`t${i}`}
              title={`${t.title} ${t.startTime}–${t.endTime}`}
              className="absolute inset-y-1 rounded-sm bg-primary"
              style={{ left: `${pct(toMinutes(t.startTime))}%`, width: `${pct(toMinutes(t.endTime)) - pct(toMinutes(t.startTime))}%` }}
            />
          ))}
      </div>
      <div className="relative mt-1 h-4 text-xs text-muted-foreground">
        {hours.map((h) => (
          <span
            key={h}
            className="absolute -translate-x-1/2 tabular-nums first:translate-x-0 last:-translate-x-full"
            style={{ left: `${pct(h * 60)}%` }}
          >
            {String(h % 24).padStart(2, "0")}
          </span>
        ))}
      </div>
      <p className="mt-2 text-xs text-muted-foreground">Red: announced outage. Amber: likely outage from reports. Dark: your tasks.</p>
    </div>
  );
}
