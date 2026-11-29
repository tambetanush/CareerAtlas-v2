import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Loader2, RotateCcw } from "lucide-react";
import { CompassLogo } from "@/components/atlas/compass-logo";
import { BurntHoleIcon, FoldedMapIcon, QuillIcon, XMarkIcon } from "@/components/atlas/map-icons";
import { motion } from "motion/react";
import { Button } from "@/components/ui/button";
import { NoProfileView } from "@/components/no-profile-view";
import { useProfile, useRoadmap, useGapAnalysis, useJobMatches, useTargetRoles } from "@/hooks/queries";
import { pageStagger, fadeUp, listStagger, fadeUpSm, entrance } from "@/lib/motion";

export const Route = createFileRoute("/_app/dashboard")({
  head: () => ({
    meta: [
      { title: "Dashboard — CareerAtlas" },
      { name: "description", content: "Your personal career dashboard: skill gaps, roadmap progress, and job matches at a glance." },
    ],
  }),
  component: Dashboard,
});

function Dashboard() {
  const { data: profile, isLoading: loadingProfile } = useProfile();
  const { data: roadmap = [], isLoading: loadingRoadmap } = useRoadmap();
  const { data: gaps = [], isLoading: loadingGaps } = useGapAnalysis();
  const { data: jobs = [], isLoading: loadingJobs } = useJobMatches();
  const { data: roles = [], isLoading: loadingRoles } = useTargetRoles();

  if (loadingProfile || loadingRoadmap || loadingGaps || loadingJobs || loadingRoles) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <span className="ml-3 text-muted-foreground">Loading your personalized dashboard...</span>
      </div>
    );
  }

  if (!profile) return <NoProfileView feature="your personalized dashboard" />;
  const firstName = (profile.name || "Candidate").split(" ")[0];

  const completed = roadmap.filter((m: any) => m.status === "completed").length;
  const inProgress = roadmap.filter((m: any) => m.status === "in_progress").length;
  const total = roadmap.length;
  const roadmapPct = total === 0 ? 0 : Math.round(((completed + inProgress * 0.5) / total) * 100);

  const topGaps = [...gaps].sort((a: any, b: any) => b.relevance - a.relevance).slice(0, 3);
  const topJob = [...jobs].sort(
    (a: any, b: any) => (b.score?.final ?? 0) - (a.score?.final ?? 0),
  )[0];
  const activeMilestone = roadmap.find((m: any) => m.status === "in_progress") || roadmap[0];

  const targetRole: string | null =
    roles.find((r: any) => r.id === profile.target_role_id)?.title ||
    profile.target_role_title ||
    null;

  return (
    <motion.div className="space-y-8" variants={pageStagger} {...entrance}>
      {/* Welcome */}
      <motion.div
        variants={fadeUp}
        className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
      >
        <div>
          <p className="text-sm text-muted-foreground">Welcome back,</p>
          <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">
            {firstName}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {targetRole ? (
              <>
                You're aiming for <span className="font-medium text-foreground">{targetRole}</span>. Here's where you stand today.
              </>
            ) : (
              <>
                <Link to="/profile" className="font-medium text-primary underline-offset-4 hover:underline">
                  Pick a target role
                </Link>{" "}
                to get gaps, a roadmap, and job matches.
              </>
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 sm:self-start">
          {/* Plain link: onboarding reads `?restart` to skip its "already set up" redirect. */}
          <Button asChild variant="outline" className="rounded-full">
            <a href="/onboarding?restart" title="Upload a new resume or pick a different target role">
              <RotateCcw className="mr-1.5 h-4 w-4" /> Start over
            </a>
          </Button>
          <Button asChild className="rounded-full bg-coral text-coral-foreground hover:bg-coral/90 shadow-warm">
            <Link to="/roadmap">
              Continue roadmap <ArrowRight className="ml-1 h-4 w-4" />
            </Link>
          </Button>
        </div>
      </motion.div>

      {/* The explorer's desk: everything laid out on dark wood, a little askew. */}
      <motion.section
        variants={fadeUp}
        aria-label="Your desk"
        className="desk relative -mx-2 overflow-hidden rounded-xl px-4 pb-10 pt-8 sm:mx-0 sm:px-8 sm:pb-12"
      >
        {/* Desk clutter: a quill and a compass, purely decorative. */}
        <QuillIcon aria-hidden className="pointer-events-none absolute -bottom-3 right-6 hidden h-28 w-28 rotate-[28deg] text-gold/35 lg:block" />
        <CompassLogo className="pointer-events-none absolute -left-6 bottom-10 hidden h-24 w-24 -rotate-12 text-gold/25 lg:block" title="" />

        <motion.div variants={listStagger} className="relative grid gap-6 sm:grid-cols-3">
          <motion.div variants={fadeUpSm} className="-rotate-[1.2deg]">
            <CompletenessCard value={profile.completeness || 0} />
          </motion.div>
          <motion.div variants={fadeUpSm} className="rotate-[0.8deg]">
            <StatCard
              icon={FoldedMapIcon}
              label="Roadmap progress"
              value={`${roadmapPct}%`}
              sub={`${completed}/${total} milestones done`}
              accent="text-primary"
              pinned
            />
          </motion.div>
          <motion.div variants={fadeUpSm} className="-rotate-[0.5deg]">
            <JobLetter job={topJob} />
          </motion.div>
        </motion.div>

        <div className="relative mt-8 grid gap-6 lg:grid-cols-3">
          {/* Top gaps: a field-notes sheet, each gap marked by a scorch. */}
          <section className="hover-lift paper rotate-[0.4deg] p-6 lg:col-span-2">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 font-display text-lg font-semibold">
                <BurntHoleIcon className="h-5 w-5 text-coral" /> Your top 3 gaps
              </h2>
              <Link to="/gaps" className="font-display text-sm italic text-primary transition-colors hover:text-coral">
                See all →
              </Link>
            </div>
            <ol className="mt-4">
              {topGaps.map((g: any, i: number) => (
                <li key={g.skill} className="flex items-start justify-between gap-4 border-b border-dashed border-foreground/20 py-3 last:border-0">
                  <div className="flex min-w-0 gap-3">
                    <span className="font-display text-lg italic text-muted-foreground">{i + 1}.</span>
                    <div className="min-w-0">
                      <p className="font-display font-semibold">{g.skill}</p>
                      <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{g.why}</p>
                    </div>
                  </div>
                  <span className="shrink-0 font-display text-sm font-semibold text-coral">{g.relevance}%</span>
                </li>
              ))}
              {topGaps.length === 0 && <p className="text-sm text-muted-foreground">No critical skill gaps found!</p>}
            </ol>
          </section>

          {/* Do this next: a note pinned to the desk. */}
          <section className="hover-lift paper -rotate-[1.4deg] p-6 pt-8">
            <Pin />
            <h2 className="flex items-center gap-2 font-display text-lg font-semibold">
              <XMarkIcon className="h-5 w-5" /> Do this next
            </h2>

            {activeMilestone ? (
              <div className="mt-3">
                <p className="font-spine text-[10px] uppercase tracking-[0.2em] text-primary">{activeMilestone.phase} phase</p>
                <h3 className="mt-1 font-display text-base font-semibold">{activeMilestone.title}</h3>
                <p className="mt-1 truncate text-xs text-muted-foreground">
                  ~{activeMilestone.estimated_weeks} weeks · {activeMilestone.skill}
                </p>
                <Button asChild size="sm" className="mt-4 w-full rounded-full">
                  <Link to="/roadmap">Open milestone</Link>
                </Button>
              </div>
            ) : (
              <p className="mt-4 text-sm text-muted-foreground">You have completed your entire roadmap! Awesome job.</p>
            )}

            <h3 className="mt-6 font-spine text-[10px] uppercase tracking-[0.2em] text-muted-foreground">Logged so far</h3>
            <ul className="mt-2 space-y-1.5 font-display text-sm italic">
              <li>Found {jobs.length} job matches</li>
              <li>Charted {gaps.length} skill gaps</li>
            </ul>
          </section>
        </div>
      </motion.section>
    </motion.div>
  );
}

/** A brass tack holding a note to the desk. */
function Pin() {
  return (
    <span
      aria-hidden
      className="absolute left-1/2 top-2 z-10 h-4 w-4 -translate-x-1/2 rounded-full shadow-[1px_2px_2px_oklch(0.15_0.03_40/0.6)]"
      style={{ background: "radial-gradient(circle at 35% 30%, oklch(0.95 0.08 90), oklch(0.72 0.13 80) 45%, oklch(0.45 0.09 60))" }}
    />
  );
}

/** Profile completeness as a brass compass dial: the needle swings round as the profile fills in. */
function CompletenessCard({ value }: { value: number }) {
  const v = Math.min(100, Math.max(0, value));
  const r = 30;
  const c = 2 * Math.PI * r;
  return (
    <div className="hover-lift paper h-full p-6">
      <div className="flex items-center gap-4">
        <svg width="76" height="76" viewBox="0 0 76 76" className="shrink-0" role="img" aria-label={`Profile ${v}% complete`}>
          <circle cx="38" cy="38" r="35" fill="none" stroke="var(--color-gold)" strokeWidth="2.5" opacity="0.8" />
          {Array.from({ length: 12 }, (_, k) => (
            <line key={k} x1="38" y1="5" x2="38" y2={k % 3 === 0 ? 11 : 8} stroke="currentColor" strokeWidth="1.2" opacity="0.5" transform={`rotate(${k * 30} 38 38)`} />
          ))}
          <motion.circle
            cx="38"
            cy="38"
            r={r}
            fill="none"
            stroke="var(--color-coral)"
            strokeWidth="3"
            strokeLinecap="round"
            strokeDasharray={c}
            transform="rotate(-90 38 38)"
            initial={{ strokeDashoffset: c }}
            animate={{ strokeDashoffset: c - (v / 100) * c }}
            transition={{ duration: 1, ease: [0.22, 1, 0.36, 1], delay: 0.2 }}
          />
          <motion.g
            initial={{ rotate: 0 }}
            animate={{ rotate: v * 3.6 }}
            transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1], delay: 0.2 }}
            style={{ originX: "38px", originY: "38px" }}
          >
            <path d="M38 14 L41.5 38 L38 42 L34.5 38 Z" fill="var(--color-coral)" />
            <path d="M38 62 L41.5 38 L34.5 38 Z" fill="currentColor" opacity="0.55" />
          </motion.g>
          <circle cx="38" cy="38" r="2.5" fill="var(--color-gold)" />
        </svg>
        <div>
          <p className="font-spine text-[10px] uppercase tracking-[0.2em] text-muted-foreground">Profile completeness</p>
          <p className="font-display text-3xl font-bold text-coral">{v}%</p>
        </div>
      </div>
    </div>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
  sub,
  accent,
  pinned,
}: {
  icon: (p: { className?: string }) => React.ReactElement;
  label: string;
  value: string;
  sub: string;
  accent: string;
  pinned?: boolean;
}) {
  return (
    <div className="hover-lift paper h-full p-6">
      {pinned && <Pin />}
      <div className="flex items-center gap-3">
        <Icon className="h-7 w-7 text-primary" />
        <p className="font-spine text-[10px] uppercase tracking-[0.2em] text-muted-foreground">{label}</p>
      </div>
      <p className={`mt-3 font-display text-3xl font-bold ${accent}`}>{value}</p>
      <p className="mt-1 truncate text-xs text-muted-foreground">{sub}</p>
    </div>
  );
}

/** The best job match as a sealed letter. */
function JobLetter({ job }: { job: any }) {
  return (
    <Link to="/jobs" className="hover-lift paper flex h-full items-center justify-between gap-4 p-6" aria-label={job ? `Top job match: ${job.title}` : "Job matches"}>
      <div className="min-w-0">
        <p className="font-spine text-[10px] uppercase tracking-[0.2em] text-muted-foreground">Top job match</p>
        <p className="mt-2 line-clamp-2 font-display text-base font-semibold leading-snug">{job ? job.title : "No jobs found yet"}</p>
        {job?.company && <p className="truncate text-xs text-muted-foreground">{job.company}</p>}
      </div>
      {/* Wax seal, matching the job deck. */}
      <span className="grid h-16 w-16 shrink-0 place-items-center rounded-full bg-coral text-coral-foreground shadow-[inset_0_-3px_6px_rgba(0,0,0,0.3),0_2px_4px_rgba(0,0,0,0.25)] ring-4 ring-coral/25">
        <span className="text-center font-display leading-none">
          <span className="block text-lg font-bold">{job ? `${Math.round(job.score?.final ?? 0)}%` : "—"}</span>
          <span className="text-[9px] uppercase tracking-widest">match</span>
        </span>
      </span>
    </Link>
  );
}
