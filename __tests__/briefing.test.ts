import { buildBriefing } from "../lib/briefing";
import { scheduleTasks } from "../lib/scheduler";

it("lists the outage, the plan and tasks that do not fit", () => {
  const prefs = { feeder: "H", availableStart: "08:00", availableEnd: "22:00", hasBackup: false };
  const out = [{ feeder: "H", start: "10:00", end: "17:00", date: "d", source: "s", timestamp: "t" }];
  const schedule = scheduleTasks(
    [
      { title: "Early", duration: 30, deadline: "09:00", priority: "high" as const, earliestStart: "08:00", electricityRequired: true },
      { title: "Stuck", duration: 60, deadline: "16:00", priority: "low" as const, earliestStart: "11:00", electricityRequired: true },
    ],
    out,
    prefs
  );
  const text = buildBriefing({ date: "2026-12-25", feeder: "H", outages: [{ start: "10:00", end: "17:00" }], likely: [], schedule });
  expect(text).toContain("Announced outage: 10:00–17:00");
  expect(text).toContain("- 08:00–08:30 Early");
  expect(text).toContain("Does not fit:\n- Stuck (by 16:00)");
});
