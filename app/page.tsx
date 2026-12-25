"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { Download, MessageCircle, Trash2 } from "lucide-react";
import { backupBudget, scheduleTasks } from "@/lib/scheduler";
import { monitorOutages, verifyOutages } from "@/lib/agents/data-agent";
import { expandOutages } from "@/lib/simulation";
import { buildIcs } from "@/lib/ics";
import { buildBriefing } from "@/lib/briefing";
import { buildForecast, MIN_DAYS, predictedWindows, sampleReports, slotRisk, type Forecast } from "@/lib/agents/forecast-agent";
import { PlanResponseSchema, type Fix, type Task, type UserPreferences } from "@/lib/types";
import { OutageRecord, PLAN_DATE } from "@/data/fixtures";
import { DayBar } from "@/components/day-bar";
import { AgentTrace, type TraceStep } from "@/components/agent-trace";
import { powerWindows } from "@/lib/windows";
import { addPrepTasks } from "@/lib/agents/prep-agent";
import { planScore, stressTest } from "@/lib/agents/risk-agent";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";

const EXAMPLE = "assignment upload karna hai 2 baje se pehle, 30 min. laptop charge karna hai 1 ghanta";

export default function Page() {
  const [isPending, startTransition] = useTransition();
  const [allOutages, setAllOutages] = useState<OutageRecord[]>([]);
  const [prompt, setPrompt] = useState("");
  const [rawCount, setRawCount] = useState(0);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [source, setSource] = useState<"gemini" | "basic" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [simulate, setSimulate] = useState(false);
  const [autoPrep, setAutoPrep] = useState(true);
  const [forecast, setForecast] = useState<Forecast | null>(null);
  const [sampleForecast, setSampleForecast] = useState<Forecast | null>(null);
  const [usePredicted, setUsePredicted] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);
  const [reportMsg, setReportMsg] = useState<string | null>(null);
  const [prefs, setPrefs] = useState<UserPreferences>({
    feeder: "HINGORABAD",
    availableStart: "08:00",
    availableEnd: "22:00",
    hasBackup: false,
  });

  useEffect(() => {
    monitorOutages().then((r) => {
      setRawCount(r.length);
      setAllOutages(verifyOutages(r));
    });
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/reports?feeder=${encodeURIComponent(prefs.feeder)}`)
      .then((r) => r.json())
      .then((d) => {
        if (!cancelled && Array.isArray(d.hours)) setForecast({ hours: d.hours, days: d.days });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [prefs.feeder, refreshKey]);

  const feeders = useMemo(() => [...new Set(allOutages.map((o) => o.feeder))], [allOutages]);

  const feederOutages = useMemo(() => {
    const own = allOutages.filter((o) => o.feeder === prefs.feeder);
    return simulate ? expandOutages(own) : own;
  }, [allOutages, prefs.feeder, simulate]);

  const activeForecast = useMemo<Forecast | null>(
    () => (forecast && forecast.days >= MIN_DAYS ? forecast : sampleForecast),
    [forecast, sampleForecast]
  );
  const usingSample = !(forecast && forecast.days >= MIN_DAYS) && sampleForecast !== null;
  const predicted = useMemo(
    () => (usePredicted && activeForecast ? predictedWindows(activeForecast, prefs.feeder) : []),
    [usePredicted, activeForecast, prefs.feeder]
  );
  const scheduleOutages = useMemo(() => [...feederOutages, ...predicted], [feederOutages, predicted]);

  const planTasks = useMemo(
    () => (autoPrep ? addPrepTasks(tasks, scheduleOutages, prefs) : tasks),
    [autoPrep, tasks, scheduleOutages, prefs]
  );
  const schedule = useMemo(() => scheduleTasks(planTasks, scheduleOutages, prefs), [planTasks, scheduleOutages, prefs]);
  const risk = useMemo(
    () =>
      schedule.length > 0 && feederOutages.length > 0 && backupBudget(prefs) !== Infinity
        ? stressTest(planTasks, scheduleOutages, prefs, schedule)
        : null,
    [planTasks, scheduleOutages, prefs, schedule, feederOutages.length]
  );
  const score = planScore(schedule);
  const placed = schedule.filter((t) => t.status === "scheduled").sort((a, b) => a.startTime.localeCompare(b.startTime));
  const failed = schedule.filter((t) => t.status !== "scheduled");

  const windows = useMemo(
    () => (backupBudget(prefs) === Infinity ? [] : powerWindows(scheduleOutages, prefs.availableStart, prefs.availableEnd)),
    [scheduleOutages, prefs]
  );

  const trace: TraceStep[] = [
    { name: "Monitor", detail: `${rawCount} outage records loaded from the fixture source` },
    { name: "Verify", detail: `${allOutages.length} kept for ${PLAN_DATE}, ${rawCount - allOutages.length} dropped (wrong date or invalid time)` },
    {
      name: "Parse",
      detail: source === null ? "waiting for tasks" : `${tasks.length} task(s) read by ${source === "gemini" ? "Gemini" : "the built-in rules parser"}`,
    },
    {
      name: "Schedule",
      detail: schedule.length === 0 ? "waiting for tasks" : `${placed.length} placed, ${failed.length} not placed, using ${feederOutages.length} outage window(s)`,
    },
    {
      name: "Forecast",
      detail: !usePredicted
        ? "turned off"
        : activeForecast === null
          ? `not enough reports yet (need ${MIN_DAYS} days)`
          : `${predicted.length} likely window(s) from ${activeForecast.days} day(s) of ${usingSample ? "SAMPLE" : "community"} reports`,
    },
    {
      name: "Prep",
      detail: !autoPrep ? "turned off" : planTasks.some((t) => t.auto) ? "added a charge-devices task before the outage" : "no prep task needed",
    },
    {
      name: "Stress test",
      detail: risk === null ? "skipped (no outage or backup power)" : risk.survives ? "plan holds if the outage runs 1 hour late" : `${risk.items.length} task(s) at risk if the outage runs 1 hour late`,
    },
    { name: "Act", detail: placed.length > 0 ? "calendar file with outage reminders is ready" : "nothing to export yet" },
  ];

  function handlePlan() {
    setError(null);
    startTransition(async () => {
      try {
        const res = await fetch("/api/plan", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ prompt }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? "Request failed.");
        const parsed = PlanResponseSchema.parse(data);
        setTasks(parsed.tasks.map((t, i) => ({ ...t, id: `t${i}` })));
        setSource(parsed.source ?? null);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Something went wrong.");
      }
    });
  }

  function updateTask(id: string | undefined, patch: Partial<Task>) {
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch, assumptions: [] } : t)));
  }

  function applyFix(id: string | undefined, fix: Fix) {
    if (fix.kind === "backup") setPrefs((p) => ({ ...p, hasBackup: true, backupMinutes: (p.hasBackup ? (p.backupMinutes ?? 0) : 0) + (fix.minutes ?? 0) }));
    else updateTask(id, fix.kind === "deadline" ? { deadline: fix.deadline } : { duration: fix.duration });
  }

  async function sendReport(type: "off" | "on") {
    setReportMsg(null);
    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ feeder: prefs.feeder, type }),
      });
      const data = await res.json();
      setReportMsg(res.ok ? "Thanks, saved." : (data.error ?? "Could not save."));
      if (res.ok) setRefreshKey((k) => k + 1);
    } catch {
      setReportMsg("Could not save.");
    }
  }

  function toggleSample(on: boolean) {
    setSampleForecast(on ? buildForecast(sampleReports(prefs.feeder, Date.now()), Date.now()) : null);
  }

  function shareWhatsApp() {
    const text = buildBriefing({ date: PLAN_DATE, feeder: prefs.feeder, outages: feederOutages, likely: predicted, schedule });
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
  }

  function handleDownload() {
    const ics = buildIcs(schedule, feederOutages, PLAN_DATE);
    if (!ics) return;
    const url = URL.createObjectURL(new Blob([ics], { type: "text/calendar" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `bijlipilot-${PLAN_DATE}.ics`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <main className="mx-auto max-w-5xl space-y-6 p-4 md:p-8">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">BijliPilot</h1>
        <p className="text-sm text-muted-foreground">
          Plan tasks around announced K-Electric outages for {PLAN_DATE}. Outage data is from a news report and may change.
        </p>
      </header>

      <div className="grid gap-6 md:grid-cols-[340px_1fr]">
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Your day</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="feeder">Feeder</Label>
                <Select value={prefs.feeder} onValueChange={(v) => v && setPrefs({ ...prefs, feeder: v })}>
                  <SelectTrigger id="feeder" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {feeders.map((f) => (
                      <SelectItem key={f} value={f}>
                        {f}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="from">Free from</Label>
                  <Input id="from" type="time" value={prefs.availableStart} onChange={(e) => setPrefs({ ...prefs, availableStart: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="to">Free until</Label>
                  <Input id="to" type="time" value={prefs.availableEnd} onChange={(e) => setPrefs({ ...prefs, availableEnd: e.target.value })} />
                </div>
              </div>
              <div className="flex items-center justify-between">
                <Label htmlFor="backup">I have UPS / generator</Label>
                <Switch id="backup" checked={prefs.hasBackup} onCheckedChange={(c) => setPrefs({ ...prefs, hasBackup: c })} />
              </div>
              {prefs.hasBackup && (
                <div className="space-y-1.5">
                  <Label htmlFor="bm">Backup runs for (minutes)</Label>
                  <Input
                    id="bm"
                    type="number"
                    min={0}
                    placeholder="Leave empty for no limit"
                    value={prefs.backupMinutes ?? ""}
                    onChange={(e) => setPrefs({ ...prefs, backupMinutes: e.target.value === "" ? undefined : Math.max(0, Number(e.target.value)) })}
                  />
                  <p className="text-xs text-muted-foreground">Per outage. A UPS usually lasts 60 to 120 minutes. A generator has no limit.</p>
                </div>
              )}
              <div className="flex items-center justify-between">
                <Label htmlFor="pred">Plan around likely outages (from reports)</Label>
                <Switch id="pred" checked={usePredicted} onCheckedChange={setUsePredicted} />
              </div>
              <div className="flex items-center justify-between">
                <Label htmlFor="prep">Let the agent add a charge-devices task</Label>
                <Switch id="prep" checked={autoPrep} onCheckedChange={setAutoPrep} />
              </div>
              <div className="flex items-center justify-between">
                <Label htmlFor="sim">What if the outage starts 2 hours earlier?</Label>
                <Switch id="sim" checked={simulate} onCheckedChange={setSimulate} />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Report power</CardTitle>
              <CardDescription>
                Tap when it changes at your feeder. Reports build the forecast. {forecast && forecast.days > 0 ? `${forecast.days} day(s) of reports so far.` : "No reports yet."}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex gap-2">
                <Button variant="outline" className="flex-1" onClick={() => sendReport("off")}>
                  Light gayi
                </Button>
                <Button variant="outline" className="flex-1" onClick={() => sendReport("on")}>
                  Light aayi
                </Button>
              </div>
              {reportMsg && <p className="text-xs text-muted-foreground">{reportMsg}</p>}
              {!(forecast && forecast.days >= MIN_DAYS) && (
                <div className="flex items-center justify-between gap-3">
                  <Label htmlFor="sample" className="text-xs">
                    Use sample history to try the forecast (made-up data)
                  </Label>
                  <Switch id="sample" checked={sampleForecast !== null} onCheckedChange={toggleSample} />
                </div>
              )}
              {usingSample && <p className="text-xs text-muted-foreground">Showing made-up sample history, not real reports.</p>}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Tasks</CardTitle>
              <CardDescription>English or Roman Urdu.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <Textarea
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                maxLength={1000}
                rows={5}
                placeholder={EXAMPLE}
                aria-label="Tasks for the day"
              />
              <div className="flex gap-2">
                <Button onClick={handlePlan} disabled={isPending || !prompt.trim()} className="flex-1">
                  {isPending ? "Planning…" : "Make plan"}
                </Button>
                <Button variant="outline" onClick={() => setPrompt(EXAMPLE)}>
                  Example
                </Button>
              </div>
              {source === "basic" && tasks.length > 0 && (
                <p className="text-xs text-muted-foreground">
                  Read with the simple built-in parser. Check durations and deadlines.
                </p>
              )}
              {error && (
                <Alert variant="destructive">
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}
            </CardContent>
          </Card>

          {tasks.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Check what I understood</CardTitle>
                <CardDescription>Change anything that is wrong. The plan updates at once.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {tasks.map((t) => (
                  <div key={t.id} className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-medium">{t.title}</p>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Remove ${t.title}`}
                        onClick={() => setTasks((prev) => prev.filter((x) => x.id !== t.id))}
                      >
                        <Trash2 />
                      </Button>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <Label className="text-xs" htmlFor={`d-${t.id}`}>Minutes</Label>
                        <Input
                          id={`d-${t.id}`}
                          type="number"
                          min={1}
                          max={720}
                          value={t.duration}
                          onChange={(e) => updateTask(t.id, { duration: Math.max(1, Math.min(720, Number(e.target.value) || 1)) })}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs" htmlFor={`l-${t.id}`}>Finish by</Label>
                        <Input
                          id={`l-${t.id}`}
                          type="time"
                          value={t.deadline}
                          onChange={(e) => e.target.value && updateTask(t.id, { deadline: e.target.value })}
                        />
                      </div>
                    </div>
                    {t.assumptions?.map((a) => (
                      <p key={a} className="text-xs text-muted-foreground">
                        Assumed: {a}
                      </p>
                    ))}
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </div>

        <Card>
          <CardHeader className="flex-row items-start justify-between gap-4">
            <div>
              <CardTitle>Plan for {PLAN_DATE}</CardTitle>
              <CardDescription>
                {feederOutages.length === 0
                  ? "No outage listed for this feeder."
                  : `Outage ${feederOutages.map((o) => `${o.start}–${o.end}`).join(", ")}${simulate ? " (simulated)" : ""}`}
              </CardDescription>
              {!prefs.hasBackup && (
                <CardDescription>
                  {windows.length === 0
                    ? "No power during your free hours."
                    : `Power available ${windows.map((w) => `${w.start}–${w.end}`).join(", ")}`}
                  {predicted.length > 0 && ` (includes likely outage ${predicted.map((p) => `${p.start}–${p.end}`).join(", ")})`}
                </CardDescription>
              )}
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={shareWhatsApp} disabled={placed.length === 0}>
                <MessageCircle /> WhatsApp
              </Button>
              <Button variant="outline" size="sm" onClick={handleDownload} disabled={placed.length === 0}>
                <Download /> .ics
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-6">
            <DayBar outages={scheduleOutages} tasks={schedule} />

            {schedule.length > 0 && (
              <div className="rounded-md border p-3 text-sm">
                <p>
                  <span className="font-medium">{score}% of your task priority fits.</span>{" "}
                  <span className="text-muted-foreground">High counts 3, medium 2, low 1.</span>
                </p>
                {risk && (
                  <div className="mt-2">
                    <p className="font-medium">If the outage ends 1 hour late</p>
                    {risk.survives ? (
                      <p className="text-muted-foreground">Nothing changes. This plan has slack.</p>
                    ) : (
                      <ul className="mt-1 space-y-0.5 text-muted-foreground">
                        {risk.items.map((r) => (
                          <li key={r.title}>
                            {r.title}: {r.was} → {r.now ?? "no longer fits"}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>
            )}

            {schedule.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">Add tasks on the left to see a plan.</p>
            ) : (
              <>
                {failed.length > 0 && (
                  <Alert variant="destructive">
                    <AlertTitle>{failed.length === 1 ? "1 task does not fit" : `${failed.length} tasks do not fit`}</AlertTitle>
                    <AlertDescription>
                      {failed.map((t) => (
                        <div key={t.id ?? t.title} className="mt-1">
                          <p>
                            {t.title} (by {t.deadline}): {t.conflictReason}
                          </p>
                          <div className="mt-1 flex flex-wrap gap-2">
                            {t.fixes?.map((f) => (
                              <Button key={f.label} variant="outline" size="xs" onClick={() => applyFix(t.id, f)}>
                                {f.kind === "backup" ? "I have backup power" : f.kind === "deadline" ? `Deadline ${f.deadline}` : `${f.duration} min`}
                              </Button>
                            ))}
                          </div>
                        </div>
                      ))}
                    </AlertDescription>
                  </Alert>
                )}
                <ul className="divide-y rounded-md border">
                  {placed.map((t, i) => (
                    <li key={t.id ?? i} className="flex items-center justify-between gap-3 p-3">
                      <div>
                        <p className="text-sm font-medium">{t.title}</p>
                        <p className="text-xs text-muted-foreground">
                          {t.duration} min, due {t.deadline}
                          {t.electricityRequired ? "" : ", no power needed"}
                        </p>
                        {t.note && <p className="text-xs text-muted-foreground">{t.note}</p>}
                        {t.electricityRequired && activeForecast && !t.onBackup && slotRisk(activeForecast, t.startTime, t.endTime) >= 0.3 && (
                          <p className="text-xs text-muted-foreground">
                            About {Math.round(slotRisk(activeForecast, t.startTime, t.endTime) * 100)}% of past days had an outage at this time{usingSample ? " (sample data)" : ""}.
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        {t.auto && <Badge variant="outline">added by agent</Badge>}
                        <Badge variant={t.priority === "high" ? "default" : "secondary"}>{t.priority}</Badge>
                        <span className="text-sm tabular-nums">
                          {t.startTime}–{t.endTime}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>What the agent did</CardTitle>
        </CardHeader>
        <CardContent>
          <AgentTrace steps={trace} />
        </CardContent>
      </Card>
    </main>
  );
}
