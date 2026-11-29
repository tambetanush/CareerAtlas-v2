import type { SVGProps } from "react";

/**
 * Hand-drawn treasure-map icons. Lines are deliberately a little uneven and the
 * #atlas-ink filter adds a quill wobble. They draw in currentColor; parts that are
 * always wax-red (the X, a flag) use --color-coral.
 */
type IconProps = SVGProps<SVGSVGElement> & { className?: string };

function Ink({ children, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...props}
    >
      <g filter="url(#atlas-ink)">{children}</g>
    </svg>
  );
}

const RED = "var(--color-coral)";

/** Rolled parchment scroll — the resume. */
export function ScrollIcon(props: IconProps) {
  return (
    <Ink {...props}>
      <path d="M6.2 4.3c3.9-.4 8.1-.2 12 .1 1.3.1 1.9 1.1 1.8 2.1-.1 1-.9 1.7-2 1.6" />
      <path d="M6.2 4.3C4.8 4.4 4 5.4 4.1 6.5c.1 1 1 1.6 2 1.5" />
      <path d="M6.3 4.4c.6 3.6.4 9.3.1 13.6" />
      <path d="M18 8.1c.2 3.4.1 7-.2 10.1" />
      <path d="M6.4 18c3.8.3 8.1.4 12.2.1 1.1-.1 1.8.8 1.7 1.7-.1 1-1 1.6-2 1.5-3.9-.2-8-.3-11.9-.2-1.1 0-1.9-.8-1.8-1.7.1-.9.9-1.5 1.8-1.4" />
      <path d="M8.8 9.2c2.1-.1 4.3 0 6.6.1M8.7 11.9c2.4 0 4.6.1 6.3 0M8.9 14.6c1.6-.1 3 0 4.4.1" strokeWidth={1.2} />
    </Ink>
  );
}

/** X marks the spot, with a dashed trail leading in — the target role. */
export function XMarkIcon(props: IconProps) {
  return (
    <Ink {...props}>
      <path d="M2.8 20.5c2.2-.6 3.6-2.4 5.3-3.4 1.6-1 3.1-.6 4.3-1.9" strokeDasharray="1.6 2.2" strokeWidth={1.3} />
      <path d="M13.6 4.4c2.1 2.5 4.6 5.4 7 7.9" stroke={RED} strokeWidth={2.4} />
      <path d="M20.3 4.2c-2.4 2.3-4.9 5.2-6.9 8.1" stroke={RED} strokeWidth={2.4} />
    </Ink>
  );
}

/** Folded map with a trail on it — the roadmap. */
export function FoldedMapIcon(props: IconProps) {
  return (
    <Ink {...props}>
      <path d="M3.2 6.1l5.6-2.3 6.3 2.4 5.7-2.2.1 13.9-5.8 2.4-6.2-2.5-5.6 2.3z" />
      <path d="M8.8 3.9l.2 13.9M15.1 6.3l-.1 13.8" strokeWidth={1.1} />
      <path d="M5 14.3c1.2-1.6 2.9-1.4 4.4-2.5 1.6-1.2 2.4-3.1 4.6-3.3" strokeDasharray="1.2 1.8" strokeWidth={1.1} />
      <path d="M16.7 9.3l2 2M18.7 9.3l-2 2" stroke={RED} strokeWidth={1.6} />
    </Ink>
  );
}

/** Treasure chest — jobs. */
export function ChestIcon(props: IconProps) {
  return (
    <Ink {...props}>
      <path d="M3.3 10.6c-.2-3.3 1.8-5.6 4.9-5.8 2.5-.2 5.2-.2 7.8 0 3 .2 4.9 2.4 4.7 5.7" />
      <path d="M3.3 10.6c5.8-.3 11.6-.3 17.4-.1l-.3 9c-5.6.4-11.1.4-16.7.1z" />
      <path d="M7.9 4.9c-1.1 1.7-1.3 3.6-1.1 5.6M16.1 5c1.1 1.6 1.3 3.5 1.1 5.5" strokeWidth={1.1} />
      <path d="M10.5 11.9h3.1v3.3h-3.1z" />
      <path d="M12 13.1v1" strokeWidth={1.2} />
    </Ink>
  );
}

/** Quill feather — friendly, hand-written guidance. */
export function QuillIcon(props: IconProps) {
  return (
    <Ink {...props}>
      <path d="M20.6 3.3c-6.3.6-11.2 4.4-13.3 11.2l2.3.1c.5-1.2 1.2-2 2.2-2.6-.8 1.4-1.2 2.4-1.3 3.4 5.4-.8 8.9-5.9 10.1-12.1z" />
      <path d="M17.4 6.4c-3.5 2.6-7 6.5-9.9 11" strokeWidth={1.1} />
      <path d="M7.5 17.4c-.9 1.3-1.8 2.3-3.4 3.3" />
      <path d="M3.5 21c1.3.1 2.6-.2 3.8-.6" stroke={RED} strokeWidth={1.2} />
    </Ink>
  );
}

/** Small pennant flag on a pole — a place on the map. */
export function FlagIcon(props: IconProps) {
  return (
    <Ink {...props}>
      <path d="M6.2 21.2c.1-5.8 0-11.8-.3-17.6" />
      <path d="M6 4.1c3.6-.9 6.1 1.3 9.3.7 1.3-.2 2.4-.7 3.4-1.2-.6 2.6-.7 4.8-.2 7.1-3.6 1.6-6.4-.5-9.6-.2-1 .1-2 .4-2.8.8" fill={RED} fillOpacity={0.85} stroke={RED} />
      <path d="M3.5 21.1c1.9-.3 3.8-.3 5.6 0" />
    </Ink>
  );
}

/** Inked arrow with a little flourish. */
export function InkArrowIcon(props: IconProps) {
  return (
    <Ink {...props}>
      <path d="M3.4 12.6c4.6-.7 9.9-.9 16.2-.6" />
      <path d="M14.8 7.3c1.6 1.8 3.2 3.4 5 4.7-1.9 1.2-3.5 2.8-5 4.8" />
      <path d="M3.4 12.6c-.4-.9-.3-1.7.4-2.3" strokeWidth={1.1} />
    </Ink>
  );
}

/** Burnt hole in the paper, charred edge — skill gaps. */
export function BurntHoleIcon(props: IconProps) {
  return (
    <Ink {...props}>
      <path d="M12.2 4.1c1.6.9 2.4-.4 3.9.6 1.2.8.6 2.2 1.9 3 1.3.9 2.6.6 2.7 2.2.1 1.5-1.3 1.9-1 3.4.3 1.6 1.4 2.4.4 3.7-1 1.2-2.3.4-3.6 1.4-1.2.9-1 2.5-2.6 2.7-1.6.2-2-1.2-3.6-1.3-1.5-.1-2.5 1-3.7.1-1.2-.9-.4-2.2-1.2-3.4-.8-1.3-2.4-1.6-2.3-3.1.1-1.5 1.7-1.6 2-3.1.3-1.6-.6-2.7.6-3.8 1.2-1 2.4 0 3.8-.7 1.4-.7 1.3-2.4 2.7-1.7z" />
      <path d="M12 7.6c1.2.5 2.1-.1 3.1.8.9.9.2 1.9 1 3 .7 1 1.6 1.4 1.1 2.6-.6 1.1-1.6.6-2.6 1.3-1 .8-.9 1.9-2.2 2-1.3 0-1.5-1-2.7-1.2-1.2-.2-2.2.4-2.8-.6-.6-1 .4-1.7.1-2.8-.3-1.1-1.4-1.6-.9-2.7.5-1 1.6-.7 2.5-1.4.9-.7.9-2 2-1.9.5 0 .7.5 1.4.9z" fill="currentColor" fillOpacity={0.85} strokeWidth={1.1} />
      <path d="M16.9 5.6c.3-.5.7-.8 1.2-.9M5.4 8.2c-.4-.4-.6-.9-.6-1.4M19.6 17c.5.1.9.4 1.1.8" stroke={RED} strokeWidth={1.1} />
    </Ink>
  );
}

/** Open logbook with ruled pages — the GitHub projects. */
export function LogbookIcon(props: IconProps) {
  return (
    <Ink {...props}>
      <path d="M12 6.4c-2.6-1.8-5.7-2.3-8.8-1.6.2 4.4.1 8.9-.1 13.3 3.2-.6 6.2-.1 8.9 1.6" />
      <path d="M12 6.4c2.6-1.8 5.7-2.3 8.8-1.6-.2 4.4-.1 8.9.1 13.3-3.2-.6-6.2-.1-8.9 1.6" />
      <path d="M12 6.4c.1 4.4 0 8.9 0 13.3" />
      <path d="M5.3 8.6c1.4-.2 2.9 0 4.4.5M5.3 11.4c1.5-.2 2.9 0 4.3.5M5.2 14.2c1.3-.2 2.6 0 3.8.4M14.3 9.1c1.5-.5 3-.7 4.4-.5M14.4 11.9c1.4-.5 2.8-.7 4.3-.5" strokeWidth={1.1} />
      <path d="M16.6 13.5v4.3l1-.9 1 .9v-4.4" stroke={RED} strokeWidth={1.2} />
    </Ink>
  );
}
