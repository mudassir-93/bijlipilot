import { OutageRecord } from "@/data/fixtures";
import { toHHmm, toMinutes } from "./time";

/** Moves the start of every outage earlier by `minutes` (not before 00:00). */
export function expandOutages(outages: OutageRecord[], minutes = 120): OutageRecord[] {
  return outages.map((o) => ({ ...o, start: toHHmm(Math.max(0, toMinutes(o.start) - minutes)) }));
}
