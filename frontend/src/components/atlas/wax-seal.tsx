import { motion, useReducedMotion } from "motion/react";
import { CompassLogo } from "@/components/atlas/compass-logo";
import { cn } from "@/lib/utils";

/**
 * A red wax seal pressed with the compass rose. It drops in with a little
 * squash when it first appears, unless `still` (or reduced motion).
 */
export function WaxSeal({ size = "md", label, still }: { size?: "sm" | "md" | "lg"; label?: string; still?: boolean }) {
  const reduce = useReducedMotion();
  const dim = { sm: "h-8 w-8", md: "h-16 w-16", lg: "h-20 w-20" }[size];
  return (
    <motion.span
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={cn("relative grid shrink-0 place-items-center", dim)}
      initial={still || reduce ? false : { scale: 1.8, opacity: 0, rotate: -20 }}
      animate={{ scale: 1, opacity: 1, rotate: 0 }}
      transition={{ type: "spring", stiffness: 380, damping: 18 }}
    >
      {/* Blobby wax: the outline is wobbled so it isn't a perfect disc. */}
      <span
        aria-hidden
        className="absolute inset-0 rounded-full bg-coral shadow-[inset_0_-3px_6px_rgba(0,0,0,0.35),inset_0_2px_3px_rgba(255,255,255,0.25),0_2px_4px_rgba(0,0,0,0.3)] [filter:url(#atlas-sketch)]"
      />
      <span aria-hidden className="absolute inset-[16%] rounded-full border border-black/25 shadow-[inset_0_1px_2px_rgba(0,0,0,0.35)]" />
      <CompassLogo className="relative h-[62%] w-[62%] text-coral-foreground/85" title="" />
    </motion.span>
  );
}
