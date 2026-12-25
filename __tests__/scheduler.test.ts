import { scheduleTasks } from "../lib/scheduler";
import { Task, UserPreferences } from "../lib/types";
import { OutageRecord } from "@/data/fixtures";

describe("BijliPilot Scheduler", () => {
  const prefs: UserPreferences = {
    feeder: "HINGORABAD",
    availableStart: "08:00",
    availableEnd: "22:00",
    hasBackup: false,
  };

  const outages: OutageRecord[] = [
    {
      feeder: "HINGORABAD",
      start: "10:00",
      end: "17:00",
      date: "2026-12-25",
      source: "test",
      timestamp: "test",
    },
  ];

  it("should schedule a task before the outage", () => {
    const tasks: Task[] = [
      {
        title: "Morning Work",
        duration: 60,
        deadline: "10:00",
        priority: "high",
        earliestStart: "08:00",
        electricityRequired: true,
      },
    ];

    const result = scheduleTasks(tasks, outages, prefs);
    expect(result[0].status).toBe("scheduled");
    expect(result[0].startTime).toBe("08:00");
    expect(result[0].endTime).toBe("09:00");
  });

  it("should schedule a task after the outage if before deadline", () => {
    const tasks: Task[] = [
      {
        title: "Evening Work",
        duration: 60,
        deadline: "20:00",
        priority: "high",
        earliestStart: "10:00",
        electricityRequired: true,
      },
    ];

    const result = scheduleTasks(tasks, outages, prefs);
    expect(result[0].status).toBe("scheduled");
    expect(result[0].startTime).toBe("17:00");
    expect(result[0].endTime).toBe("18:00");
  });

  it("should mark task impossible if it can only fit during outage", () => {
    const tasks: Task[] = [
      {
        title: "Midday Work",
        duration: 60,
        deadline: "16:00", // Outage ends at 17:00
        priority: "high",
        earliestStart: "11:00",
        electricityRequired: true,
      },
    ];

    const result = scheduleTasks(tasks, outages, prefs);
    expect(result[0].status).toBe("impossible");
  });

  it("should respect user availability boundaries", () => {
    const restrictedPrefs = { ...prefs, availableStart: "18:00" };
    const tasks: Task[] = [
      {
        title: "Early Task",
        duration: 30,
        deadline: "22:00",
        priority: "high",
        earliestStart: "08:00",
        electricityRequired: true,
      },
    ];

    const result = scheduleTasks(tasks, outages, restrictedPrefs);
    expect(result[0].startTime).toBe("18:00");
  });

  it("should handle multiple tasks and avoid overlaps", () => {
    const tasks: Task[] = [
      {
        title: "Task 1",
        duration: 30,
        deadline: "10:00",
        priority: "high",
        earliestStart: "08:00",
        electricityRequired: true,
      },
      {
        title: "Task 2",
        duration: 30,
        deadline: "10:00",
        priority: "high",
        earliestStart: "08:00",
        electricityRequired: true,
      },
    ];

    const result = scheduleTasks(tasks, outages, prefs);
    expect(result[0].startTime).toBe("08:00");
    expect(result[1].startTime).toBe("08:30");
  });

  it("allows a task to end exactly at its deadline", () => {
    const result = scheduleTasks(
      [{ title: "Tight", duration: 60, deadline: "09:00", priority: "high", earliestStart: "08:00", electricityRequired: true }],
      outages,
      prefs
    );
    expect(result[0].status).toBe("scheduled");
    expect(result[0].endTime).toBe("09:00");
  });

  it("fills an early gap with a lower-priority task after a high-priority task is pushed past the outage", () => {
    const tasks: Task[] = [
      { title: "Big", duration: 60, deadline: "20:00", priority: "high", earliestStart: "10:00", electricityRequired: true },
      { title: "Small", duration: 30, deadline: "20:00", priority: "low", earliestStart: "08:00", electricityRequired: true },
    ];
    const result = scheduleTasks(tasks, outages, prefs);
    expect(result[0].startTime).toBe("17:00");
    expect(result[1].startTime).toBe("08:00");
  });

  it("ignores outages for tasks that do not need electricity", () => {
    const result = scheduleTasks(
      [{ title: "Read", duration: 60, deadline: "16:00", priority: "medium", earliestStart: "11:00", electricityRequired: false }],
      outages,
      prefs
    );
    expect(result[0].startTime).toBe("11:00");
  });

  it("ignores outages when backup power is available", () => {
    const result = scheduleTasks(
      [{ title: "Work", duration: 60, deadline: "16:00", priority: "medium", earliestStart: "11:00", electricityRequired: true }],
      outages,
      { ...prefs, hasBackup: true }
    );
    expect(result[0].startTime).toBe("11:00");
  });

  it("avoids several outage windows", () => {
    const two: OutageRecord[] = [
      ...outages,
      { feeder: "HINGORABAD", start: "17:00", end: "18:00", date: "2026-12-25", source: "t", timestamp: "t" },
    ];
    const result = scheduleTasks(
      [{ title: "Late", duration: 30, deadline: "22:00", priority: "high", earliestStart: "10:00", electricityRequired: true }],
      two,
      prefs
    );
    expect(result[0].startTime).toBe("18:00");
  });

  it("marks invalid times as impossible instead of throwing", () => {
    const result = scheduleTasks(
      [{ title: "Bad", duration: 30, deadline: "soon", priority: "high", earliestStart: "08:00", electricityRequired: true }],
      outages,
      prefs
    );
    expect(result[0].status).toBe("impossible");
  });
});

describe("scheduler explanations and suggestions", () => {
  const prefs: UserPreferences = { feeder: "H", availableStart: "08:00", availableEnd: "22:00", hasBackup: false };
  const outages: OutageRecord[] = [
    { feeder: "H", start: "10:00", end: "17:00", date: "2026-12-25", source: "t", timestamp: "t" },
  ];
  const task = (over: Partial<Task>): Task => ({
    title: "T", duration: 60, deadline: "22:00", priority: "high", earliestStart: "10:00", electricityRequired: true, ...over,
  });

  it("explains why a task was moved past an outage", () => {
    const [r] = scheduleTasks([task({})], outages, prefs);
    expect(r.startTime).toBe("17:00");
    expect(r.note).toContain("10:00–17:00");
  });

  it("adds no note when nothing moved the task", () => {
    const [r] = scheduleTasks([task({ earliestStart: "08:00", deadline: "10:00" })], outages, prefs);
    expect(r.note).toBeUndefined();
  });

  it("suggests backup power and a later deadline for an impossible task", () => {
    const [r] = scheduleTasks([task({ earliestStart: "11:00", deadline: "16:00" })], outages, prefs);
    expect(r.status).toBe("impossible");
    expect(r.suggestions?.some((s) => s.includes("backup"))).toBe(true);
    expect(r.suggestions?.some((s) => s.includes("18:00"))).toBe(true);
  });

  it("suggests shortening when a shorter task would fit", () => {
    const [r] = scheduleTasks([task({ duration: 60, earliestStart: "08:00", deadline: "08:45" })], outages, prefs);
    expect(r.status).toBe("impossible");
    expect(r.suggestions).toContain("Shorten it to 45 min to fit.");
  });
});

describe("limited backup runtime", () => {
  const base: UserPreferences = { feeder: "H", availableStart: "08:00", availableEnd: "22:00", hasBackup: true, backupMinutes: 90 };
  const outs: OutageRecord[] = [{ feeder: "H", start: "10:00", end: "17:00", date: "2026-12-25", source: "t", timestamp: "t" }];
  const t = (over: Partial<Task>): Task => ({
    title: "T", duration: 60, deadline: "12:00", priority: "high", earliestStart: "10:00", electricityRequired: true, ...over,
  });

  it("lets a task run inside the outage while the backup lasts", () => {
    const [r] = scheduleTasks([t({})], outs, base);
    expect(r.startTime).toBe("10:00");
    expect(r.onBackup).toBe(true);
    expect(r.note).toContain("60 min");
  });

  it("uses up the budget across tasks", () => {
    const res = scheduleTasks([t({ id: "a" }), t({ id: "b", title: "B", deadline: "13:00" })], outs, base);
    expect(res[0].status).toBe("scheduled");
    expect(res[1].status).toBe("impossible"); // only 30 min of backup left
  });

  it("treats a missing backupMinutes as unlimited", () => {
    const res = scheduleTasks([t({ id: "a" }), t({ id: "b", title: "B", deadline: "13:00" })], outs, { ...base, backupMinutes: undefined });
    expect(res.every((r) => r.status === "scheduled")).toBe(true);
  });

  it("says how much backup would be needed", () => {
    const [r] = scheduleTasks([t({ duration: 120, deadline: "12:00" })], outs, { ...base, backupMinutes: 30 });
    expect(r.status).toBe("impossible");
    expect(r.fixes?.find((f) => f.kind === "backup")?.minutes).toBe(120);
  });
});
