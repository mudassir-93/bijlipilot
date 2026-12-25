import { getStore } from "@netlify/blobs";
import type { Report } from "@/lib/agents/forecast-agent";

const MAX_PER_FEEDER = 1000;
const BLOB_TIMEOUT_MS = 4000;
/** Marker that keeps the store from being empty. Do not delete it. */
const INIT_KEY = "_init";
const memory = new Map<string, Report[]>();

/** Rejects if `p` does not settle within BLOB_TIMEOUT_MS, so a stuck store call cannot hang the request. */
function withTimeout<T>(p: Promise<T>, label: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Blobs ${label} timed out after ${BLOB_TIMEOUT_MS} ms`)), BLOB_TIMEOUT_MS);
    p.then(
      (v) => {
        clearTimeout(timer);
        resolve(v);
      },
      (e) => {
        clearTimeout(timer);
        reject(e);
      }
    );
  });
}

function blobStore() {
  try {
    return getStore({ name: "outage-reports", consistency: "strong" });
  } catch (e) {
    // Not running on Netlify (for example `next dev`), so there is no Blobs context.
    if (process.env.NETLIFY) console.error("Blobs unavailable:", e);
    return null;
  }
}

/** Where the last read or write went. Exposed so the API can tell the UI whether reports persist. */
export type Storage = "blobs" | "memory";

/** Reads reports for one feeder. Falls back to in-memory storage when Netlify Blobs is unavailable. */
export async function readReports(feeder: string): Promise<{ reports: Report[]; storage: Storage }> {
  const key = `feeder-${feeder}`;
  const store = blobStore();
  if (store) {
    try {
      const data = (await withTimeout(store.get(key, { type: "json" }), "get")) as Report[] | null;
      return { reports: data ?? [], storage: "blobs" };
    } catch (e) {
      console.error("Blobs read failed:", e);
      // Observed on Netlify: reads hang while the store has no keys at all, and work once
      // any key exists. Writing a marker key keeps the store non-empty so later reads work.
      await withTimeout(store.set(INIT_KEY, "1"), "init").catch((err) => console.error("Blobs init failed:", err));
    }
  }
  return { reports: memory.get(key) ?? [], storage: "memory" };
}

export async function appendReport(report: Report): Promise<Storage> {
  const key = `feeder-${report.feeder}`;
  const { reports } = await readReports(report.feeder);
  const next = [...reports, report].slice(-MAX_PER_FEEDER);
  const store = blobStore();
  if (store) {
    try {
      await withTimeout(store.setJSON(key, next), "set");
      return "blobs";
    } catch (e) {
      console.error("Blobs write failed:", e);
    }
  }
  memory.set(key, next);
  return "memory";
}
