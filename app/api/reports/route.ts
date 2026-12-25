import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { OUTAGE_FIXTURES } from "@/data/fixtures";
import { appendReport, readReports } from "@/lib/report-store";
import { buildForecast, MIN_DAYS } from "@/lib/agents/forecast-agent";

const FEEDERS = new Set(OUTAGE_FIXTURES.map((o) => o.feeder));
const BodySchema = z.object({ feeder: z.string(), type: z.enum(["off", "on"]) });

const MIN_GAP_MS = 60_000;
const lastBySource = new Map<string, number>();

export async function GET(req: NextRequest) {
  const feeder = req.nextUrl.searchParams.get("feeder") ?? "";
  if (!FEEDERS.has(feeder)) return NextResponse.json({ error: "Unknown feeder." }, { status: 400 });
  const { reports, storage } = await readReports(feeder);
  const forecast = buildForecast(reports, Date.now());
  return NextResponse.json({ ...forecast, reports: reports.length, enough: forecast.days >= MIN_DAYS, storage });
}

export async function POST(req: NextRequest) {
  const body = BodySchema.safeParse(await req.json().catch(() => null));
  if (!body.success || !FEEDERS.has(body.data.feeder)) {
    return NextResponse.json({ error: "Invalid report." }, { status: 400 });
  }

  // Best-effort limit: one report per minute per client and feeder.
  const source = `${req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown"}|${body.data.feeder}`;
  const now = Date.now();
  if (now - (lastBySource.get(source) ?? 0) < MIN_GAP_MS) {
    return NextResponse.json({ error: "Please wait a minute before reporting again." }, { status: 429 });
  }
  lastBySource.set(source, now);

  // Ignore a repeat of the latest state, so double taps do not distort the history.
  const { reports: existing } = await readReports(body.data.feeder);
  if (existing.at(-1)?.type === body.data.type) {
    return NextResponse.json({ ok: true, duplicate: true });
  }

  const storage = await appendReport({ feeder: body.data.feeder, type: body.data.type, ts: now });
  return NextResponse.json({ ok: true, storage });
}
