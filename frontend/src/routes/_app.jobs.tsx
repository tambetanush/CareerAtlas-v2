import { createFileRoute, Link } from "@tanstack/react-router";
import { CompassSpin, PagePlaceholder, WAIT_STEPS, WaitCard } from "@/components/atlas/compass-loader";
import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Search, MapPin, X, Check, BarChart3, ArrowUpRight } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";

import { NoProfileView } from "@/components/no-profile-view";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useJobMatches, useProfile, useTargetRoles } from "@/hooks/queries";
import type { JobResult } from "@/lib/api";
import { cn } from "@/lib/utils";
import { pageStagger, fadeUp, listStagger, fadeUpSm, entrance } from "@/lib/motion";
import { toast } from "sonner";
import { ChestIcon, FlagIcon, InkArrowIcon, ScrollIcon } from "@/components/atlas/map-icons";
import { cacheJobSearchResponse, researchJobs } from "@/lib/api";
import { playSound } from "@/lib/sound";

export const Route = createFileRoute("/_app/jobs")({
  head: () => ({
    meta: [
      { title: "Jobs - CareerAtlas" },
      { name: "description", content: "Real job matches ranked by fit, with the skills you have and the ones you're missing." },
    ],
  }),
  component: Jobs,
});

const seniorities = ["Intern", "Entry", "Junior", "Mid", "Senior"];

function Jobs() {
  const isBrowser = typeof window !== "undefined";
  const queryClient = useQueryClient();
  const [query, setQuery] = useState("");
  const [remoteOnly, setRemoteOnly] = useState(false);
  const [activeSeniority, setActiveSeniority] = useState<string>("All");
  const [openJob, setOpenJob] = useState<JobResult | null>(null);
  const [view, setView] = useState<"deck" | "list">("deck");

  const { data: profile } = useProfile();
  const { data: roles = [] } = useTargetRoles();
  const { data: jobs = [], isLoading } = useJobMatches();
  const runJobResearch = useMutation({
    mutationFn: async () => {
      const selectedRoleId =
        profile?.target_role_id ||
        (isBrowser ? window.localStorage.getItem("careeratlas:selected_role_id") : null);
      if (!selectedRoleId) throw new Error("No target role selected. Complete onboarding first.");
      return researchJobs(selectedRoleId);
    },
    onSuccess: async (data) => {
      cacheJobSearchResponse(data);
      await queryClient.invalidateQueries({ queryKey: ["job-matches"] });
      toast.success("Job matches refreshed", { description: "Fetched the latest jobs from the backend agent." });
    },
    onError: (err: any) => {
      toast.error("Failed to fetch jobs", { description: err?.message || "Job research failed." });
    },
  });

  const targetRole: string | null =
    roles.find((r: any) => r.id === profile?.target_role_id)?.title ||
    profile?.target_role_title ||
    null;

  if (isLoading) {
    return (
      <PagePlaceholder />
    );
  }

  if (!profile) return <NoProfileView feature="your job matches" />;

  const filtered = jobs
    .filter((j) =>
      [j.title, j.company, j.location].some((f) => f && f.toLowerCase().includes(query.toLowerCase())),
    )
    .filter((j) => (remoteOnly ? Boolean(j.remote) : true))
    .filter((j) => (activeSeniority === "All" ? true : j.seniority === activeSeniority))
    .sort((a, b) => b.score.final - a.score.final);

  const topJob = filtered[0];

  return (
    <motion.div className="space-y-8" variants={pageStagger} {...entrance}>
      <motion.div
        variants={fadeUp}
        className="hover-lift flex flex-col gap-4 paper p-6 sm:flex-row sm:items-end sm:justify-between"
      >
        <div className="space-y-2">
          <p className="text-xs uppercase tracking-widest text-muted-foreground">Job search</p>
          <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">Ranked job matches</h1>
          <p className="max-w-2xl text-sm text-muted-foreground">
            Results are scored across semantic fit, skill overlap, experience, and education
            {targetRole ? (
              <>
                {" "}for <span className="font-medium text-foreground">{targetRole}</span>.
              </>
            ) : (
              <>
                . <Link to="/profile" className="font-medium text-primary underline-offset-4 hover:underline">Pick a target role</Link> to start.
              </>
            )}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <StatPill label="Matches" value={String(jobs.length)} />
          <StatPill label="Top score" value={topJob ? `${Math.round(topJob.score.final)}%` : "N/A"} />
        </div>
      </motion.div>

      <motion.div variants={fadeUp} className="paper p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex rounded-full border border-border p-0.5 text-xs font-medium" role="group" aria-label="Layout">
            {(["deck", "list"] as const).map((v) => (
              <button
                key={v}
                onClick={() => setView(v)}
                aria-pressed={view === v}
                className={cn(
                  "rounded-full px-3 py-1 capitalize transition-colors",
                  view === v ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted",
                )}
              >
                {v}
              </button>
            ))}
          </div>
          <Button
            onClick={() => runJobResearch.mutate()}
            disabled={runJobResearch.isPending}
            className="rounded-full bg-coral text-coral-foreground hover:bg-coral/90"
          >
            {runJobResearch.isPending ? (
              <>
                <CompassSpin className="mr-2" />
                Finding jobs...
              </>
            ) : (
              "Refresh from Job Agent"
            )}
          </Button>
        </div>

        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search company, role, location..."
            className="h-11 rounded-full pl-10"
          />
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            onClick={() => setActiveSeniority("All")}
            className={cn(
              "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
              activeSeniority === "All"
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border text-muted-foreground hover:bg-muted",
            )}
          >
            All
          </button>
          {seniorities.map((s) => (
            <button
              key={s}
              onClick={() => setActiveSeniority(s)}
              className={cn(
                "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                activeSeniority === s
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border text-muted-foreground hover:bg-muted",
              )}
            >
              {s}
            </button>
          ))}
          <span className="mx-1 h-5 w-px bg-border" />
          <label className="flex items-center gap-2 rounded-full border border-border px-3 py-1 text-xs font-medium text-muted-foreground">
            <input
              type="checkbox"
              checked={remoteOnly}
              onChange={(e) => setRemoteOnly(e.target.checked)}
              className="h-3.5 w-3.5 accent-coral"
            />
            Remote only
          </label>
        </div>
      </motion.div>

      {runJobResearch.isPending && <WaitCard steps={WAIT_STEPS.jobs} note="Usually under a minute." />}

      {view === "deck" && filtered.length > 0 && (
        <motion.div variants={fadeUp}>
          <MatchDeck jobs={filtered} onOpen={setOpenJob} />
        </motion.div>
      )}

      <motion.div className="grid gap-4" variants={listStagger}>
        {view === "list" && filtered.map((job) => (
          <JobCard key={job.job_id} job={job} onOpen={() => setOpenJob(job)} />
        ))}
        {filtered.length === 0 && !runJobResearch.isPending && (
          <div className="paper p-10 text-center text-sm text-muted-foreground">
            {jobs.length > 0 ? (
              "No jobs match your filters."
            ) : (
              <>
                No live postings found yet. Press "Refresh from Job Agent" to search
                {targetRole && (
                  <>
                    , or{" "}
                    <a
                      href={`https://www.linkedin.com/jobs/search/?keywords=${encodeURIComponent(targetRole)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="font-medium text-primary underline-offset-4 hover:underline"
                    >
                      browse {targetRole} roles on LinkedIn
                    </a>
                  </>
                )}
                .
              </>
            )}
          </div>
        )}
      </motion.div>

      {openJob && <JobDrawer job={openJob} onClose={() => setOpenJob(null)} />}
    </motion.div>
  );
}

function pct(value: number) {
  return Math.max(0, Math.min(100, Math.round(value)));
}

function StatPill({ label, value }: { label: string; value: string }) {
  return (
    <div className="paper px-4 py-3">
      <p className="text-[11px] uppercase tracking-widest text-muted-foreground">{label}</p>
      <p className="font-display text-xl font-semibold">{value}</p>
    </div>
  );
}

function ScoreBar({ label, value }: { label: string; value: number }) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs">
        <span className="text-muted-foreground">{label}</span>
        <span className="font-medium">{pct(value)}%</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-muted">
        <motion.div
          className="h-full rounded-full bg-coral"
          initial={{ width: 0 }}
          animate={{ width: `${pct(value)}%` }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1], delay: 0.1 }}
        />
      </div>
    </div>
  );
}

function JobCard({ job, onOpen }: { job: JobResult; onOpen: () => void }) {
  const strengths = job.explanation.strengths.slice(0, 4);
  const gaps = job.explanation.gaps.slice(0, 4);

  return (
    <motion.article
      variants={fadeUpSm}
      className="hover-lift paper p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-display text-lg font-semibold">{job.title}</h3>
          <p className="text-sm text-muted-foreground">
            {job.company} - <MapPin className="inline h-3 w-3" /> {job.location || "Location not listed"}
            {job.remote && (
              <span className="ml-2 rounded-full bg-success/15 px-1.5 py-0.5 text-[10px] font-medium text-success">
                Remote
              </span>
            )}
          </p>
        </div>
        <div className="text-right">
          <div className="rounded-full bg-coral/15 px-3 py-1 text-sm font-bold text-coral">
            {pct(job.score.final)}% match
          </div>
          {job.salary && <p className="mt-1 text-xs text-muted-foreground">{job.salary}</p>}
        </div>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-success">Strengths</p>
          <div className="flex flex-wrap gap-1.5">
            {strengths.length > 0 ? (
              strengths.map((s) => (
                <span key={s} className="inline-flex items-center gap-1 rounded-full bg-success/10 px-2.5 py-0.5 text-xs text-success">
                  <Check className="h-3 w-3" /> {s}
                </span>
              ))
            ) : (
              <span className="text-xs text-muted-foreground">No skills from your profile are named in this posting.</span>
            )}
          </div>
        </div>
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-coral">Gaps</p>
          <div className="flex flex-wrap gap-1.5">
            {gaps.length > 0 ? (
              gaps.map((s) => (
                <span key={s} className="rounded-full bg-coral/10 px-2.5 py-0.5 text-xs text-coral">
                  {s}
                </span>
              ))
            ) : (
              <span className="text-xs text-muted-foreground">No major gaps highlighted.</span>
            )}
          </div>
        </div>
      </div>

      <div className="mt-5 grid gap-3 paper p-4">
        <ScoreBar label="Semantic fit" value={job.score.semantic} />
        <ScoreBar label="Skill overlap" value={job.score.skill_overlap} />
        <ScoreBar label="Experience" value={job.score.experience} />
        <ScoreBar label="Education" value={job.score.education} />
      </div>

      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="text-xs text-muted-foreground">
          <span className="font-medium text-foreground">Why this ranks here:</span>{" "}
          {job.explanation.reasoning || "The model returned no written reasoning."}
        </div>
        <Button onClick={onOpen} variant="outline" size="sm" className="rounded-full">
          View details
        </Button>
      </div>
    </motion.article>
  );
}

/**
 * The matches as a deck: one card at a time. The front shows the role and the match;
 * turn it over for the skills you have and the ones you're missing. Browse with the
 * arrows, the keyboard (← → to move, F to turn over) or by swiping the card sideways.
 */
function MatchDeck({ jobs, onOpen }: { jobs: JobResult[]; onOpen: (job: JobResult) => void }) {
  const [index, setIndex] = useState(0);
  const [dir, setDir] = useState(1);
  const [flipped, setFlipped] = useState(false);
  const reduce = useReducedMotion();
  const n = jobs.length;
  const i = Math.min(index, n - 1); // the filters can shrink the deck under us
  const job = jobs[i];

  const go = (d: 1 | -1) => {
    setDir(d);
    setFlipped(false);
    playSound("card");
    setIndex((((i + d) % n) + n) % n);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest("input, textarea, select, [contenteditable=true], [role=dialog]")) return;
      if (e.key === "ArrowRight") go(1);
      else if (e.key === "ArrowLeft") go(-1);
      else if (e.key === "f" || e.key === "F") { playSound("card"); setFlipped((f) => !f); }
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const face = "paper absolute inset-0 flex flex-col p-6 [backface-visibility:hidden] sm:p-7";

  return (
    <section aria-label="Job matches deck" aria-roledescription="carousel" className="mx-auto max-w-xl">
      <div className="relative h-[30rem] sm:h-[28rem]" style={{ perspective: 1400 }}>
        {/* Blank cards underneath, so it reads as a deck. */}
        {n > 1 && (
          <div aria-hidden className="paper absolute inset-0 translate-x-2 translate-y-3 rotate-[2.5deg] [--tear:url(#atlas-tear-3)]" />
        )}
        {n > 2 && (
          <div aria-hidden className="paper absolute inset-0 -translate-x-2 translate-y-1.5 -rotate-[1.8deg] [--tear:url(#atlas-tear-5)]" />
        )}

        <AnimatePresence initial={false} custom={dir} mode="popLayout">
          <motion.div
            key={job.job_id}
            custom={dir}
            className="absolute inset-0 cursor-grab active:cursor-grabbing"
            variants={{
              enter: (d: number) => ({ opacity: 0, x: d * 60, rotate: d * 4 }),
              center: { opacity: 1, x: 0, rotate: 0 },
              exit: (d: number) => ({ opacity: 0, x: d * -140, rotate: d * -8 }),
            }}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ duration: reduce ? 0 : 0.35, ease: [0.22, 1, 0.36, 1] }}
            drag={n > 1 ? "x" : false}
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.6}
            onDragEnd={(_, info) => {
              if (info.offset.x < -80) go(1);
              else if (info.offset.x > 80) go(-1);
            }}
          >
            <motion.div
              className="relative h-full"
              style={{ transformStyle: "preserve-3d", "--tear": `url(#atlas-tear-${i % 6})` } as React.CSSProperties}
              animate={{ rotateY: flipped ? 180 : 0 }}
              transition={{ duration: reduce ? 0 : 0.6, ease: [0.4, 0, 0.2, 1] }}
            >
              {/* Front: the role and how well you match it. */}
              <article className={cn(face, flipped && "pointer-events-none")} aria-hidden={flipped}>
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <p className="font-spine text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                      {[job.seniority, job.remote && "Remote"].filter(Boolean).join(" · ") || "Open role"}
                    </p>
                    <h2 className="mt-1.5 line-clamp-2 font-display text-2xl font-semibold leading-snug">{job.title}</h2>
                    <p className="mt-0.5 truncate font-medium text-foreground/85">{job.company || "Company not listed"}</p>
                  </div>
                  {/* The match, pressed into the paper like a wax seal. */}
                  <div
                    role="img"
                    aria-label={`${pct(job.score.final)} percent match`}
                    className="grid h-20 w-20 shrink-0 place-items-center rounded-full bg-coral text-coral-foreground shadow-[inset_0_-3px_6px_rgba(0,0,0,0.3),0_2px_4px_rgba(0,0,0,0.25)] ring-4 ring-coral/25"
                  >
                    <span className="text-center font-display leading-none">
                      <span className="block text-2xl font-bold">{pct(job.score.final)}%</span>
                      <span className="text-[10px] uppercase tracking-widest">match</span>
                    </span>
                  </div>
                </div>

                <ul className="mt-4 space-y-1.5 text-sm text-muted-foreground">
                  <li className="flex min-w-0 items-center gap-2">
                    <FlagIcon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{job.location || "Location not listed"}</span>
                  </li>
                  <li className="flex min-w-0 items-center gap-2">
                    <ChestIcon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{job.salary || "Salary not listed"}</span>
                  </li>
                </ul>

                <div className="mt-5 grid gap-2.5">
                  <ScoreBar label="Semantic fit" value={job.score.semantic} />
                  <ScoreBar label="Skill overlap" value={job.score.skill_overlap} />
                  <ScoreBar label="Experience" value={job.score.experience} />
                  <ScoreBar label="Education" value={job.score.education} />
                </div>

                <div className="mt-auto flex items-center justify-between gap-2 pt-4">
                  <Button onClick={() => { playSound("card"); setFlipped(true); }} variant="outline" size="sm" className="rounded-full" tabIndex={flipped ? -1 : 0}>
                    <ScrollIcon className="mr-1.5 h-4 w-4" /> Turn over for skills
                  </Button>
                  <a
                    href={job.apply_url || job.external_url || "#"}
                    target="_blank"
                    rel="noopener noreferrer"
                    tabIndex={flipped ? -1 : 0}
                    className="font-display text-sm italic text-coral underline-offset-4 hover:underline"
                  >
                    Apply <ArrowUpRight className="inline h-3.5 w-3.5" />
                  </a>
                </div>
              </article>

              {/* Back: what you already carry and what's missing. */}
              <article className={cn(face, "[transform:rotateY(180deg)]", !flipped && "pointer-events-none")} aria-hidden={!flipped}>
                <h3 className="font-display text-lg font-semibold">{job.title}</h3>
                <div className="mt-3 min-h-0 flex-1 space-y-4 overflow-y-auto pr-1">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-success">You have</p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {job.explanation.strengths.length > 0 ? (
                        job.explanation.strengths.map((s) => (
                          <span key={s} className="inline-flex items-center gap-1 rounded-full bg-success/10 px-2.5 py-0.5 text-xs text-success">
                            <Check className="h-3 w-3" /> {s}
                          </span>
                        ))
                      ) : (
                        <span className="text-xs text-muted-foreground">No skills from your profile are named in this posting.</span>
                      )}
                    </div>
                  </div>
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-coral">You're missing</p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {job.explanation.gaps.length > 0 ? (
                        job.explanation.gaps.map((s) => (
                          <span key={s} className="rounded-full bg-coral/10 px-2.5 py-0.5 text-xs text-coral">
                            {s}
                          </span>
                        ))
                      ) : (
                        <span className="text-xs text-muted-foreground">No major gaps highlighted.</span>
                      )}
                    </div>
                  </div>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    <span className="font-medium text-foreground">Why it ranks here:</span>{" "}
                    {job.explanation.reasoning || "The model returned no written reasoning."}
                  </p>
                </div>
                <div className="flex items-center justify-between gap-2 pt-4">
                  <Button onClick={() => { playSound("card"); setFlipped(false); }} variant="outline" size="sm" className="rounded-full" tabIndex={flipped ? 0 : -1}>
                    <InkArrowIcon className="mr-1.5 h-4 w-4 -scale-x-100" /> Turn back
                  </Button>
                  <Button onClick={() => onOpen(job)} variant="ghost" size="sm" className="rounded-full" tabIndex={flipped ? 0 : -1}>
                    Full details
                  </Button>
                </div>
              </article>
            </motion.div>
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="mt-6 flex items-center justify-center gap-4">
        <button
          type="button"
          onClick={() => go(-1)}
          disabled={n < 2}
          aria-label="Previous job"
          className="press grid h-11 w-11 place-items-center rounded-full text-primary transition-colors hover:bg-primary/10 hover:text-coral disabled:opacity-40"
        >
          <InkArrowIcon className="h-7 w-7 -scale-x-100" />
        </button>
        <span className="min-w-20 text-center font-display italic text-muted-foreground" aria-live="polite">
          {i + 1} of {n}
        </span>
        <button
          type="button"
          onClick={() => go(1)}
          disabled={n < 2}
          aria-label="Next job"
          className="press grid h-11 w-11 place-items-center rounded-full text-primary transition-colors hover:bg-primary/10 hover:text-coral disabled:opacity-40"
        >
          <InkArrowIcon className="h-7 w-7" />
        </button>
      </div>
      <p className="mt-1 hidden text-center text-xs text-muted-foreground sm:block">← → to browse · F to turn over · or swipe the card</p>
    </section>
  );
}

function JobDrawer({ job, onClose }: { job: JobResult; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex" onClick={onClose}>
      <div className="absolute inset-0 bg-foreground/30 backdrop-blur-sm" />
      <aside
        onClick={(e) => e.stopPropagation()}
        className="paper relative ml-auto h-full w-full max-w-md"
      >
        {/* Scroll inside the sheet: .paper's ::before would scroll away on an overflow element. */}
        <div className="h-full overflow-y-auto p-6 sm:p-8">
        <button
          onClick={onClose}
          className="absolute right-4 top-4 grid h-9 w-9 place-items-center rounded-full border border-border bg-background hover:bg-muted"
          aria-label="Close"
        >
          <X className="h-4 w-4" />
        </button>

        <h2 className="pr-12 font-display text-2xl font-bold">{job.title}</h2>
        <p className="mt-1 text-muted-foreground">
          {job.company} - {job.location || "Location not listed"}
        </p>

        <div className="mt-5 flex flex-wrap gap-2">
          <span className="rounded-full bg-coral px-3 py-1 text-xs font-semibold text-coral-foreground">
            {pct(job.score.final)}% match
          </span>
          {job.seniority && <span className="rounded-full bg-muted px-3 py-1 text-xs font-medium">{job.seniority}</span>}
          {job.remote && <span className="rounded-full bg-success/15 px-3 py-1 text-xs font-medium text-success">Remote</span>}
        </div>

        <div className="mt-6 space-y-3 paper p-4">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            <BarChart3 className="h-4 w-4" /> Score breakdown
          </div>
          <ScoreBar label="Semantic fit" value={job.score.semantic} />
          <ScoreBar label="Skill overlap" value={job.score.skill_overlap} />
          <ScoreBar label="Experience" value={job.score.experience} />
          <ScoreBar label="Education" value={job.score.education} />
        </div>

        <div className="mt-6 space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-success">Strengths</p>
          <div className="flex flex-wrap gap-1.5">
            {job.explanation.strengths.length > 0 ? (
              job.explanation.strengths.map((s) => (
                <span key={s} className="rounded-full bg-success/10 px-2.5 py-1 text-xs text-success">
                  {s}
                </span>
              ))
            ) : (
              <span className="text-xs text-muted-foreground">No skills from your profile are named in this posting.</span>
            )}
          </div>
        </div>

        <div className="mt-5 space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-coral">Gaps</p>
          <div className="flex flex-wrap gap-1.5">
            {job.explanation.gaps.length > 0 ? (
              job.explanation.gaps.map((s) => (
                <span key={s} className="rounded-full bg-coral/10 px-2.5 py-1 text-xs text-coral">
                  {s}
                </span>
              ))
            ) : (
              <span className="text-xs text-muted-foreground">No gaps returned.</span>
            )}
          </div>
        </div>

        <div className="mt-6 paper p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Reasoning</p>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            {job.explanation.reasoning || "No reasoning text was generated for this role."}
          </p>
        </div>

        <p className="mt-6 text-sm leading-relaxed text-muted-foreground">{job.description}</p>

        <div className="mt-8 flex flex-col gap-2">
          <Button asChild className="rounded-full bg-coral text-coral-foreground hover:bg-coral/90">
            <a href={job.apply_url || job.external_url || "#"} target="_blank" rel="noopener noreferrer">
              Apply now <ArrowUpRight className="ml-2 h-4 w-4" />
            </a>
          </Button>
          <Button
            variant="outline"
            className="rounded-full"
            onClick={() => {
              toast.success("Saved", { description: `${job.title} added to your saved jobs.` });
              onClose();
            }}
          >
            Save for later
          </Button>
        </div>
        </div>
      </aside>
    </div>
  );
}
