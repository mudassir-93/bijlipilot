import { addMinutes, format, isAfter, isBefore, parse, startOfDay } from "date-fns";
import { Task, ScheduledTask, UserPreferences } from "./types";
import { OutageRecord } from "@/data/fixtures";

/**
 * Deterministic scheduling function to allocate non-overlapping time slots 
 * outside known outage intervals, within availability and before deadline.
 */
export function scheduleTasks(
  tasks: Task[],
  outages: OutageRecord[],
  prefs: UserPreferences
): ScheduledTask[] {
  const scheduled: ScheduledTask[] = [];
  const baseDate = parse("2026-12-25", "yyyy-MM-dd", new Date());
  
  // Sort tasks by priority (high first) and then deadline
  const sortedTasks = [...tasks].sort((a, b) => {
    const priorityOrder = { high: 0, medium: 1, low: 2 };
    if (priorityOrder[a.priority] !== priorityOrder[b.priority]) {
      return priorityOrder[a.priority] - priorityOrder[b.priority];
    }
    return a.deadline.localeCompare(b.deadline);
  });

  const availabilityStart = parse(prefs.availableStart, "HH:mm", baseDate);
  const availabilityEnd = parse(prefs.availableEnd, "HH:mm", baseDate);
  
  let currentPointer = availabilityStart;

  for (const task of sortedTasks) {
    let found = false;
    let taskPointer = parse(task.earliestStart, "HH:mm", baseDate);
    
    // Ensure we don't start before the general pointer or user availability
    if (isBefore(taskPointer, currentPointer)) {
      taskPointer = currentPointer;
    }

    const taskDeadline = parse(task.deadline, "HH:mm", baseDate);

    while (isBefore(addMinutes(taskPointer, task.duration), taskDeadline) && !isAfter(addMinutes(taskPointer, task.duration), availabilityEnd)) {
      const taskEnd = addMinutes(taskPointer, task.duration);
      
      // Check for power outage overlap if electricity is required and user has no backup
      const hasConflict = !prefs.hasBackup && task.electricityRequired && outages.some(outage => {
        const outageStart = parse(outage.start, "HH:mm", baseDate);
        const outageEnd = parse(outage.end, "HH:mm", baseDate);
        
        // Overlap check: (StartA < EndB) and (EndA > StartB)
        return isBefore(taskPointer, outageEnd) && isAfter(taskEnd, outageStart);
      });

      if (!hasConflict) {
        scheduled.push({
          ...task,
          startTime: format(taskPointer, "HH:mm"),
          endTime: format(taskEnd, "HH:mm"),
          status: "scheduled",
        });
        currentPointer = taskEnd;
        found = true;
        break;
      }

      // If conflict, move pointer to the end of the conflicting outage
      const conflictingOutage = outages.find(outage => {
        const outageStart = parse(outage.start, "HH:mm", baseDate);
        const outageEnd = parse(outage.end, "HH:mm", baseDate);
        return isBefore(taskPointer, outageEnd) && isAfter(taskEnd, outageStart);
      });

      if (conflictingOutage) {
        taskPointer = parse(conflictingOutage.end, "HH:mm", baseDate);
      } else {
        taskPointer = addMinutes(taskPointer, 15); // Increment if no specific outage found but conflict exists
      }
    }

    if (!found) {
      scheduled.push({
        ...task,
        startTime: "",
        endTime: "",
        status: "impossible",
        conflictReason: "No feasible slot found before deadline considering power outages.",
      });
    }
  }

  return scheduled;
}
