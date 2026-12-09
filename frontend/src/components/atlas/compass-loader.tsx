import { useEffect, useState } from "react";
import { CompassLogo } from "@/components/atlas/compass-logo";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

/** The compass rose hunting for north: the app's spinner. Decorative; pair it with text. */
export function CompassSpin({ className }: { className?: string }) {
  return (
    <span aria-hidden className={cn("compass-seek inline-block h-4 w-4", className)}>
      <CompassLogo className="h-full w-full" title="" />
    </span>
  );
}

/** Steps a long job walks through, shown one after another while it runs. */
export const WAIT_STEPS = {
  gaps: ["Reading your skills…", "Surveying the role…", "Comparing against the market…", "Ranking the gaps…"],
  jobs: ["Searching live postings…", "Reading job descriptions…", "Scoring each match…", "Sorting the best fits…"],
  research: [
    "Ordering your skill gaps…",
    "Searching the web for courses…",
    "Checking every link still works…",
    "Charting the route…",
    "Reviewing the plan…",
  ],
  github: ["Reading your repositories…", "Looking through the code…", "Matching code to skills…", "Writing your logbook…"],
} as const;

/** Cycles through `steps` while mounted, stopping on the last one rather than looping back. */
function useStep(steps: readonly string[], everyMs = 6000) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (steps.length < 2) return;
    const t = setInterval(() => setI((n) => Math.min(n + 1, steps.length - 1)), everyMs);
    return () => clearInterval(t);
  }, [steps, everyMs]);
  return steps[i];
}

/** Centered compass with a caption: whole-page loads, or a long job when given `steps`. */
export function CompassLoader({
  label = "Unfolding the map…",
  steps,
  className,
}: {
  label?: string;
  steps?: readonly string[];
  className?: string;
}) {
  const step = useStep(steps ?? [label]);
  return (
    <div role="status" aria-live="polite" className={cn("flex flex-col items-center justify-center gap-4 py-20 text-center", className)}>
      <CompassSpin className="h-14 w-14 text-foreground/70" />
      <p className="font-display text-base italic text-muted-foreground">{steps ? step : label}</p>
    </div>
  );
}

/** A paper card showing a long job's progress, for pages that keep their content visible meanwhile. */
export function WaitCard({ steps, note }: { steps: readonly string[]; note?: string }) {
  return (
    <div className="paper p-6">
      <CompassLoader steps={steps} className="py-6" />
      {note && <p className="-mt-2 text-center text-xs text-muted-foreground">{note}</p>}
    </div>
  );
}

/** Faint outlines of a page's heading and cards while its data loads, so nothing jumps when it arrives. */
export function PagePlaceholder({ cards = 3 }: { cards?: number }) {
  return (
    <div role="status" aria-label="Loading" className="space-y-8">
      <div className="space-y-3">
        <Skeleton className="h-9 w-64 bg-foreground/10" />
        <Skeleton className="h-4 w-full max-w-md bg-foreground/10" />
      </div>
      {Array.from({ length: cards }, (_, i) => (
        <div key={i} className="paper space-y-3 p-6">
          <Skeleton className="h-5 w-1/3 bg-foreground/10" />
          <Skeleton className="h-3 w-full bg-foreground/[0.07]" />
          <Skeleton className="h-3 w-4/5 bg-foreground/[0.07]" />
        </div>
      ))}
    </div>
  );
}
