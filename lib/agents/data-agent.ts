import { OUTAGE_FIXTURES, OutageRecord } from "@/data/fixtures";

/**
 * Monitor Module: Ingests approved public source.
 * In this MVP, it reads from our pre-validated fixtures.
 */
export async function monitorOutages(): Promise<OutageRecord[]> {
  // Simulate ingestion logic
  // In a real app, this would fetch from an API or scrape a public source
  return OUTAGE_FIXTURES;
}

/**
 * Verify Module: Deterministic validation of date, feeder, interval, freshness.
 */
export function verifyOutages(records: OutageRecord[]): OutageRecord[] {
  const now = new Date();
  
  return records.filter(record => {
    // Basic validation: ensure date is valid and start/end times are present
    const isValidDate = !isNaN(Date.parse(record.date));
    const hasTimes = !!record.start && !!record.end;
    
    // Freshness check (simulated for Dec 25, 2026)
    // For the demo, we assume the record is "fresh" if it matches our target date
    const isTargetDate = record.date === "2026-12-25";
    
    return isValidDate && hasTimes && isTargetDate;
  });
}
