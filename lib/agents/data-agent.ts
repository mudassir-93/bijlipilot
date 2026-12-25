import { OUTAGE_FIXTURES, OutageRecord, PLAN_DATE } from "@/data/fixtures";
import { toMinutes } from "@/lib/time";

/**
 * Monitor: returns outage records.
 * This MVP reads pre-checked fixtures. A real source would be fetched here.
 */
export async function monitorOutages(): Promise<OutageRecord[]> {
  return OUTAGE_FIXTURES;
}

/**
 * Verify: keeps only records for the plan date with a valid, non-empty interval.
 */
export function verifyOutages(records: OutageRecord[], date: string = PLAN_DATE): OutageRecord[] {
  return records.filter((r) => {
    const start = toMinutes(r.start);
    const end = toMinutes(r.end);
    return r.date === date && !Number.isNaN(start) && !Number.isNaN(end) && end > start;
  });
}
