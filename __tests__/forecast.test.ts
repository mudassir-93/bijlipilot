import { buildForecast, predictedWindows, sampleReports, slotRisk, toIntervals, Report } from "../lib/agents/forecast-agent";

const HOUR = 3600_000;
const NOW = Date.UTC(2026, 11, 25, 6, 0); // 11:00 Karachi
const karachi = (day: number, h: number, m = 0) => Date.UTC(2026, 11, day, h - 5, m);

describe("forecast agent", () => {
  it("pairs off and on reports into intervals", () => {
    const reports: Report[] = [
      { feeder: "F", type: "off", ts: karachi(20, 14) },
      { feeder: "F", type: "on", ts: karachi(20, 15, 30) },
    ];
    expect(toIntervals(reports, NOW)).toEqual([{ start: karachi(20, 14), end: karachi(20, 15, 30) }]);
  });

  it("caps an outage with no 'on' report at 6 hours", () => {
    const start = karachi(20, 10);
    const [i] = toIntervals([{ feeder: "F", type: "off", ts: start }], start + 20 * HOUR);
    expect(i.end - i.start).toBe(6 * HOUR);
  });

  it("computes the share of days with an outage per hour", () => {
    const reports: Report[] = [];
    for (let d = 20; d <= 23; d++) {
      reports.push({ feeder: "F", type: "off", ts: karachi(d, 14) }, { feeder: "F", type: "on", ts: karachi(d, 15) });
    }
    // a fifth day with a report but no 14:00 outage
    reports.push({ feeder: "F", type: "off", ts: karachi(24, 9) }, { feeder: "F", type: "on", ts: karachi(24, 9, 30) });
    const f = buildForecast(reports, NOW);
    expect(f.days).toBe(5);
    expect(f.hours[14]).toBeCloseTo(4 / 5);
    expect(f.hours[3]).toBe(0);
  });

  it("gives no predicted windows with too little data", () => {
    const f = buildForecast([{ feeder: "F", type: "off", ts: karachi(20, 14) }, { feeder: "F", type: "on", ts: karachi(20, 15) }], NOW);
    expect(predictedWindows(f, "F")).toEqual([]);
  });

  it("turns the sample history into a window around 14:00 to 16:00", () => {
    const f = buildForecast(sampleReports("F", NOW), NOW);
    expect(f.days).toBeGreaterThanOrEqual(7);
    const w = predictedWindows(f, "F");
    expect(w.some((x) => x.start === "14:00" && x.kind === "predicted")).toBe(true);
  });

  it("reports the highest risk over a slot", () => {
    const f = buildForecast(sampleReports("F", NOW), NOW);
    expect(slotRisk(f, "14:00", "15:00")).toBeGreaterThan(0.5);
    expect(slotRisk(f, "09:00", "10:00")).toBeCloseTo(1 / 7); // the single short outage on day 4
    expect(slotRisk(f, "05:00", "06:00")).toBe(0);
  });
});
