import { PlanResponse, Task } from "../types";
import { toHHmm } from "../time";

const DEFAULT_DURATION = 30;
const DEFAULT_DEADLINE = "22:00";

const NO_POWER = /\b(read|padh|parh|walk|namaz|pray|sleep|so\s?ja|meeting in person|cook|khana)\b/i;
const DURATION_ONLY = /^(?:\d+(?:\.\d+)?|ek|do|teen)\s*(?:min(?:ute)?s?|m|ghant\w*|hours?|hrs?|h)$/i;
const HIGH = /\b(urgent|important|zaroori|zaruri|jaldi|asap|must)\b/i;
const LOW = /\b(optional|agar time|if time|whenever|baad mein)\b/i;

/** Hour 1-7 without am/pm is assumed to be afternoon, since the planning day starts at 08:00. */
function to24h(hour: number, minute: number, meridiem?: string): { minutes: number; guessed: boolean } | null {
  if (minute > 59 || hour > 24) return null;
  let h = hour;
  let guessed = false;
  const m = meridiem?.toLowerCase();
  if (m === "pm" && h < 12) h += 12;
  else if (m === "am" && h === 12) h = 0;
  else if (!m && h >= 1 && h <= 7) guessed = true;
  if (guessed) h += 12;
  if (h > 23) return null;
  return { minutes: h * 60 + minute, guessed };
}

function parseDuration(text: string): { value: number; guessed: boolean } {
  if (/\b(aadha|half an?|adha)\s*(ghanta|ghante|hour|hr)\b/i.test(text)) return { value: 30, guessed: false };
  const hours = /(\d+(?:\.\d+)?|ek|an?|do|teen)\s*(?:ghanta|ghante|ghantay|hours?|hrs?|h)\b/i.exec(text);
  if (hours) {
    const words: Record<string, number> = { ek: 1, a: 1, an: 1, do: 2, teen: 3 };
    const n = words[hours[1].toLowerCase()] ?? Number(hours[1]);
    return { value: Math.max(1, Math.round(n * 60)), guessed: false };
  }
  const mins = /(\d+)\s*(?:min(?:ute)?s?|m)\b/i.exec(text);
  return mins ? { value: Math.max(1, Number(mins[1])), guessed: false } : { value: DEFAULT_DURATION, guessed: true };
}

function parseDeadline(text: string): { value: string; assumption?: string } {
  const patterns = [
    /(?:before|by|until|till)\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/i,
    /(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\s*(?:baje\s*)?(?:se\s+pehle|tak)\b/i,
  ];
  for (const re of patterns) {
    const m = re.exec(text);
    if (!m) continue;
    const t = to24h(Number(m[1]), Number(m[2] ?? 0), m[3]);
    if (t !== null) {
      return {
        value: toHHmm(t.minutes),
        assumption: t.guessed ? `"${m[1]}" read as ${toHHmm(t.minutes)} (afternoon). Edit if you meant morning.` : undefined,
      };
    }
  }
  return { value: DEFAULT_DEADLINE, assumption: `No deadline given, assumed ${DEFAULT_DEADLINE}.` };
}

function cleanTitle(segment: string): string {
  const title = segment
    .replace(/\b(please|mujhe|mujhay|hai|karna|karni|karo)\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  return (title || segment.trim()).slice(0, 120);
}

/**
 * Rule-based parser for simple English / Roman Urdu task lists.
 * Used when no Gemini key is configured or Gemini fails.
 */
export function parseTasksBasic(prompt: string): PlanResponse {
  const segments = prompt
    .split(/[.;\n,]+|\s+(?:and|aur|phir|then)\s+/i)
    .map((s) => s.trim())
    .filter((s) => /[a-z]/i.test(s))
    .reduce<string[]>((acc, s) => {
      // A fragment that is only a duration ("30 min") belongs to the previous task.
      if (acc.length > 0 && DURATION_ONLY.test(s)) acc[acc.length - 1] += ` ${s}`;
      else acc.push(s);
      return acc;
    }, []);

  const tasks: Task[] = segments.map((s) => {
    const duration = parseDuration(s);
    const deadline = parseDeadline(s);
    const assumptions = [
      duration.guessed ? `No duration given, assumed ${DEFAULT_DURATION} min.` : null,
      deadline.assumption ?? null,
    ].filter((a): a is string => a !== null);
    return {
      title: cleanTitle(s),
      duration: Math.min(duration.value, 720),
      deadline: deadline.value,
      priority: HIGH.test(s) ? "high" : LOW.test(s) ? "low" : "medium",
      earliestStart: "08:00",
      electricityRequired: !NO_POWER.test(s),
      assumptions,
    };
  });

  return {
    tasks,
    explanation: "Parsed with the built-in rules parser.",
    source: "basic",
  };
}
