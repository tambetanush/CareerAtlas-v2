import { createFileRoute, Link } from "@tanstack/react-router"
import { PagePlaceholder } from "@/components/atlas/compass-loader";
import { useEffect, useState, type ReactNode } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Check, X, Undo2 } from "lucide-react"
import { InkArrowIcon, LogbookIcon } from "@/components/atlas/map-icons"
import { cn } from "@/lib/utils"

import { apiClient } from "@/lib/api"
import { playSound } from "@/lib/sound";

export const Route = createFileRoute("/_app/github-insights")({
  head: () => ({
    meta: [
      { title: "GitHub logbook - CareerAtlas" },
      { name: "description", content: "Skills matched from your code, with the evidence behind each one." },
    ],
  }),
  component: GithubInsightsPage,
})

interface SkillEvidence {
  id: string
  skill: string
  evidence: string | null
  confidence: string | null
  source_repo: string | null
  confirmed: boolean
}

interface RepoRow {
  repo_name: string
  analysis_summary: string | null
  coding_behavior: string | null
  languages: Record<string, number> | null
  commit_count: number | null
  first_commit_at: string | null
  last_commit_at: string | null
}

// UX-4: plain-language confidence — "high/medium/low" meant nothing to users.
const confLabel: Record<string, string> = { high: "Strong match", medium: "Likely", low: "Possible" }
const confColor: Record<string, string> = {
  high: "bg-success/15 text-success",
  medium: "bg-warm/30 text-warm-foreground",
  low: "bg-muted text-muted-foreground",
}

function shortRepo(name: string | null) {
  return name ? name.split("/").slice(-1)[0] : ""
}

function GithubInsightsPage() {
  const qc = useQueryClient()

  const { data, isLoading } = useQuery({
    queryKey: ["github-insights"],
    queryFn: () => apiClient.get("/api/github/profile").then((r) => r.data),
    refetchOnMount: "always", // UX-1: always pull the persisted server state on entry
  })

  const act = useMutation({
    mutationFn: ({ action, ids }: { action: "confirm" | "reject"; ids: string[] }) =>
      apiClient.post(`/api/github/skills/${action}`, { evidence_ids: ids }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["github-insights"] }),
  })

  if (isLoading) {
    return <PagePlaceholder cards={2} />
  }

  const profile = data?.profile
  const repos: RepoRow[] = data?.repositories || []
  const evidence: SkillEvidence[] = data?.skill_evidence || []
  const added = evidence.filter((e) => e.confirmed)
  const review = evidence.filter((e) => !e.confirmed)

  if (!profile && evidence.length === 0) {
    return (
      <div className="paper mx-auto max-w-2xl space-y-4 p-10 text-center">
        <LogbookIcon className="mx-auto h-12 w-12 text-primary" />
        <p className="text-muted-foreground">You haven't analyzed any repositories yet. Connect GitHub and we'll match your code to skills.</p>
        <Button asChild className="rounded-full bg-coral text-coral-foreground hover:bg-coral/90">
          <Link to="/github">Connect GitHub</Link>
        </Button>
      </div>
    )
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 font-display text-3xl font-bold tracking-tight sm:text-4xl">
            <LogbookIcon className="h-9 w-9 text-primary" /> GitHub logbook
          </h1>
          <p className="mt-2 max-w-2xl text-muted-foreground">
            We read your repositories and matched your code to skills. Strong matches were added to your profile
            automatically — review the rest below. Only skills you keep are shown to employers.
          </p>
        </div>
        <Button asChild variant="outline" className="rounded-full">
          <Link to="/github">Analyze more repos</Link>
        </Button>
      </div>

      <Logbook profile={profile} repos={repos} evidence={evidence} added={added.length} review={review.length} />

      {/* UX-3: review only the uncertain ones; bulk "Add all" so nobody ticks 15 boxes */}
      {review.length > 0 && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-4">
              <div>
                <CardTitle className="font-display text-xl">Review suggestions</CardTitle>
                <CardDescription>We're less sure about these. Add the ones that fit.</CardDescription>
              </div>
              <Button size="sm" className="rounded-full" disabled={act.isPending}
                onClick={() => act.mutate({ action: "confirm", ids: review.map((e) => e.id) })}>
                Add all
              </Button>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <div className="divide-y divide-border/60">
              {review.map((e) => (
                <div key={e.id} className="flex items-start justify-between gap-4 p-4">
                  <div className="flex-1 space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{e.skill}</span>
                      <span className={`text-xs px-2 py-0.5 rounded-full ${confColor[e.confidence || "low"]}`}>
                        {confLabel[e.confidence || "low"]}
                      </span>
                    </div>
                    {e.evidence && (
                      <p className="text-xs text-muted-foreground">
                        Where we saw it: {e.evidence}{e.source_repo ? ` (${shortRepo(e.source_repo)})` : ""}
                      </p>
                    )}
                  </div>
                  <div className="flex gap-2 shrink-0">
                    <Button size="sm" variant="outline" disabled={act.isPending} aria-label={`Add ${e.skill}`}
                      onClick={() => act.mutate({ action: "confirm", ids: [e.id] })}>
                      <Check className="w-4 h-4" />
                    </Button>
                    <Button size="sm" variant="ghost" disabled={act.isPending} aria-label={`Dismiss ${e.skill}`}
                      onClick={() => act.mutate({ action: "reject", ids: [e.id] })}>
                      <X className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {added.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="font-display text-xl">Added to your profile</CardTitle>
            <CardDescription>Strong matches from your code. Remove any that don't belong.</CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <div className="divide-y divide-border/60">
              {added.map((e) => (
                <div key={e.id} className="flex items-start justify-between gap-4 p-4">
                  <div className="flex-1 space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{e.skill}</span>
                      <span className="text-xs px-2 py-0.5 rounded-full bg-primary/10 text-primary">On your profile</span>
                    </div>
                    {e.evidence && (
                      <p className="text-xs text-muted-foreground">
                        Where we saw it: {e.evidence}{e.source_repo ? ` (${shortRepo(e.source_repo)})` : ""}
                      </p>
                    )}
                  </div>
                  <Button size="sm" variant="ghost" disabled={act.isPending}
                    onClick={() => act.mutate({ action: "reject", ids: [e.id] })}>
                    <Undo2 className="w-4 h-4 mr-1" /> Remove
                  </Button>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}

/** One page of the open book. `side` decides which edge is shaded toward the spine. */
function Page({ side, folio, children }: { side: "left" | "right"; folio: number; children: ReactNode }) {
  return (
    <div className={cn("book-page relative flex h-full flex-col p-6 sm:p-8 lg:min-h-[26rem]", side === "left" ? "book-page-left" : "book-page-right")}>
      <div className="flex-1">{children}</div>
      <p className={cn("mt-6 font-display text-sm italic text-muted-foreground", side === "left" ? "text-left" : "text-right")}>
        — {folio} —
      </p>
    </div>
  )
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div>
      <p className="font-display text-3xl font-semibold">{value}</p>
      <p className="font-spine text-[10px] uppercase tracking-[0.18em] text-muted-foreground">{label}</p>
    </div>
  )
}

/** Language shares as inked bars. */
function Languages({ langs }: { langs: [string, number][] }) {
  if (langs.length === 0) return <p className="text-sm text-muted-foreground">No language breakdown recorded.</p>
  return (
    <ul className="space-y-2">
      {langs.map(([lang, share]) => (
        <li key={lang} className="text-sm">
          <div className="flex justify-between">
            <span>{lang}</span>
            <span className="text-muted-foreground">{Math.round(share)}%</span>
          </div>
          <div className="mt-1 h-1.5 rounded-full bg-primary/10">
            <div className="h-full rounded-full bg-primary/70" style={{ width: `${Math.min(100, share)}%` }} />
          </div>
        </li>
      ))}
    </ul>
  )
}

/**
 * The analysis as a leather-bound book. The first spread is the summary, overall
 * stats and contents; each later spread is one repository. Turn pages with the
 * arrows below, ← → on the keyboard, or by jumping from the contents.
 */
function Logbook({
  profile,
  repos,
  evidence,
  added,
  review,
}: {
  profile: { analysis_summary?: string | null; coding_behavior?: string | null } | null
  repos: RepoRow[]
  evidence: SkillEvidence[]
  added: number
  review: number
}) {
  const [rawSpread, setSpread] = useState(0)
  const [dir, setDir] = useState(1)
  const reduce = useReducedMotion()
  const total = repos.length + 1
  // Re-analysis can return fewer repos; keep the open page in range.
  const spread = Math.min(rawSpread, total - 1)

  const turnTo = (s: number) => {
    if (s < 0 || s >= total || s === spread) return
    setDir(s > spread ? 1 : -1)
    setSpread(s)
    playSound("page")
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest("input, textarea, select, [contenteditable=true], [role=dialog]")) return
      if (e.key === "ArrowRight") turnTo(spread + 1)
      else if (e.key === "ArrowLeft") turnTo(spread - 1)
      else return
      e.preventDefault()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  })

  const commits = repos.reduce((sum, r) => sum + (r.commit_count ?? 0), 0)
  // Average each language's share across the repos that report languages.
  const withLangs = repos.filter((r) => r.languages && Object.keys(r.languages).length > 0)
  const langTotals: Record<string, number> = {}
  for (const r of withLangs) for (const [l, v] of Object.entries(r.languages!)) langTotals[l] = (langTotals[l] ?? 0) + v
  const topLangs = Object.entries(langTotals)
    .map(([l, v]) => [l, v / withLangs.length] as [string, number])
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)

  const repo = spread > 0 ? repos[spread - 1] : null
  const repoSkills = repo ? evidence.filter((e) => shortRepo(e.source_repo) === shortRepo(repo.repo_name)) : []

  let left: ReactNode
  let right: ReactNode
  if (!repo) {
    left = (
      <>
        <p className="font-spine text-xs uppercase tracking-[0.2em] text-muted-foreground">How you build</p>
        <h2 className="mt-2 font-display text-2xl font-semibold">Summary</h2>
        <p className="mt-4 leading-relaxed">{profile?.analysis_summary || "No summary was written for this analysis."}</p>
        {profile?.coding_behavior && <p className="mt-3 leading-relaxed text-muted-foreground">{profile.coding_behavior}</p>}
      </>
    )
    right = (
      <>
        <div className="grid grid-cols-2 gap-5 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4">
          <Stat label="Repositories" value={repos.length} />
          <Stat label="Commits by you" value={commits} />
          <Stat label="Skills kept" value={added} />
          <Stat label="To review" value={review} />
        </div>
        {topLangs.length > 0 && (
          <div className="mt-6">
            <h3 className="font-spine text-xs uppercase tracking-[0.2em] text-muted-foreground">Languages</h3>
            <div className="mt-2"><Languages langs={topLangs} /></div>
          </div>
        )}
        {repos.length > 0 && (
          <nav className="mt-6" aria-label="Contents">
            <h3 className="font-spine text-xs uppercase tracking-[0.2em] text-muted-foreground">Contents</h3>
            <ol className="mt-2 space-y-1 text-sm">
              {repos.map((r, k) => (
                <li key={r.repo_name}>
                  <button
                    type="button"
                    onClick={() => turnTo(k + 1)}
                    className="flex w-full items-baseline gap-2 rounded text-left hover:text-coral focus-visible:outline-2 focus-visible:outline-coral"
                  >
                    <span className="truncate">{shortRepo(r.repo_name)}</span>
                    <span className="flex-1 border-b border-dotted border-foreground/30" aria-hidden />
                    <span className="font-display italic text-muted-foreground">{(k + 1) * 2 + 1}</span>
                  </button>
                </li>
              ))}
            </ol>
          </nav>
        )}
      </>
    )
  } else {
    const langs = Object.entries(repo.languages ?? {}).sort((a, b) => b[1] - a[1])
    left = (
      <>
        <p className="font-spine text-xs uppercase tracking-[0.2em] text-muted-foreground">Repository {spread} of {repos.length}</p>
        <h2 className="mt-2 break-words font-display text-2xl font-semibold">{shortRepo(repo.repo_name)}</h2>
        <p className="mt-4 leading-relaxed">{repo.analysis_summary || "No summary was written for this repository."}</p>
        {repo.coding_behavior && <p className="mt-3 leading-relaxed text-muted-foreground">{repo.coding_behavior}</p>}
      </>
    )
    right = (
      <>
        {repo.commit_count != null && repo.commit_count > 0 && (
          <div className="mb-6">
            <Stat label="Commits by you" value={`${repo.commit_count}${repo.commit_count >= 100 ? "+" : ""}`} />
            {repo.first_commit_at && repo.last_commit_at && (
              <p className="mt-1 text-sm text-muted-foreground">
                {repo.first_commit_at.slice(0, 10)} → {repo.last_commit_at.slice(0, 10)}
              </p>
            )}
          </div>
        )}
        <h3 className="font-spine text-xs uppercase tracking-[0.2em] text-muted-foreground">Languages</h3>
        <div className="mt-2"><Languages langs={langs} /></div>
        <h3 className="mt-6 font-spine text-xs uppercase tracking-[0.2em] text-muted-foreground">Skills found here</h3>
        {repoSkills.length > 0 ? (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {repoSkills.map((e) => (
              <span
                key={e.id}
                className={cn("rounded-full px-2.5 py-0.5 text-xs", e.confirmed ? "bg-primary/10 text-primary" : confColor[e.confidence || "low"])}
                title={e.confirmed ? "On your profile" : `${confLabel[e.confidence || "low"]} — awaiting your review`}
              >
                {e.skill}
              </span>
            ))}
          </div>
        ) : (
          <p className="mt-2 text-sm text-muted-foreground">No skills were matched to this repository.</p>
        )}
      </>
    )
  }

  // Pages turn on the spine: a new right page swings in going forward, a new left page going back.
  const swing = (side: "left" | "right") => ({
    initial: reduce
      ? { opacity: 0 }
      : (side === "right") === dir > 0
        ? { rotateY: side === "right" ? 90 : -90, opacity: 0.4 }
        : { opacity: 0 },
    animate: { rotateY: 0, opacity: 1 },
    transition: { duration: reduce ? 0.15 : 0.5, ease: [0.3, 0, 0.2, 1] as const },
    style: { transformOrigin: side === "right" ? "0% 50%" : "100% 50%", backfaceVisibility: "hidden" as const },
  })

  return (
    <section aria-label="GitHub logbook" aria-roledescription="book">
      {/* The cover: leather with a gilt tooled border, pages set inside. */}
      {/* Cover, gilt border and page-edge stack are separate layers so their outlines can be
          made uneven without distorting the text on the pages. */}
      <div className="relative p-2.5 sm:p-4">
        <div aria-hidden className="leather absolute inset-0 rounded-md shadow-warm [filter:url(#atlas-worn)]" />
        <div aria-hidden className="pointer-events-none absolute inset-1.5 rounded border border-gold/40 [filter:url(#atlas-worn)]" />
        <div
          aria-hidden
          className="absolute inset-2.5 shadow-[2px_2px_0_oklch(0.88_0.03_80),4px_4px_0_oklch(0.8_0.04_75),6px_6px_0_oklch(0.88_0.03_80)] [filter:url(#atlas-rough)] sm:inset-4"
        />
        <div
          className="relative grid overflow-hidden lg:grid-cols-2"
          style={{ perspective: 1800 }}
        >
          <AnimatePresence initial={false}>
            <motion.div key={`l${spread}`} className="border-b border-black/10 lg:border-b-0 lg:border-r" {...swing("left")}>
              <Page side="left" folio={spread * 2 + 1}>{left}</Page>
            </motion.div>
            <motion.div key={`r${spread}`} {...swing("right")}>
              <Page side="right" folio={spread * 2 + 2}>{right}</Page>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>

      {total > 1 && (
        <div className="mt-5 flex items-center justify-center gap-4">
          <button
            type="button"
            onClick={() => turnTo(spread - 1)}
            disabled={spread === 0}
            aria-label="Previous page"
            className="press grid h-11 w-11 place-items-center rounded-full text-primary transition-colors hover:bg-primary/10 hover:text-coral disabled:opacity-40"
          >
            <InkArrowIcon className="h-7 w-7 -scale-x-100" />
          </button>
          <span className="min-w-40 text-center font-display italic text-muted-foreground" aria-live="polite">
            {repo ? shortRepo(repo.repo_name) : "Summary"} · {spread + 1} of {total}
          </span>
          <button
            type="button"
            onClick={() => turnTo(spread + 1)}
            disabled={spread === total - 1}
            aria-label="Next page"
            className="press grid h-11 w-11 place-items-center rounded-full text-primary transition-colors hover:bg-primary/10 hover:text-coral disabled:opacity-40"
          >
            <InkArrowIcon className="h-7 w-7" />
          </button>
        </div>
      )}
    </section>
  )
}
