import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { getPublicJobs } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { CompassLogo } from "@/components/atlas/compass-logo";
import { MapOrbit, type MapPiece } from "@/components/atlas/map-orbit";
import { WaxSeal } from "@/components/atlas/wax-seal";
import { JobDeck } from "@/components/atlas/job-deck";
import { BurntHoleIcon, ChestIcon, FoldedMapIcon, InkArrowIcon, LogbookIcon, QuillIcon, ScrollIcon, XMarkIcon } from "@/components/atlas/map-icons";
import { SpineBar, SpineBand, giltAction } from "@/components/atlas/spine-bar";
import { useAuth } from "@/context/auth-context";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "CareerAtlas — Find the path to your next role" },
      {
        name: "description",
        content:
          "Upload your resume, pick a target role, and get a personalized roadmap of skills, projects, and jobs — built for early-career engineers.",
      },
      { property: "og:title", content: "CareerAtlas — Find the path to your next role" },
      {
        property: "og:description",
        content:
          "A friendly career guide that turns your resume into a clear, week-by-week plan toward the role you want.",
      },
    ],
  }),
  component: Landing,
});

const STEPS = [
  {
    icon: ScrollIcon,
    n: "I",
    title: "Drop your resume",
    body: "We extract your skills, projects, and experience — no manual forms.",
  },
  {
    icon: XMarkIcon,
    n: "II",
    title: "Pick a target role",
    body: "Tell us where you'd like to land. We compare your profile against the skills that role needs.",
  },
  {
    icon: BurntHoleIcon,
    n: "III",
    title: "Find the holes in your map",
    body: "See exactly which skills the role asks for that your resume doesn't show yet — and how much each one matters.",
  },
  {
    icon: LogbookIcon,
    n: "IV",
    title: "Read your GitHub logbook",
    body: "We go through your repositories to see what you've really built and which skills your code already proves.",
  },
  {
    icon: FoldedMapIcon,
    n: "V",
    title: "Follow your roadmap",
    body: "A vertical timeline of skills, courses, and projects — paced for your life.",
  },
];

function Landing() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const { data: jobsData } = useQuery({
    queryKey: ["public-jobs"],
    queryFn: getPublicJobs,
    staleTime: 60 * 60 * 1000,
    retry: false,
  });
  // No placeholders: if there is nothing real to show, show nothing.
  const jobs = jobsData?.jobs ?? [];
  const hasJobs = jobs.length > 0;

  useEffect(() => {
    if (!loading && user) {
      navigate({ to: "/dashboard" });
    }
  }, [loading, user, navigate]);

  // Signed-in (or still resolving) — don't flash the marketing page.
  if (loading || user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gradient-hero">
        <CompassLogo className="h-12 w-12 animate-spin text-primary [animation-duration:2.4s]" title="Loading" />
      </div>
    );
  }

  const updated = jobsData?.fetched_at
    ? new Date(jobsData.fetched_at).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })
    : null;

  const pieces: MapPiece[] = [
    {
      key: "hero",
      title: "The map",
      content: (
        <div className="py-4 sm:py-8">
          <span className="inline-flex items-center gap-2 rounded-full border border-border bg-card/80 px-4 py-1.5 text-xs font-medium text-muted-foreground shadow-soft">
            <QuillIcon className="h-4 w-4" />
            For students & early-career engineers
          </span>
          <h1 className="mt-5 text-balance font-display text-4xl tracking-tight sm:text-5xl md:text-6xl">
            Find the path to your <span className="text-coral">next role</span>.
          </h1>
          <p className="mt-4 max-w-2xl text-balance text-base text-foreground/80 sm:text-lg">
            Upload your resume, pick a target role, and get a week-by-week roadmap of skills, projects, and live jobs ranked by fit.
          </p>
          <div className="mt-7 flex flex-col gap-3 sm:flex-row">
            <Button asChild size="lg" className="h-12 rounded-full bg-coral px-7 text-base text-coral-foreground shadow-warm hover:bg-coral/90">
              <Link to="/onboarding">
                Start your atlas <InkArrowIcon className="ml-1 h-5 w-5" />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="h-12 rounded-full border-border bg-card px-7 text-base">
              <Link to="/onboarding">Sign in</Link>
            </Button>
          </div>
          <p className="mt-3 text-xs text-muted-foreground">Sign in with Google • Free during beta</p>
        </div>
      ),
    },
    {
      key: "how",
      title: "How it works",
      content: (
        <div>
          <h2 className="font-display text-3xl">How it works</h2>
          <p className="mt-1 text-muted-foreground">Five small steps. One clear path.</p>
          <ol className="mt-5 grid gap-x-6 gap-y-4 sm:grid-cols-2">
            {STEPS.map((step) => {
              const Icon = step.icon;
              return (
                <li key={step.n} className="flex gap-3 border-t border-dashed border-foreground/20 pt-3">
                  <Icon className="h-9 w-9 shrink-0 text-primary" />
                  <div>
                    <h3 className="font-display text-lg leading-snug">
                      <span className="mr-1.5 font-spine text-xs text-muted-foreground">{step.n}</span>
                      {step.title}
                    </h3>
                    <p className="mt-0.5 text-sm text-muted-foreground">{step.body}</p>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      ),
    },
    {
      key: "features",
      title: "What you get",
      content: (
        <div className="grid gap-8 py-2 sm:grid-cols-2">
          <div>
            <ChestIcon className="h-10 w-10 text-primary" />
            <h3 className="mt-3 font-display text-2xl">Real jobs, ranked by fit</h3>
            <p className="mt-1.5 text-muted-foreground">
              See match percentages, what you have, and what you're missing — for every role we surface.
            </p>
          </div>
          <div>
            <QuillIcon className="h-10 w-10 text-primary" />
            <h3 className="mt-3 font-display text-2xl">Friendly, never overwhelming</h3>
            <p className="mt-1.5 text-muted-foreground">
              Bite-sized milestones, suggested side projects, and a checklist you can actually finish.
            </p>
          </div>
        </div>
      ),
    },
  ];
  if (hasJobs) {
    pieces.push({
      key: "jobs",
      title: "Hiring now",
      content: (
        <div>
          <div className="mb-6 text-center">
            <h2 className="font-display text-2xl">Hiring now</h2>
            {updated && <p className="text-xs text-muted-foreground">Live from Adzuna · updated {updated}</p>}
          </div>
          <JobDeck jobs={jobs.slice(0, 9)} />
        </div>
      ),
    });
  }

  return (
    <div className="min-h-screen overflow-x-clip bg-gradient-hero">
      <SpineBar>
        <nav className="flex items-center gap-2" aria-label="Account">
          <SpineBand className="hidden sm:block" />
          <Link to="/onboarding" className={`${giltAction} hidden opacity-80 hover:bg-white/5 hover:opacity-100 sm:inline-block`}>
            Sign in
          </Link>
          <SpineBand className="hidden sm:block" />
          <Link to="/onboarding" className={`${giltAction} bg-gold/15 ring-1 ring-gold/60 hover:bg-gold/25`}>
            Get started
          </Link>
          <SpineBand className="hidden sm:block" />
        </nav>
      </SpineBar>

      <MapOrbit
        pieces={pieces}
        pinned={
          <Link to="/onboarding" className="group flex flex-col items-center gap-1.5 rounded-full p-1" aria-label="Start your atlas">
            <span className="transition-transform duration-300 group-hover:-rotate-12 group-hover:scale-105">
              <WaxSeal size="lg" still />
            </span>
            <span className="font-spine text-[10px] uppercase tracking-[0.25em] text-coral">Start here</span>
          </Link>
        }
      />

      {/* CTA, bound in leather like the app's spine */}
      <section className="mx-auto max-w-6xl px-4 pb-14 pt-4 sm:px-6">
        <div className="leather overflow-hidden rounded-[3px] border-y-[5px] border-double border-gold/70 p-8 shadow-warm sm:p-10">
          <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
            <div>
              <h2 className="font-display text-3xl text-gold sm:text-4xl">Your next role is closer than you think.</h2>
              <p className="mt-2 max-w-xl text-[oklch(0.88_0.04_80)]">
                Upload a resume and get your first gap analysis in a few minutes.
              </p>
            </div>
            <Button asChild size="lg" className="h-12 rounded-full bg-coral px-7 text-base text-coral-foreground hover:bg-coral/90">
              <Link to="/onboarding">
                Get started <InkArrowIcon className="ml-1 h-5 w-5" />
              </Link>
            </Button>
          </div>
        </div>
      </section>

      <footer className="border-t border-border/60 py-6">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 text-xs text-muted-foreground sm:flex-row sm:px-6">
          <p>© {new Date().getFullYear()} CareerAtlas</p>
        </div>
      </footer>
    </div>
  );
}
