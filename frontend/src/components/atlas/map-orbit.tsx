import { useRef, useState, type ReactNode } from "react";
import { motion, useMotionValueEvent, useReducedMotion, useScroll } from "motion/react";
import { CompassLogo } from "@/components/atlas/compass-logo";
import { HeroMap } from "@/components/atlas/hero-map";
import { cn } from "@/lib/utils";
import { playSound } from "@/lib/sound";

export type MapPiece = { key: string; title: string; content: ReactNode };

/** Where each torn piece of the map sits behind its content: one map, cut in four. */
const MAP_QUARTER = ["left-0 top-0", "-left-full top-0", "-left-full -top-full", "left-0 -top-full"];
/** Each piece keeps its own slight tilt wherever it goes. */
const TILT = [-1.5, 1.2, -0.8, 1.8];

/**
 * Corner slots, clockwise order of travel: a piece waits at bottom-left, comes
 * to the centre, leaves to top-right and goes round by bottom-right. Top-left
 * is left free for the pinned wax seal.
 */
const CORNERS = {
  4: [
    { left: "13%", top: "80%" },
    { left: "87%", top: "80%" },
    { left: "87%", top: "22%" },
  ],
  3: [
    { left: "13%", top: "80%" },
    { left: "87%", top: "22%" },
  ],
} as const;

/** A piece of torn map: paper, with its quarter of the treasure map faintly behind. */
function PieceSheet({ index, children, className }: { index: number; children: ReactNode; className?: string }) {
  return (
    <div className={cn("paper overflow-hidden p-6 sm:p-8", className)}>
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden opacity-[0.12]">
        <HeroMap className={cn("absolute h-[200%] w-[200%]", MAP_QUARTER[index % 4])} />
      </div>
      <div className="relative">{children}</div>
    </div>
  );
}

/**
 * Landing-page map: the pieces orbit clockwise round a compass rose as you
 * scroll, the one in front shown full size. Any piece can be clicked to bring
 * it round. Small screens get the pieces stacked; reduced motion swaps the
 * travel for a quick fade.
 */
export function MapOrbit({ pieces, pinned }: { pieces: MapPiece[]; pinned?: ReactNode }) {
  const n = pieces.length;
  const ref = useRef<HTMLElement>(null);
  const [step, setStep] = useState(0);
  const stepRef = useRef(0);
  const reduce = useReducedMotion();
  const travel = reduce ? { duration: 0 } : { type: "spring" as const, stiffness: 70, damping: 17 };
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  useMotionValueEvent(scrollYProgress, "change", (p) => {
    const next = Math.min(n - 1, Math.max(0, Math.floor(p * n)));
    if (next === stepRef.current) return;
    stepRef.current = next;
    setStep(next);
    playSound("click");
  });

  const corners = CORNERS[n as 3 | 4] ?? CORNERS[4];

  const goTo = (i: number) => {
    const el = ref.current;
    if (!el) return;
    const range = el.offsetHeight - window.innerHeight;
    window.scrollTo({ top: el.offsetTop + ((i + 0.5) / n) * range, behavior: "smooth" });
  };

  return (
    <>
      {/* Stacked: phones and tablets. */}
      <div className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6 lg:hidden">
        {pieces.map((p, i) => (
          <PieceSheet key={p.key} index={i}>
            {p.content}
          </PieceSheet>
        ))}
      </div>

      {/* Orbit: one viewport of scrolling per piece, the stage pinned below the spine. */}
      <section
        ref={ref}
        aria-label="CareerAtlas overview"
        className="relative hidden lg:block"
        style={{ height: `${n * 100}vh` }}
      >
        <div className="sticky top-16 h-[calc(100vh-4rem)] overflow-hidden">
          {/* The compass everything turns around. */}
          <motion.div
            aria-hidden
            className="pointer-events-none absolute left-1/2 top-1/2 h-[min(92vh,64rem)] w-[min(92vh,64rem)] -translate-x-1/2 -translate-y-1/2 text-foreground opacity-[0.07]"
            animate={{ rotate: step * 90 }}
            transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 60, damping: 16 }}
          >
            <CompassLogo className="h-full w-full" title="" />
          </motion.div>

          {pinned && <div className="absolute left-[3%] top-[5%] z-30">{pinned}</div>}

          {pieces.map((p, i) => {
            const k = (i - step + n) % n; // 0 = in front, then each corner in turn
            const front = k === 0;
            const at = front ? { left: "50%", top: "50%" } : corners[k - 1];
            return (
              <motion.div
                key={p.key}
                className="absolute w-[min(48rem,60vw)]"
                style={{ x: "-50%", y: "-50%", zIndex: front ? 20 : 10 - k }}
                initial={false}
                animate={{ ...at, scale: front ? 1 : 0.3, rotate: TILT[i % 4] * (front ? 0.4 : 2.5), opacity: reduce ? [0, 1] : 1 }}
                transition={{ ...travel, opacity: { duration: 0.3 } }}
              >
                <div inert={!front} className="max-h-[calc(100vh-7rem)] overflow-y-auto">
                  <PieceSheet index={i} className={cn(!front && "shadow-warm")}>
                    {p.content}
                  </PieceSheet>
                </div>
                {!front && (
                  <button
                    type="button"
                    onClick={() => goTo(i)}
                    aria-label={`Show ${p.title}`}
                    className="absolute inset-0 cursor-pointer rounded-sm transition-colors hover:bg-gold/10 focus-visible:outline-[6px] focus-visible:outline-ring"
                  />
                )}
              </motion.div>
            );
          })}

          {/* Which piece is in front, and a hint that scrolling turns the map. */}
          <div className="absolute bottom-4 left-1/2 z-30 flex -translate-x-1/2 items-center gap-3 font-spine text-[10px] uppercase tracking-[0.25em] text-muted-foreground">
            {pieces.map((p, i) => (
              <button
                key={p.key}
                type="button"
                onClick={() => goTo(i)}
                aria-current={i === step ? "step" : undefined}
                className={cn("rounded-full px-2 py-1 transition-colors hover:text-foreground", i === step && "text-coral")}
              >
                {p.title}
              </button>
            ))}
          </div>
          {step === 0 && (
            <p className="absolute bottom-12 left-1/2 z-30 -translate-x-1/2 font-display text-sm italic text-muted-foreground motion-safe:animate-pulse">
              Scroll to turn the map
            </p>
          )}
        </div>
      </section>
    </>
  );
}
