/**
 * Faint treasure map drawn behind the hero text: a brown dashed trail with a
 * coastline and river, black landmarks (camp, mountains, palm, milestones) and a
 * red flag and X at the end. Lines are drawn twice, slightly off, and run through
 * #atlas-sketch so the whole thing looks hand-inked. Decorative only.
 */
const BROWN = "oklch(0.45 0.08 55)";
const INK = "oklch(0.2 0.02 50)";
const RED = "var(--color-coral)";

export function HeroMap({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 1000 440"
      preserveAspectRatio="xMidYMid meet"
      aria-hidden="true"
      focusable="false"
      className={`pointer-events-none select-none ${className}`}
    >
      <g filter="url(#atlas-sketch)" fill="none" strokeLinecap="round" strokeLinejoin="round">
        {/* Coastline with hatched shallows, brown. */}
        <path d="M-10 70c30 6 52-4 80-14 26-8 46-4 70 4 24 9 40 26 64 32 22 5 42-4 58-15 18-12 40-24 70-26" stroke={BROWN} strokeWidth="2.2" />
        <path d="M-6 76c28 4 50-6 78-15 27-7 44-2 69 6" stroke={BROWN} strokeWidth="1.1" opacity="0.6" />
        <path d="M40 90l8-9M70 84l9-10M100 80l7-9M160 96l6-10M210 106l5-10M260 102l4-10" stroke={BROWN} strokeWidth="1.2" opacity="0.7" />

        {/* River, brown, two uneven banks. */}
        <path d="M722 450c-6-24 10-44 16-66 6-20 0-38-10-52-12-16-30-28-33-48-2-14 6-26 18-36 12-10 22-26 20-44" stroke={BROWN} strokeWidth="2" />
        <path d="M736 450c-5-22 9-42 14-62 6-22 0-40-11-55" stroke={BROWN} strokeWidth="1.2" opacity="0.6" />

        {/* The trail: hand-spaced dashes. */}
        <path
          d="M70 390c22-6 44-18 64-32 26-18 52-34 86-32 30 2 48 18 58 40 12 26 20 52 52 60 30 8 60 0 82-20 22-20 34-52 56-76 20-22 44-30 72-26 26 4 48 12 72 2 24-10 40-30 46-54 6-26 0-50 18-72 18-22 48-30 74-36 24-6 48-14 64-30"
          stroke={BROWN}
          strokeWidth="3.4"
          strokeDasharray="5 12 7 10 4 13"
        />

        {/* Camp: a tent, sketched twice. */}
        <g stroke={INK} strokeWidth="2.4">
          <path d="M46 403c8-12 15-23 23-35 8 12 15 23 24 35" />
          <path d="M44 404c16 1 32 0 50-1" />
          <path d="M69 368c1 11 0 23 1 35M62 403c3-4 5-9 8-13 2 4 5 9 7 13" strokeWidth="1.6" />
          <path d="M67 366l4-6" strokeWidth="1.6" />
        </g>

        {/* Mountains, uneven peaks with hatching. */}
        <g stroke={INK} strokeWidth="2.2">
          <path d="M232 263c9-16 20-34 34-53 9 16 19 33 31 51" />
          <path d="M279 262c8-13 18-27 29-41 8 13 16 27 25 42" />
          <path d="M258 224c-3 6-6 11-8 17M263 232c-3 5-5 9-6 14M269 238c-2 5-3 8-4 12M302 234c-3 5-5 9-6 14M306 243c-2 4-3 7-4 11" strokeWidth="1.3" />
          <path d="M226 265c30 2 70 1 112-1" strokeWidth="1.4" />
        </g>

        {/* Milestones: uneven inked rings with a dot. */}
        <g stroke={INK} strokeWidth="2.2">
          <path d="M244 331c-1-6 4-10 9-10 6 0 9 5 8 10-1 6-6 8-10 8-4-1-7-3-7-8z" />
          <path d="M392 426c-1-6 4-10 9-10 6 0 9 5 8 10-1 6-6 8-10 8-4-1-7-3-7-8z" />
          <path d="M558 304c-1-6 4-10 9-10 6 0 9 5 8 10-1 6-6 8-10 8-4-1-7-3-7-8z" />
        </g>
        <g fill={INK} stroke="none">
          <circle cx="252" cy="330" r="2.6" />
          <circle cx="400" cy="425" r="2.6" />
          <circle cx="566" cy="303" r="2.6" />
        </g>

        {/* Palm on a little island. */}
        <g stroke={INK} strokeWidth="2.2">
          <path d="M610 202c3-10 5-22 3-34-1-8-3-13-6-18" />
          <path d="M607 150c-8-6-18-7-27-3-5 2-8 6-10 10M607 150c6-8 16-11 26-9 6 1 10 4 13 8M607 150c-2-8-8-14-17-16-4-1-7 0-10 1M607 150c7-3 16-1 21 5 3 3 4 6 5 9" />
          <path d="M610 166c3 1 5 0 6-2M609 182c3 1 5 0 6-2" strokeWidth="1.3" />
          <path d="M582 204c8-4 18-6 28-5 10 0 18 2 24 6" stroke={BROWN} strokeWidth="1.8" />
        </g>

        {/* Flag on the last milestone, then the X. */}
        <path d="M800 201c-1-15 1-31 0-47" stroke={INK} strokeWidth="2.6" />
        <path d="M801 156c6-3 12-2 17 0 5 1 10 0 14-2-2 4-3 9-3 14-5 2-10 2-15 0-5-1-9-1-13 2" fill={RED} fillOpacity="0.8" stroke={RED} strokeWidth="2" />
        <g stroke={RED} strokeWidth="6">
          <path d="M914 34c12 11 26 24 40 37" />
          <path d="M955 31c-13 13-27 27-40 42" />
        </g>
        <path d="M918 32c11 12 24 24 37 36" stroke={RED} strokeWidth="2" opacity="0.6" />

        {/* Small compass rose, bottom right, drawn freehand. */}
        <g stroke={INK} strokeWidth="1.6" transform="translate(905 360)">
          <path d="M-29 2c-1-16 13-30 30-30 16 0 29 13 29 30-1 16-14 28-30 28-15 0-28-12-29-28z" strokeDasharray="2 4" />
          <path d="M1-43c2 12 4 24 6 35-3 3-5 6-7 8-2-3-4-5-7-8 2-12 5-24 8-35z" fill={INK} />
          <path d="M0 43c2-12 4-24 7-35M0 43c-2-12-4-24-7-35M-43 0c12-2 24-4 35-7M-43 0c12 2 24 4 35 7M43 0c-12-2-24-4-35-7M43 0c-12 2-24 4-35 7" />
          <path d="M-4-52l1-7 5 7 1-7" strokeWidth="1.4" />
        </g>
      </g>
    </svg>
  );
}
