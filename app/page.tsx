"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { Download } from "lucide-react";
import { scheduleTasks } from "@/lib/scheduler";
import { monitorOutages, verifyOutages } from "@/lib/agents/data-agent";
import { expandOutages } from "@/lib/simulation";
import { buildIcs } from "@/lib/ics";
import { PlanResponseSchema, type Task, type UserPreferences } from "@/lib/types";
import { OutageRecord, PLAN_DATE } from "@/data/fixtures";
import { DayBar } from "@/components/day-bar";
import { AgentTrace, type TraceStep } from "@/components/agent-trace";
import { powerWindows } from "@/lib/windows";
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

  const feeders = useMemo(() => [...new Set(allOutages.map((o) => o.feeder))], [allOutages]);

  const feederOutages = useMemo(() => {
    const own = allOutages.filter((o) => o.feeder === prefs.feeder);
    return simulate ? expandOutages(own) : own;
  }, [allOutages, prefs.feeder, simulate]);

  const schedule = useMemo(() => scheduleTasks(tasks, feederOutages, prefs), [tasks, feederOutages, prefs]);
  const placed = schedule.filter((t) => t.status === "scheduled").sort((a, b) => a.startTime.localeCompare(b.startTime));
  const failed = schedule.filter((t) => t.status !== "scheduled");

  const windows = useMemo(
    () => (prefs.hasBackup ? [] : powerWindows(feederOutages, prefs.availableStart, prefs.availableEnd)),
    [feederOutages, prefs.hasBackup, prefs.availableStart, prefs.availableEnd]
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
        setTasks(parsed.tasks);
        setSource(parsed.source ?? null);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Something went wrong.");
      }
    });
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
              <div className="flex items-center justify-between">
                <Label htmlFor="sim">What if the outage starts 2 hours earlier?</Label>
                <Switch id="sim" checked={simulate} onCheckedChange={setSimulate} />
              </div>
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
                </CardDescription>
              )}
            </div>
            <Button variant="outline" size="sm" onClick={handleDownload} disabled={placed.length === 0}>
              <Download /> .ics
            </Button>
          </CardHeader>
          <CardContent className="space-y-6">
            <DayBar outages={feederOutages} tasks={schedule} />

            {schedule.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">Add tasks on the left to see a plan.</p>
            ) : (
              <>
                {failed.length > 0 && (
                  <Alert variant="destructive">
                    <AlertTitle>{failed.length === 1 ? "1 task does not fit" : `${failed.length} tasks do not fit`}</AlertTitle>
                    <AlertDescription>
                      {failed.map((t) => (
                        <div key={t.title} className="mt-1">
                          <p>
                            {t.title} (by {t.deadline}): {t.conflictReason}
                          </p>
                          {t.suggestions?.map((s) => (
                            <p key={s} className="text-xs">
                              → {s}
                            </p>
                          ))}
                        </div>
                      ))}
                    </AlertDescription>
                  </Alert>
                )}
                <ul className="divide-y rounded-md border">
                  {placed.map((t, i) => (
                    <li key={i} className="flex items-center justify-between gap-3 p-3">
                      <div>
                        <p className="text-sm font-medium">{t.title}</p>
                        <p className="text-xs text-muted-foreground">
                          {t.duration} min, due {t.deadline}
                          {t.electricityRequired ? "" : ", no power needed"}
                        </p>
                        {t.note && <p className="text-xs text-muted-foreground">{t.note}</p>}
                      </div>
                      <div className="flex items-center gap-2">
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
