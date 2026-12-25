import { getStore } from "@netlify/blobs";
import type { Report } from "@/lib/agents/forecast-agent";

const MAX_PER_FEEDER = 1000;
const memory = new Map<string, Report[]>();

async function blobStore() {
  try {
    return getStore("outage-reports");
  } catch {
    return null; // not running on Netlify (for example `next dev`)
  }
}

/** Reads reports for one feeder. Falls back to in-memory storage when Netlify Blobs is unavailable. */
export async function readReports(feeder: string): Promise<Report[]> {
  const store = await blobStore();
  const key = `feeder-${feeder}`;
  if (store) {
    try {
      return ((await store.get(key, { type: "json" })) as Report[] | null) ?? [];
    } catch {
      // fall back to memory
    }
  }
  return memory.get(key) ?? [];
}

export async function appendReport(report: Report): Promise<void> {
  const key = `feeder-${report.feeder}`;
  const next = [...(await readReports(report.feeder)), report].slice(-MAX_PER_FEEDER);
  const store = await blobStore();
  if (store) {
    try {
      await store.setJSON(key, next);
      return;
    } catch {
      // fall back to memory
    }
  }
  memory.set(key, next);
}
