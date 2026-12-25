import { z } from "zod";

const Time = z.string().regex(/^([01]?\d|2[0-3]):[0-5]\d$/, "Use HH:mm");

export const TaskSchema = z.object({
  id: z.string().optional(),
  title: z.string().min(1).max(120),
  duration: z.number().int().min(1).max(720).describe("Duration in minutes"),
  deadline: Time.describe("Time in HH:mm format"),
  priority: z.enum(["low", "medium", "high"]).default("medium"),
  earliestStart: Time.describe("Time in HH:mm format").default("08:00"),
  electricityRequired: z.boolean().default(true),
  /** Things the parser guessed because the user did not say. */
  assumptions: z.array(z.string()).optional(),
  /** True for tasks the agent added itself. */
  auto: z.boolean().optional(),
});

export const PlanResponseSchema = z.object({
  tasks: z.array(TaskSchema),
  explanation: z.string().optional(),
  source: z.enum(["gemini", "basic"]).optional(),
});

export type Task = z.infer<typeof TaskSchema>;
export type PlanResponse = z.infer<typeof PlanResponseSchema>;

export interface Fix {
  kind: "backup" | "deadline" | "shorten";
  /** For kind "backup": minutes of backup runtime needed. */
  minutes?: number;
  label: string;
  deadline?: string;
  duration?: number;
}

export interface ScheduledTask extends Task {
  startTime: string; // HH:mm
  endTime: string;   // HH:mm
  status: "scheduled" | "conflict" | "impossible";
  conflictReason?: string;
  /** Why the task landed where it did, e.g. it was pushed past an outage. */
  note?: string;
  /** True when the slot overlaps an outage and runs on backup power. */
  onBackup?: boolean;
  /** What could change to make an impossible task fit. */
  suggestions?: string[];
  /** Same options as `suggestions`, in a form the UI can apply. */
  fixes?: Fix[];
}

export interface UserPreferences {
  feeder: string;
  availableStart: string; // HH:mm
  availableEnd: string;   // HH:mm
  hasBackup: boolean;
  /** Runtime of the backup per outage, in minutes. Omit for unlimited (generator). Only used when hasBackup is true. */
  backupMinutes?: number;
}
