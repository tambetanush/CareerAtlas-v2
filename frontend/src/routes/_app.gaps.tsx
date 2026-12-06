import { createFileRoute, Link } from "@tanstack/react-router";
import { CompassSpin, PagePlaceholder, WAIT_STEPS, WaitCard } from "@/components/atlas/compass-loader";
import { ArrowRight, Sparkles } from "lucide-react";
import { motion } from "motion/react";
import { Button } from "@/components/ui/button";
import { useGapAnalysis, useProfile, useTargetRoles, useRunGapAnalysis } from "@/hooks/queries";
import { cn } from "@/lib/utils";
import { pageStagger, fadeUp, listStagger, fadeUpSm, entrance } from "@/lib/motion";
import { toast } from "sonner";

export const Route = createFileRoute("/_app/gaps")({
  head: () => ({
    meta: [
      { title: "Skill gaps - CareerAtlas" },
      { name: "description", content: "Ranked skill gaps for your target role, with prerequisites and the why behind each." },
    ],
  }),
  component: Gaps,
});

const difficultyStyles: Record<string, string> = {
  Easy: "bg-success/15 text-success",
  Medium: "bg-warm/40 text-warm-foreground",
  Hard: "bg-coral/15 text-coral",
};

function Gaps() {
  const isBrowser = typeof window !== "undefined";
  const { data: profile } = useProfile();
  const { data: roles = [] } = useTargetRoles();
  const { data: gaps = [], isLoading } = useGapAnalysis();
  const runGap = useRunGapAnalysis();

  const explainability = (() => {
    if (!isBrowser) return null;
    const raw = window.localStorage.getItem("careeratlas:last_gap_response");
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw);
      return parsed?.explainability || null;
    } catch {
      return null;
    }
  })();

  // Gaps under 10% relevance are noise for the user.
  const sorted = [...gaps]
    .filter((g: any) => (g.relevance ?? 0) >= 10)
    .sort((a: any, b: any) => b.relevance - a.relevance);
  const targetRole: string | null =
    roles.find((r: any) => r.id === profile?.target_role_id)?.title ||
    profile?.target_role_title ||
    null;

  const runAnalysis = () => {
    if (!targetRole) {
      toast.error("Pick a target role first", { description: "Set it on your Profile page." });
      return;
    }
    runGap.mutate(
      { targetRoleTitle: targetRole, force: true },
      {
        onSuccess: (data: any) => {
          const n = Array.isArray(data?.gaps) ? data.gaps.length : 0;
          toast.success(
            n > 0 ? `Found ${n} skill gaps` : "Analysis complete — no gaps found",
          );
        },
        onError: (err: any) =>
          toast.error("Gap analysis failed", { description: err?.message }),
      }
    );
  };

  if (isLoading) {
    return (
      <PagePlaceholder />
    );
  }

  return (
    <motion.div className="space-y-8" variants={pageStagger} {...entrance}>
      <motion.div variants={fadeUp} className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">Skill gap analysis</h1>
          <p className="mt-2 text-muted-foreground">
            {targetRole ? (
              <>
                The skills standing between you and a typical <span className="font-medium text-foreground">{targetRole}</span> offer, ranked by impact.
              </>
            ) : (
              <>
                No target role set yet.{" "}
                <Link to="/profile" className="font-medium text-primary underline-offset-4 hover:underline">
                  Pick one on your profile
                </Link>{" "}
                to see your gaps.
              </>
            )}
          </p>
        </div>
        <Button
          onClick={runAnalysis}
          disabled={runGap.isPending}
          className="rounded-full bg-coral text-coral-foreground hover:bg-coral/90 shadow-warm"
        >
          {runGap.isPending ? (
            <>
              <CompassSpin className="mr-2" /> Analyzing…
            </>
          ) : (
            <>
              <Sparkles className="mr-2 h-4 w-4" /> {gaps.length > 0 ? "Re-run analysis" : "Run gap analysis"}
            </>
          )}
        </Button>
      </motion.div>

      {runGap.isPending && <WaitCard steps={WAIT_STEPS.gaps} note="Usually under a minute." />}

      <motion.ol className="space-y-4" variants={listStagger}>
        {sorted.map((g: any, i: number) => (
          <motion.li
            key={g.skill}
            variants={fadeUpSm}
            className="hover-lift paper p-6"
          >
            <div className="flex flex-wrap items-start gap-4">
              <BurnHole rank={i + 1} relevance={g.relevance} />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-display text-lg font-semibold">{g.skill}</h3>
                  <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                    {g.category}
                  </span>
                  <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider", difficultyStyles[g.difficulty] || difficultyStyles.Medium)}>
                    {g.difficulty}
                  </span>
                </div>
                <p className="mt-2 text-sm text-muted-foreground">{g.why}</p>

                {g.prerequisites && g.prerequisites.length > 0 && (
                  <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
                    <span className="text-muted-foreground">Prereqs:</span>
                    {g.prerequisites.map((p: string, idx: number) => (
                      <span key={p} className="flex items-center gap-1">
                        <span className="rounded-full border border-border px-2 py-0.5 text-foreground">{p}</span>
                        {idx < g.prerequisites.length - 1 && <ArrowRight className="h-3 w-3 text-muted-foreground" />}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex w-full flex-col items-end gap-3 sm:w-auto">
                <RelevanceMeter value={g.relevance} />
              </div>
            </div>
          </motion.li>
        ))}
        {sorted.length === 0 && !runGap.isPending && (
          <div className="paper p-10 text-center">
            <Sparkles className="mx-auto h-8 w-8 text-coral" />
            <p className="mt-3 text-sm text-muted-foreground">
              No gap analysis yet{targetRole && <> for <span className="font-medium text-foreground">{targetRole}</span></>}.
              Run it to see your ranked skill gaps — needed before the roadmap's deep research.
            </p>
            <Button
              onClick={runAnalysis}
              disabled={runGap.isPending}
              className="mt-4 rounded-full bg-coral text-coral-foreground hover:bg-coral/90"
            >
              {runGap.isPending ? (
                <>
                  <CompassSpin className="mr-2" /> Analyzing…
                </>
              ) : (
                <>
                  <Sparkles className="mr-2 h-4 w-4" /> Run gap analysis
                </>
              )}
            </Button>
          </div>
        )}
      </motion.ol>

      {explainability && (
        <motion.section
          variants={fadeUp}
          className="hover-lift paper p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-xl font-semibold">Why these gaps?</h2>
              <p className="mt-1 text-sm text-muted-foreground">Backend explainability and retrieval trace from the gap analysis agent.</p>
            </div>
            {typeof explainability.input_skill_count === "number" && (
              <span className="rounded-full bg-muted px-3 py-1 text-xs font-medium text-muted-foreground">
                Input Skills Analyzed: {explainability.input_skill_count}
              </span>
            )}
          </div>

          {(gaps || []).length > 0 ? (
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              {(gaps || []).map((gap: any, idx: number) => {
                const req = (explainability.retrieved_requirements || []).find(
                  (r: any) => r.skill_name.toLowerCase() === gap.skill.toLowerCase()
                );

                const reason = Object.entries(explainability.justifications || {}).find(
                  ([key]) => key.toLowerCase() === gap.skill.toLowerCase()
                )?.[1];

                const category = gap.category || req?.category || "unknown";
                const level_required = gap.level_required || req?.level_required || "intermediate";
                const description = reason || gap.why || req?.description || "";
                const prerequisites = gap.prerequisites || req?.prerequisites || [];

                return (
                  <div
                    key={`${gap.skill}-${idx}`}
                    className="paper p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="font-display text-base font-semibold text-foreground truncate">
                          {gap.skill}
                        </h3>
                        <div className="mt-1 flex flex-wrap items-center gap-1 text-[10px] text-muted-foreground">
                          <span className="uppercase tracking-wider font-medium bg-muted px-1.5 py-0.5 rounded">
                            {category}
                          </span>
                          <span className="uppercase tracking-wider font-medium bg-muted px-1.5 py-0.5 rounded">
                            {level_required}
                          </span>
                        </div>
                      </div>
                      <span className="rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider shrink-0 bg-coral/15 text-coral">
                        Gap
                      </span>
                    </div>

                    <p className="text-xs text-muted-foreground leading-relaxed">
                      {description}
                    </p>

                    {prerequisites.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1 text-[10px] pt-1">
                        <span className="text-muted-foreground font-medium">Prereqs:</span>
                        {prerequisites.map((p: string) => (
                          <span
                            key={p}
                            className="rounded bg-background border border-border/60 px-1.5 py-0.25 text-foreground"
                          >
                            {p}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="mt-4 text-xs text-muted-foreground">
              Retrieval trace is unavailable for this cached run. Re-run analysis to see the full trace.
            </p>
          )}
        </motion.section>
      )}
    </motion.div>
  );
}

/**
 * A gap as a hole burnt through the map: the more it matters, the bigger the hole.
 * The charred shape is filtered on its own layer so the rank number stays crisp.
 */
function BurnHole({ rank, relevance }: { rank: number; relevance: number }) {
  const size = Math.round(44 + Math.min(100, Math.max(0, relevance)) * 0.36); // 44–80px
  return (
    <div
      role="img"
      aria-label={`Gap ${rank}, ${relevance}% relevance`}
      className="relative grid shrink-0 place-items-center"
      style={{ width: size, height: size }}
    >
      <span
        aria-hidden
        className="absolute inset-0 rounded-full [filter:url(#atlas-burn)]"
        style={{
          // Dark through the hole, then charred rim, then a faint scorch fading into the paper.
          background:
            "radial-gradient(circle, oklch(0.16 0.03 45) 0 50%, oklch(0.26 0.06 45) 58%, oklch(0.5 0.13 50) 65%, oklch(0.62 0.12 60 / 0.45) 72%, oklch(0.55 0.08 55 / 0.15) 82%, transparent 90%)",
        }}
      />
      {/* Embers glowing along the rim. */}
      <span
        aria-hidden
        className="absolute inset-[18%] rounded-full shadow-[0_0_6px_1px_oklch(0.7_0.18_50/0.55)] motion-safe:animate-pulse [filter:url(#atlas-burn)]"
      />
      <span className="relative font-display text-lg font-bold text-gold">{rank}</span>
    </div>
  );
}

function RelevanceMeter({ value }: { value: number }) {
  return (
    <div className="w-full sm:w-44">
      <div className="flex items-center justify-between text-xs">
        <span className="text-muted-foreground">Relevance</span>
        <span className="font-semibold text-coral">{value}%</span>
      </div>
      <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-muted">
        <motion.div
          className="h-full rounded-full bg-gradient-to-r from-coral to-[oklch(0.3_0.07_45)]"
          initial={{ width: 0 }}
          animate={{ width: `${value}%` }}
          transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1], delay: 0.15 }}
        />
      </div>
    </div>
  );
}
