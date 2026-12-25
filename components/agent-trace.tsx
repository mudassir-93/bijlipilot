export interface TraceStep {
  name: string;
  detail: string;
}

/** Plain list of what each stage of the pipeline did on the last run. */
export function AgentTrace({ steps }: { steps: TraceStep[] }) {
  return (
    <ol className="space-y-2 text-sm">
      {steps.map((s, i) => (
        <li key={s.name} className="flex gap-3">
          <span className="w-4 shrink-0 text-muted-foreground tabular-nums">{i + 1}</span>
          <div>
            <span className="font-medium">{s.name}</span>
            <span className="text-muted-foreground"> · {s.detail}</span>
          </div>
        </li>
      ))}
    </ol>
  );
}
