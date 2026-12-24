import { z } from "zod";

export const TaskSchema = z.object({
  title: z.string(),
  duration: z.number().describe("Duration in minutes"),
  deadline: z.string().describe("Time in HH:mm format"),
  priority: z.enum(["low", "medium", "high"]).default("medium"),
  earliestStart: z.string().describe("Time in HH:mm format").default("08:00"),
  electricityRequired: z.boolean().default(true),
});

export const PlanResponseSchema = z.object({
  tasks: z.array(TaskSchema),
  explanation: z.string().optional(),
});

export type Task = z.infer<typeof TaskSchema>;
export type PlanResponse = z.infer<typeof PlanResponseSchema>;

export interface ScheduledTask extends Task {
  startTime: string; // HH:mm
  endTime: string;   // HH:mm
  status: "scheduled" | "conflict" | "impossible";
  conflictReason?: string;
}

export interface UserPreferences {
  feeder: string;
  availableStart: string; // HH:mm
  availableEnd: string;   // HH:mm
  hasBackup: boolean;
}
