import { ScheduledTask } from "./types";

interface Range {
  start: string;
  end: string;
}

/** Plain-text day summary for sharing, for example in WhatsApp. */
export function buildBriefing(args: {
  date: string;
  feeder: string;
  outages: Range[];
  likely: Range[];
  schedule: ScheduledTask[];
}): string {
  const { date, feeder, outages, likely, schedule } = args;
  const placed = schedule.filter((t) => t.status === "scheduled").sort((a, b) => a.startTime.localeCompare(b.startTime));
  const failed = schedule.filter((t) => t.status !== "scheduled");
  const range = (r: Range) => `${r.start}–${r.end}`;

  const lines = [`BijliPilot, ${date}, ${feeder}`, ""];
  lines.push(outages.length ? `Announced outage: ${outages.map(range).join(", ")}` : "No announced outage.");
  if (likely.length) lines.push(`Likely outage (from reports): ${likely.map(range).join(", ")}`);
  lines.push("", "Plan:");
  if (placed.length === 0) lines.push("- nothing scheduled");
  for (const t of placed) lines.push(`- ${t.startTime}–${t.endTime} ${t.title}${t.onBackup ? " (on backup)" : ""}`);
  if (failed.length) {
    lines.push("", "Does not fit:");
    for (const t of failed) lines.push(`- ${t.title} (by ${t.deadline})`);
  }
  return lines.join("\n");
}
