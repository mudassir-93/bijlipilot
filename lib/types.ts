import { z } from "zod";

const Time = z.string().regex(/^([01]?\d|2[0-3]):[0-5]\d$/, "Use HH:mm");

export const TaskSchema = z.object({
  title: z.string().min(1).max(120),
  duration: z.number().int().min(1).max(720).describe("Duration in minutes"),
  deadline: Time.describe("Time in HH:mm format"),
  priority: z.enum(["low", "medium", "high"]).default("medium"),
  earliestStart: Time.describe("Time in HH:mm format").default("08:00"),
  electricityRequired: z.boolean().default(true),
});

export const PlanResponseSchema = z.object({
  tasks: z.array(TaskSchema),
  explanation: z.string().optional(),
  source: z.enum(["gemini", "basic"]).optional(),
});

export type Task = z.infer<typeof TaskSchema>;
export type PlanResponse = z.infer<typeof PlanResponseSchema>;

export interface ScheduledTask extends Task {
  startTime: string; // HH:mm
  endTime: string;   // HH:mm
  status: "scheduled" | "conflict" | "impossible";
  conflictReason?: string;
  /** Why the task landed where it did, e.g. it was pushed past an outage. */
  note?: string;
  /** What could change to make an impossible task fit. */
  suggestions?: string[];
}

export interface UserPreferences {
  feeder: string;
  availableStart: string; // HH:mm
  availableEnd: string;   // HH:mm
  hasBackup: boolean;
}
