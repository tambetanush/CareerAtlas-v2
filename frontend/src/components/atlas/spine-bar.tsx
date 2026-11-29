import { Volume2, VolumeX } from "lucide-react";
import { setSoundOn, useSoundOn } from "@/lib/sound";
import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { cn } from "@/lib/utils";
import { CompassLogo } from "@/components/atlas/compass-logo";
import { QuillIcon } from "@/components/atlas/map-icons";

/** A raised band across the spine, like the ridges on a leather-bound book. */
export function SpineBand({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "h-11 w-2.5 shrink-0 rounded-[2px] bg-gradient-to-r from-black/45 via-white/15 to-black/45 shadow-[0_0_6px_rgba(0,0,0,0.45)]",
        className,
      )}
    />
  );
}

/** Gilt text button/link styling for anything sitting on the spine. */
export const giltAction =
  "gilt whitespace-nowrap rounded-[2px] px-2.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.12em] transition-colors sm:text-[12px] sm:tracking-[0.18em] lg:px-3.5";

/**
 * The top navbar on every page: a leather book spine between gilt rules, with the
 * compass logo, the name in gold, and a quill tucked in beside it.
 * `children` sit on the right; `below` is an extra row (the mobile nav).
 */
export function SpineBar({ children, below }: { children?: ReactNode; below?: ReactNode }) {
  return (
    <header className="leather spine sticky top-0 z-30">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link to="/" className="group flex shrink-0 items-center gap-2.5 text-gold">
          <CompassLogo className="h-10 w-10" />
          <span className="gilt text-lg font-bold tracking-[0.12em]">CareerAtlas</span>
          <QuillIcon className="-ml-1 hidden h-8 w-8 -rotate-6 text-gold drop-shadow-[0_1px_0_rgba(0,0,0,0.7)] transition-transform duration-300 group-hover:-rotate-12 sm:block" />
        </Link>
        <div className="flex min-w-0 items-center gap-1">
          {children}
          <SoundToggle />
        </div>
      </div>
      {below}
    </header>
  );
}

/** Sound effects on/off, muted until the visitor turns them on. */
function SoundToggle() {
  const on = useSoundOn();
  return (
    <button
      type="button"
      onClick={() => setSoundOn(!on)}
      aria-pressed={on}
      aria-label={on ? "Mute sound effects" : "Turn on sound effects"}
      title={on ? "Sound on" : "Sound off"}
      className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-gold opacity-75 transition-opacity hover:bg-white/5 hover:opacity-100 focus-visible:outline-2 focus-visible:outline-gold"
    >
      {on ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
    </button>
  );
}
