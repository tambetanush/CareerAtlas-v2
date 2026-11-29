/**
 * Shared SVG filters, mounted once in the root layout.
 * - #atlas-tear-0..5: torn, uneven paper edges, each a different tear. `.paper`
 *   cycles through them by sibling position (see styles.css); set `--tear` to pick one.
 * - #atlas-ink: a slight wobble so small line icons look drawn with a quill.
 * - #atlas-sketch: a stronger wobble for large illustrations.
 */
const TEARS = [
  { wave: 0.022, fibre: 0.18, seed: 11, scale: 16 },
  { wave: 0.028, fibre: 0.15, seed: 23, scale: 18 },
  { wave: 0.018, fibre: 0.21, seed: 37, scale: 14 },
  { wave: 0.032, fibre: 0.17, seed: 52, scale: 17 },
  { wave: 0.025, fibre: 0.23, seed: 68, scale: 15 },
  { wave: 0.02, fibre: 0.16, seed: 81, scale: 19 },
];

export function PaperDefs() {
  return (
    <svg width="0" height="0" aria-hidden="true" focusable="false" style={{ position: "absolute" }}>
      <defs>
        {TEARS.map((t, i) => (
          <filter key={i} id={`atlas-tear-${i}`} x="-6%" y="-6%" width="112%" height="112%">
            {/* Low frequency = wavy outline; high frequency = small torn fibres. */}
            <feTurbulence type="fractalNoise" baseFrequency={t.wave} numOctaves="2" seed={t.seed} result="wave" />
            <feTurbulence type="turbulence" baseFrequency={t.fibre} numOctaves="3" seed={t.seed + 5} result="fibre" />
            <feDisplacementMap in="SourceGraphic" in2="wave" scale={t.scale} xChannelSelector="R" yChannelSelector="G" result="wavy" />
            <feDisplacementMap in="wavy" in2="fibre" scale="7" xChannelSelector="G" yChannelSelector="R" />
          </filter>
        ))}
        {/* Old book paper: straight-cut, but the edge is slightly ragged. */}
        <filter id="atlas-rough" x="-3%" y="-3%" width="106%" height="106%">
          <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="14" result="wave" />
          <feTurbulence type="turbulence" baseFrequency="0.25" numOctaves="2" seed="19" result="fibre" />
          <feDisplacementMap in="SourceGraphic" in2="wave" scale="4" xChannelSelector="R" yChannelSelector="G" result="wavy" />
          <feDisplacementMap in="wavy" in2="fibre" scale="2.5" xChannelSelector="G" yChannelSelector="R" />
        </filter>
        {/* A worn cover: the outline bows gently, as old bindings do. */}
        <filter id="atlas-worn" x="-3%" y="-3%" width="106%" height="106%">
          <feTurbulence type="fractalNoise" baseFrequency="0.006" numOctaves="2" seed="31" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="9" xChannelSelector="R" yChannelSelector="G" />
        </filter>
        {/* A hole burnt through the paper: jagged, blotchy outline. */}
        <filter id="atlas-burn" x="-20%" y="-20%" width="140%" height="140%">
          <feTurbulence type="fractalNoise" baseFrequency="0.045" numOctaves="3" seed="44" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="14" xChannelSelector="R" yChannelSelector="G" />
        </filter>
        <filter id="atlas-ink" x="-10%" y="-10%" width="120%" height="120%">
          <feTurbulence type="fractalNoise" baseFrequency="0.06" numOctaves="2" seed="3" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="1.6" xChannelSelector="R" yChannelSelector="G" />
        </filter>
        <filter id="atlas-sketch" x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="3" seed="9" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="7" xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </defs>
    </svg>
  );
}
