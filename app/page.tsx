"use client";

import { useState, useEffect, useTransition } from "react";
import { parseTasksWithGemini } from "@/lib/agents/plan-agent";
import { scheduleTasks } from "@/lib/scheduler";
import { monitorOutages, verifyOutages } from "@/lib/agents/data-agent";
import { Task, ScheduledTask, UserPreferences } from "@/lib/types";
import { OutageRecord } from "@/data/fixtures";
import { 
  Zap, 
  Calendar, 
  AlertTriangle, 
  CheckCircle2, 
  Clock, 
  Download, 
  Settings,
  ChevronRight,
  Info
} from "lucide-react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// Client-side wrapper for Gemini call (simulating server action)
async function planTasksAction(prompt: string) {
  // In a real app, this would be a server action 'use server'
  // For this environment, we'll assume the API key is handled server-side
  const response = await fetch("/api/plan", {
    method: "POST",
    body: JSON.stringify({ prompt }),
  });
  if (!response.ok) throw new Error("Planning failed");
  return response.json();
}

export default function Dashboard() {
  const [isPending, startTransition] = useTransition();
  const [prompt, setPrompt] = useState("");
  const [outages, setOutages] = useState<OutageRecord[]>([]);
  const [scheduledTasks, setScheduledTasks] = useState<ScheduledTask[]>([]);
  const [isSimulation, setIsSimulation] = useState(false);
  const [prefs, setPrefs] = useState<UserPreferences>({
    feeder: "HINGORABAD",
    availableStart: "08:00",
    availableEnd: "22:00",
    hasBackup: false,
  });
  const [status, setStatus] = useState<string>("Ready");

  // Load initial data
  useEffect(() => {
    async function init() {
      const allOutages = await monitorOutages();
      const verified = verifyOutages(allOutages);
      setOutages(verified);
    }
    init();
  }, []);

  // Re-schedule when dependencies change
  useEffect(() => {
    const activeOutages = isSimulation 
      ? outages.map(o => o.feeder === prefs.feeder ? { ...o, start: "08:00" } : o)
      : outages;
    
    const filteredOutages = activeOutages.filter(o => o.feeder === prefs.feeder);
    
    if (scheduledTasks.length > 0) {
      const tasks = scheduledTasks.map(({ startTime, endTime, status, conflictReason, ...rest }) => rest);
      const newSchedule = scheduleTasks(tasks, filteredOutages, prefs);
      setScheduledTasks(newSchedule);
    }
  }, [isSimulation, prefs, outages]);

  const handlePlan = () => {
    startTransition(async () => {
      setStatus("Parsing goals with Gemini...");
      try {
        // We'll use a local function that calls our agent
        // In a real build, we'd need a route handler for /api/plan
        const result = await planTasksAction(prompt);
        setStatus("Calculating constraints...");
        
        const filteredOutages = outages.filter(o => o.feeder === prefs.feeder);
        const schedule = scheduleTasks(result.tasks, filteredOutages, prefs);
        
        setScheduledTasks(schedule);
        setStatus("Schedule generated.");
      } catch (e) {
        setStatus("Error planning tasks. Check API key.");
        console.error(e);
      }
    });
  };

  const handleDownloadICS = () => {
    // Basic ICS generation logic
    const events = scheduledTasks
      .filter(t => t.status === "scheduled")
      .map(t => {
        return `BEGIN:VEVENT
SUMMARY:${t.title}
DTSTART:20261225T${t.startTime.replace(":", "")}00
DTEND:20261225T${t.endTime.replace(":", "")}00
END:VEVENT`;
      }).join("\n");

    const icsContent = `BEGIN:VCALENDAR
VERSION:2.0
${events}
END:VCALENDAR`;

    const blob = new Blob([icsContent], { type: "text/calendar" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "bijlipilot-schedule.ics";
    link.click();
  };

  return (
    <main className="max-w-4xl mx-auto p-4 md:p-8 space-y-8">
      {/* Header */}
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-6">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-2 text-yellow-400">
            <Zap className="fill-current" /> BijliPilot
          </h1>
          <p className="text-slate-400 text-sm mt-1">
            Feeder: <span className="text-slate-200 font-mono">{prefs.feeder}</span> • 
            Status: <span className="text-green-400">Live (Fixture)</span>
          </p>
        </div>
        <div className="flex items-center gap-3 bg-slate-900 p-2 rounded-lg border border-slate-800">
          <div className="flex flex-col items-end px-2">
            <span className="text-[10px] uppercase text-slate-500 font-bold tracking-wider">Source Freshness</span>
            <span className="text-xs text-slate-300">Dec 24, 20:56</span>
          </div>
          <div className={cn(
            "px-3 py-1 rounded text-xs font-bold uppercase tracking-tight",
            isSimulation ? "bg-red-500/20 text-red-400 border border-red-500/30" : "bg-blue-500/20 text-blue-400 border border-blue-500/30"
          )}>
            {isSimulation ? "Simulation" : "Published"}
          </div>
        </div>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        {/* Left Column: Setup & Input */}
        <div className="md:col-span-1 space-y-6">
          <section className="bg-slate-900 rounded-xl border border-slate-800 p-5 space-y-4">
            <h2 className="text-sm font-bold uppercase text-slate-500 flex items-center gap-2">
              <Settings size={16} /> Household Setup
            </h2>
            <div className="space-y-3">
              <div>
                <label className="text-xs text-slate-400 block mb-1">Select Feeder</label>
                <select 
                  className="w-full bg-slate-950 border border-slate-800 rounded-md p-2 text-sm focus:ring-1 focus:ring-yellow-500 outline-none"
                  value={prefs.feeder}
                  onChange={(e) => setPrefs({...prefs, feeder: e.target.value})}
                >
                  <option>HINGORABAD</option>
                  <option>AMEERWOOD RMU</option>
                  <option>GULSHAN E ASKARI</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-xs text-slate-400 block mb-1">Start Time</label>
                  <input type="time" className="w-full bg-slate-950 border border-slate-800 rounded-md p-2 text-sm" value={prefs.availableStart} onChange={(e) => setPrefs({...prefs, availableStart: e.target.value})} />
                </div>
                <div>
                  <label className="text-xs text-slate-400 block mb-1">End Time</label>
                  <input type="time" className="w-full bg-slate-950 border border-slate-800 rounded-md p-2 text-sm" value={prefs.availableEnd} onChange={(e) => setPrefs({...prefs, availableEnd: e.target.value})} />
                </div>
              </div>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" className="sr-only peer" checked={prefs.hasBackup} onChange={() => setPrefs({...prefs, hasBackup: !prefs.hasBackup})} />
                <div className="w-9 h-5 bg-slate-800 rounded-full peer peer-checked:bg-yellow-500 relative transition-colors">
                  <div className="absolute top-1 left-1 w-3 h-3 bg-white rounded-full transition-transform peer-checked:translate-x-4"></div>
                </div>
                <span className="text-xs text-slate-300">Backup Power Available</span>
              </label>
            </div>
          </section>

          <section className="bg-slate-900 rounded-xl border border-slate-800 p-5 space-y-4">
            <h2 className="text-sm font-bold uppercase text-slate-500 flex items-center gap-2">
              <Calendar size={16} /> Daily Goals
            </h2>
            <textarea 
              className="w-full bg-slate-950 border border-slate-800 rounded-md p-3 text-sm focus:ring-1 focus:ring-yellow-500 outline-none min-h-[120px] resize-none"
              placeholder="Example: upload assignment 30 min before 2pm, charge laptop for an hour..."
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
            />
            <button 
              onClick={handlePlan}
              disabled={isPending || !prompt}
              className="w-full bg-yellow-500 hover:bg-yellow-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-bold py-3 rounded-lg transition-all flex items-center justify-center gap-2"
            >
              {isPending ? "Analyzing..." : "Generate Plan"} <ChevronRight size={18} />
            </button>
            <div className="flex flex-wrap gap-2">
              <button 
                onClick={() => setPrompt("upload assignment 30 min before 14:00, charge laptop 60 min")}
                className="text-[10px] bg-slate-800 hover:bg-slate-700 px-2 py-1 rounded text-slate-400 transition-colors"
              >
                Demo Case
              </button>
            </div>
          </section>

          <div className="flex items-center justify-between p-3 bg-red-950/20 border border-red-500/20 rounded-lg">
            <span className="text-xs text-red-400 font-medium">Simulate Expanded Outage</span>
            <button 
              onClick={() => setIsSimulation(!isSimulation)}
              className={cn(
                "px-3 py-1 rounded text-[10px] font-bold uppercase tracking-wider transition-colors",
                isSimulation ? "bg-red-500 text-white" : "bg-slate-800 text-slate-400"
              )}
            >
              {isSimulation ? "ON" : "OFF"}
            </button>
          </div>
        </div>

        {/* Right Column: Timeline & Results */}
        <div className="md:col-span-2 space-y-6">
          {/* Agent execution status */}
          <div className="bg-slate-900/50 border border-slate-800 rounded-lg px-4 py-2 flex items-center gap-4">
            <div className="w-2 h-2 rounded-full bg-blue-500 animate-pulse"></div>
            <span className="text-xs text-slate-400 font-mono italic">{status}</span>
          </div>

          <section className="bg-slate-900 rounded-xl border border-slate-800 overflow-hidden">
            <div className="p-5 border-b border-slate-800 flex items-center justify-between">
              <h2 className="text-sm font-bold uppercase text-slate-500">Timeline: Dec 25, 2026</h2>
              {scheduledTasks.some(t => t.status === "scheduled") && (
                <button 
                  onClick={handleDownloadICS}
                  className="text-xs flex items-center gap-2 text-yellow-500 hover:text-yellow-400 font-bold"
                >
                  <Download size={14} /> Export .ics
                </button>
              )}
            </div>

            <div className="p-5 space-y-6">
              {/* Outage Blocks */}
              <div className="space-y-3">
                <h3 className="text-[10px] uppercase text-slate-500 font-bold flex items-center gap-2">
                   Scheduled Outages
                </h3>
                <div className="space-y-2">
                  {outages.filter(o => o.feeder === prefs.feeder).map((o, i) => (
                    <div key={i} className="flex items-center gap-4 bg-red-500/5 border border-red-500/10 p-3 rounded-lg">
                      <div className="text-red-500"><Clock size={16} /></div>
                      <div className="flex-1">
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-bold text-red-400">
                            {isSimulation ? "08:00" : o.start} – {o.end}
                          </span>
                          <span className="text-[10px] text-red-500/60 uppercase">Maintenance</span>
                        </div>
                        <p className="text-[10px] text-slate-500 mt-0.5">Reported via Times of Karachi</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Planned Tasks */}
              <div className="space-y-3">
                <h3 className="text-[10px] uppercase text-slate-500 font-bold flex items-center gap-2">
                   Plan Execution
                </h3>
                {scheduledTasks.length === 0 ? (
                  <div className="text-center py-12 border-2 border-dashed border-slate-800 rounded-xl">
                    <Calendar className="mx-auto text-slate-700 mb-2" size={32} />
                    <p className="text-sm text-slate-600 italic">No tasks planned yet.</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {scheduledTasks.map((task, i) => (
                      <div key={i} className={cn(
                        "p-4 rounded-xl border transition-all",
                        task.status === "scheduled" ? "bg-slate-950 border-slate-800" : "bg-orange-500/5 border-orange-500/20"
                      )}>
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex-1">
                            <div className="flex items-center gap-2">
                              {task.status === "scheduled" ? (
                                <CheckCircle2 size={16} className="text-green-500" />
                              ) : (
                                <AlertTriangle size={16} className="text-orange-500" />
                              )}
                              <h4 className={cn(
                                "text-sm font-bold",
                                task.status === "impossible" && "text-orange-400"
                              )}>{task.title}</h4>
                            </div>
                            <div className="flex items-center gap-3 mt-2 text-[10px] font-mono text-slate-500">
                              <span className="flex items-center gap-1"><Clock size={10} /> {task.duration}m</span>
                              {task.status === "scheduled" && (
                                <span className="bg-green-500/10 text-green-500 px-1.5 py-0.5 rounded border border-green-500/20">
                                  {task.startTime} – {task.endTime}
                                </span>
                              )}
                              <span className="uppercase">Deadline: {task.deadline}</span>
                            </div>
                            {task.conflictReason && (
                              <p className="mt-2 text-xs text-orange-500/80 italic leading-snug">
                                {task.conflictReason}
                              </p>
                            )}
                          </div>
                          <div className={cn(
                            "text-[10px] font-bold uppercase px-2 py-0.5 rounded",
                            task.priority === "high" ? "bg-red-500/20 text-red-400" : "bg-slate-800 text-slate-400"
                          )}>
                            {task.priority}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="bg-slate-950 p-4 border-t border-slate-800">
              <div className="flex items-center gap-2 text-[10px] text-slate-600">
                <Info size={12} />
                <span>Deterministic scheduling engine verified against Dec 25 records. Outages are reported maintenance, not guaranteed availability.</span>
              </div>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
