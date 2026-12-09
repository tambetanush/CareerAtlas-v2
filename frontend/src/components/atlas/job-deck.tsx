import { useState, type CSSProperties } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import type { PublicJob } from "@/lib/api";
import { ChestIcon, FlagIcon, InkArrowIcon, ScrollIcon } from "@/components/atlas/map-icons";
import { playSound } from "@/lib/sound";

const DEPTH = 3; // cards visible in the stack

/** One twisted strand of twine: a tan core with dark diagonal twists. */
function Strand({ d, w = 5 }: { d: string; w?: number }) {
  return (
    <>
      <path d={d} stroke="oklch(0.32 0.05 50)" strokeWidth={w + 1.5} />
      <path d={d} stroke="oklch(0.66 0.08 72)" strokeWidth={w} />
      <path d={d} stroke="oklch(0.45 0.07 58)" strokeWidth={w} strokeDasharray="2.2 2.6" strokeLinecap="butt" />
    </>
  );
}

/**
 * Twine looped through the punched hole at the deck's top-right corner and tied
 * off above the cards. Coordinates are in px: the hole sits at (57, 95) and the
 * top card's upper edge at y = 72.
 */
function Rope() {
  return (
    <svg
      viewBox="0 0 120 120"
      aria-hidden="true"
      className="pointer-events-none absolute -right-10 -top-[60px] z-20 h-[120px] w-[120px] drop-shadow-[1px_2px_1.5px_rgba(40,20,5,0.45)]"
    >
      <g fill="none" strokeLinecap="round">
        {/* Back strand: comes up behind the card and shows above its top edge. */}
        <Strand d="M49 72c-1-10 6-20 22-27" />
        {/* Front strand: out of the hole, over the paper, up to the knot. */}
        <Strand d="M57 94c3-8 4-16 6-24 2-11 5-19 9-25" />
        {/* Loose ends. */}
        <Strand d="M76 44c9 3 15 10 17 20 1 6 0 11-2 15" w={4} />
        <Strand d="M76 43c8-4 18-4 25 2 4 3 6 8 6 12" w={4} />
      </g>
      {/* Knot. */}
      <ellipse cx="74" cy="44" rx="7" ry="5.5" fill="oklch(0.6 0.08 70)" stroke="oklch(0.32 0.05 50)" strokeWidth="1.5" />
      <path d="M69 42c3 2 7 2 10 0M70 46c3 1 6 1 9-1" stroke="oklch(0.4 0.06 55)" strokeWidth="1.2" fill="none" />
      {/* The hole, drawn over the strand so the twine looks threaded through it. */}
      <circle cx="57" cy="95" r="4" fill="oklch(0.25 0.04 50)" />
    </svg>
  );
}

// Listings come from Adzuna India, so salaries are in rupees.
const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", notation: "compact", maximumFractionDigits: 1 });

function salary(job: PublicJob) {
  const { salary_min: lo, salary_max: hi } = job;
  if (lo && hi && lo !== hi) return `${inr.format(lo)} – ${inr.format(hi)} a year`;
  if (lo || hi) return `${inr.format((lo || hi)!)} a year`;
  return "Salary not listed";
}

function posted(iso: string | null) {
  if (!iso) return "Posting date not listed";
  const days = Math.round((Date.now() - new Date(iso).getTime()) / 86_400_000);
  if (days <= 0) return "Posted today";
  return `Posted ${new Intl.RelativeTimeFormat(undefined, { numeric: "auto" }).format(-days, "day")}`;
}

/** Each card gets its own tear and a slight resting tilt, so the deck looks hand-stacked. */
const TILTS = [0, 2.6, -2.2, 1.6, -3, 2.1];

/**
 * Live job listings as a small deck tied with rope. The arrow on the bottom-right
 * corner flips the top card over its right edge and brings up the next one.
 */
export function JobDeck({ jobs }: { jobs: PublicJob[] }) {
  // `top` counts up and down without wrapping, so every card gets a fresh key.
  const [top, setTop] = useState(0);
  const [dir, setDir] = useState<1 | -1>(1);
  const reduce = useReducedMotion();
  const n = jobs.length;
  const mod = (i: number, m: number) => ((i % m) + m) % m;
  const step = (d: 1 | -1) => {
    setDir(d);
    setTop((t) => t + d);
    playSound("card");
  };
  const flipped = { rotateY: -110, rotate: 6, opacity: 0 };

  const visible = Array.from({ length: Math.min(DEPTH, n) }, (_, d) => top + d);

  return (
    <div className="relative mx-auto w-[calc(100%-4rem)] max-w-[21rem] pt-3" style={{ perspective: 1100 }}>
      <Rope />
      <div className="relative h-[17.5rem]">
        <AnimatePresence initial={false} custom={dir}>
          {visible
            .slice()
            .reverse() // deepest first, so the top card paints last
            .map((abs) => {
              const depth = abs - top;
              const job = jobs[mod(abs, n)];
              const isTop = depth === 0;
              const tilt = depth === 0 ? 0 : TILTS[mod(abs, TILTS.length)] || 2;
              return (
                <motion.article
                  key={abs}
                  className="paper absolute inset-0 flex flex-col p-5 pr-6"
                  style={{ transformOrigin: "100% 0%", zIndex: DEPTH - depth, "--tear": `url(#atlas-tear-${mod(abs, 6)})` } as CSSProperties}
                  custom={dir}
                  // Going back, the previous card flips back over onto the top of the deck.
                  initial={dir < 0 && isTop && !reduce ? flipped : { opacity: 0, y: depth * 10, x: depth * -7, rotate: tilt }}
                  animate={{ opacity: 1, y: depth * 10, x: depth * -7, rotate: tilt }}
                  variants={{
                    // Forward: the top card flips away. Back: the bottom card just fades out.
                    gone: (d: number) =>
                      d > 0 && !reduce ? { ...flipped, transition: { duration: 0.55, ease: [0.4, 0, 0.6, 1] } } : { opacity: 0 },
                  }}
                  exit="gone"
                  transition={{ duration: reduce ? 0 : 0.35, ease: [0.22, 1, 0.36, 1] }}
                  aria-hidden={!isTop}
                >
                  {/* Punched hole the rope goes through. */}
                  <span
                    aria-hidden="true"
                    className="absolute right-4 top-4 h-3.5 w-3.5 rounded-full bg-[oklch(0.33_0.05_50)] shadow-[inset_0_1px_2px_rgba(0,0,0,0.6),0_0_0_2px_oklch(0.8_0.05_75)]"
                  />
                  {/* Cards underneath are blank paper; only the top one is readable. */}
                  <div className={`flex min-h-0 flex-1 flex-col ${isTop ? "" : "invisible"}`}>
                    <span className="pr-8 font-spine text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                      {job.role_title}
                    </span>
                    <a
                      href={job.apply_url}
                      target="_blank"
                      rel="noreferrer"
                      tabIndex={isTop ? 0 : -1}
                      className="mt-1.5 line-clamp-2 font-display text-xl leading-snug underline-offset-4 hover:text-coral hover:underline"
                    >
                      {job.title}
                    </a>
                    <span className="mt-0.5 truncate font-medium text-foreground/85">{job.company || "Company not listed"}</span>
                    <ul className="mt-2.5 space-y-1 text-sm text-muted-foreground">
                      <li className="flex min-w-0 items-center gap-2">
                        <FlagIcon className="h-4 w-4 shrink-0" />
                        <span className="truncate">{job.location || "Location not listed"}</span>
                      </li>
                      <li className="flex min-w-0 items-center gap-2">
                        <ChestIcon className="h-4 w-4 shrink-0" />
                        <span className="truncate">{salary(job)}</span>
                      </li>
                      <li className="flex min-w-0 items-center gap-2">
                        <ScrollIcon className="h-4 w-4 shrink-0" />
                        <span className="truncate">{posted(job.posted_at)}</span>
                      </li>
                    </ul>
                    <div className="mt-auto flex items-end justify-between pt-2">
                      <span className="font-display text-sm italic text-muted-foreground">
                        {mod(abs, n) + 1} of {n}
                      </span>
                      <a
                        href={job.apply_url}
                        target="_blank"
                        rel="noreferrer"
                        tabIndex={isTop ? 0 : -1}
                        className="font-display text-sm italic text-coral underline-offset-4 hover:underline"
                      >
                        View listing
                      </a>
                      {isTop && n > 1 ? (
                        <span className="-mb-1 -mr-2 flex">
                          <button
                            type="button"
                            onClick={() => step(-1)}
                            aria-label="Previous job listing"
                            className="press grid h-10 w-10 place-items-center rounded-full text-primary transition-colors hover:bg-primary/10 hover:text-coral focus-visible:outline-2 focus-visible:outline-coral"
                          >
                            <InkArrowIcon className="h-6 w-6 -scale-x-100" />
                          </button>
                          <button
                            type="button"
                            onClick={() => step(1)}
                            aria-label="Next job listing"
                            className="press grid h-10 w-10 place-items-center rounded-full text-primary transition-colors hover:bg-primary/10 hover:text-coral focus-visible:outline-2 focus-visible:outline-coral"
                          >
                            <InkArrowIcon className="h-6 w-6" />
                          </button>
                        </span>
                      ) : (
                        <span className="w-8" />
                      )}
                    </div>
                  </div>
                </motion.article>
              );
            })}
        </AnimatePresence>
      </div>
    </div>
  );
}
