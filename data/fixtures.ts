export interface OutageRecord {
  feeder: string;
  start: string; // ISO string or HH:mm
  end: string;   // ISO string or HH:mm
  date: string;  // YYYY-MM-DD
  source: string;
  timestamp: string;
  /** "predicted" windows come from community reports, not from K-Electric. */
  kind?: "announced" | "predicted";
}

/** The single day this build has verified outage data for. */
export const PLAN_DATE = "2026-12-25";

export const OUTAGE_FIXTURES: OutageRecord[] = [
  {
    feeder: "HINGORABAD",
    start: "10:00",
    end: "17:00",
    date: "2026-12-25",
    source: "https://timesofkarachi.pk/101123-karachi-power-outage-24-feeders-to-shut-down-on-dec-25-2026/",
    timestamp: "2026-12-24T12:00:00Z",
  },
  {
    feeder: "AMEERWOOD RMU",
    start: "10:00",
    end: "17:00",
    date: "2026-12-25",
    source: "https://timesofkarachi.pk/101123-karachi-power-outage-24-feeders-to-shut-down-on-dec-25-2026/",
    timestamp: "2026-12-24T12:00:00Z",
  },
  {
    feeder: "GULSHAN E ASKARI",
    start: "10:00",
    end: "17:00",
    date: "2026-12-25",
    source: "https://timesofkarachi.pk/101123-karachi-power-outage-24-feeders-to-shut-down-on-dec-25-2026/",
    timestamp: "2026-12-24T12:00:00Z",
  },
  {
    feeder: "HINGORABAD",
    start: "08:00",
    end: "10:00",
    date: "2026-12-20", // STALE DATE
    source: "https://ke.com.pk/old-notice",
    timestamp: "2026-12-19T10:00:00Z",
  },
];
