import { addPrepTasks } from "../lib/agents/prep-agent";
import { planScore, stressTest } from "../lib/agents/risk-agent";
import { scheduleTasks } from "../lib/scheduler";
import { parseTasksBasic } from "../lib/agents/fallback-parser";
import { Task, UserPreferences } from "../lib/types";
import { OutageRecord } from "../data/fixtures";

const prefs: UserPreferences = { feeder: "H", availableStart: "08:00", availableEnd: "22:00", hasBackup: false };
const outages: OutageRecord[] = [{ feeder: "H", start: "10:00", end: "17:00", date: "2026-12-25", source: "t", timestamp: "t" }];
const task = (over: Partial<Task>): Task => ({
  title: "Work", duration: 60, deadline: "22:00", priority: "medium", earliestStart: "08:00", electricityRequired: true, ...over,
});

describe("prep agent", () => {
  it("adds a charge task due at outage start", () => {
    const out = addPrepTasks([task({})], outages, prefs);
    expect(out).toHaveLength(2);
    expect(out[1]).toMatchObject({ auto: true, deadline: "10:00" });
  });
  it("does nothing with backup power", () => {
    expect(addPrepTasks([task({})], outages, { ...prefs, hasBackup: true })).toHaveLength(1);
  });
  it("does nothing when the user already plans to charge", () => {
    expect(addPrepTasks([task({ title: "charge laptop" })], outages, prefs)).toHaveLength(1);
  });
  it("does nothing when there is no room before the outage", () => {
    expect(addPrepTasks([task({})], outages, { ...prefs, availableStart: "09:45" })).toHaveLength(1);
  });
  it("does nothing when no task needs electricity", () => {
    expect(addPrepTasks([task({ electricityRequired: false })], outages, prefs)).toHaveLength(1);
  });
});

describe("risk agent", () => {
  it("reports tasks that move or fail when the outage runs late", () => {
    const tasks = [task({ id: "a", title: "A", earliestStart: "17:00", deadline: "18:00" })];
    const base = scheduleTasks(tasks, outages, prefs);
    const report = stressTest(tasks, outages, prefs, base, 60);
    expect(base[0].startTime).toBe("17:00");
    expect(report.survives).toBe(false);
    expect(report.items[0]).toMatchObject({ title: "A", now: null });
  });
  it("survives when nothing depends on the outage end", () => {
    const tasks = [task({ id: "a", deadline: "09:00" })];
    const base = scheduleTasks(tasks, outages, prefs);
    expect(stressTest(tasks, outages, prefs, base).survives).toBe(true);
  });
  it("scores by priority weight", () => {
    const sched = scheduleTasks(
      [task({ id: "h", priority: "high", deadline: "09:00" }), task({ id: "l", priority: "low", earliestStart: "11:00", deadline: "12:00" })],
      outages, prefs
    );
    expect(planScore(sched)).toBe(75);
  });
});

describe("fixes and assumptions", () => {
  it("gives applicable fixes for an impossible task", () => {
    const [r] = scheduleTasks([task({ earliestStart: "11:00", deadline: "16:00" })], outages, prefs);
    expect(r.fixes?.find((f) => f.kind === "deadline")?.deadline).toBe("18:00");
  });
  it("records what the parser guessed", () => {
    const [t] = parseTasksBasic("email bhejna").tasks;
    expect(t.assumptions).toEqual(expect.arrayContaining([expect.stringContaining("duration"), expect.stringContaining("deadline")]));
    const [u] = parseTasksBasic("upload 30 min before 2").tasks;
    expect(u.deadline).toBe("14:00");
    expect(u.assumptions?.some((a) => a.includes("afternoon"))).toBe(true);
  });
});
