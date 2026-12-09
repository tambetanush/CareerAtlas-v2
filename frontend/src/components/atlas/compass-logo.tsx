import { cn } from "@/lib/utils";

/**
 * CareerAtlas mark: an eight-point compass rose whose north point ends in a
 * red X, "your destination". Ink parts use currentColor so it works on paper
 * (brown) and on the leather spine (gold).
 */
export function CompassLogo({ className, title = "CareerAtlas" }: { className?: string; title?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={cn("h-9 w-9", className)} role="img" aria-label={title}>
      <circle cx="32" cy="34" r="22" fill="none" stroke="currentColor" strokeWidth="1.2" opacity="0.7" />
      <circle cx="32" cy="34" r="18.5" fill="none" stroke="currentColor" strokeWidth="0.6" strokeDasharray="1 2.2" opacity="0.7" />

      {/* Diagonal points, behind */}
      <g fill="currentColor" opacity="0.55">
        <path d="M32 34 L45 21 L35 33 Z" />
        <path d="M32 34 L45 47 L33 35 Z" />
        <path d="M32 34 L19 47 L29 35 Z" />
        <path d="M32 34 L19 21 L31 33 Z" />
      </g>

      {/* Cardinal points: each split into a filled and an open half, the classic rose */}
      <g stroke="currentColor" strokeWidth="0.9" strokeLinejoin="round">
        <path d="M32 34 L32 11 L28.5 30.5 Z" fill="currentColor" />
        <path d="M32 34 L32 11 L35.5 30.5 Z" fill="none" />
        <path d="M32 34 L55 34 L35.5 30.5 Z" fill="currentColor" />
        <path d="M32 34 L55 34 L35.5 37.5 Z" fill="none" />
        <path d="M32 34 L32 57 L35.5 37.5 Z" fill="currentColor" />
        <path d="M32 34 L32 57 L28.5 37.5 Z" fill="none" />
        <path d="M32 34 L9 34 L28.5 37.5 Z" fill="currentColor" />
        <path d="M32 34 L9 34 L28.5 30.5 Z" fill="none" />
      </g>
      <circle cx="32" cy="34" r="2" fill="currentColor" />

      {/* The X past the north point */}
      <g stroke="var(--color-coral)" strokeWidth="3.2" strokeLinecap="round">
        <path d="M27.5 2.5 L36.5 9.5" />
        <path d="M36.5 2.5 L27.5 9.5" />
      </g>
    </svg>
  );
}
