import { parseTasksBasic } from "../lib/agents/fallback-parser";

describe("parseTasksBasic", () => {
  it("parses English duration and deadline", () => {
    const { tasks } = parseTasksBasic("upload assignment 30 min before 2pm");
    expect(tasks).toHaveLength(1);
    expect(tasks[0]).toMatchObject({ duration: 30, deadline: "14:00", electricityRequired: true });
  });

  it("parses Roman Urdu with multiple tasks", () => {
    const { tasks } = parseTasksBasic("assignment upload karna hai 2 baje se pehle, 30 min. laptop charge karna hai 1 ghanta");
    expect(tasks).toHaveLength(2);
    expect(tasks[0]).toMatchObject({ duration: 30, deadline: "14:00" });
    expect(tasks[1]).toMatchObject({ duration: 60, deadline: "22:00" });
  });

  it("treats 'aadha ghanta' as 30 minutes and flags urgent tasks", () => {
    const { tasks } = parseTasksBasic("urgent email bhejna aadha ghanta");
    expect(tasks[0]).toMatchObject({ duration: 30, priority: "high" });
  });

  it("marks reading as not needing electricity", () => {
    expect(parseTasksBasic("read notes 45 min").tasks[0].electricityRequired).toBe(false);
  });

  it("returns no tasks for empty input", () => {
    expect(parseTasksBasic("   ").tasks).toHaveLength(0);
  });
});
