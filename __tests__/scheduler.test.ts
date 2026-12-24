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
});
