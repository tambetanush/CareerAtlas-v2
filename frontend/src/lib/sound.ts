import { useSyncExternalStore } from "react";

/**
 * Small synthesized sound effects (no audio files): a page turn, a card snap
 * and a compass click. Muted by default; the choice is remembered per browser.
 */
export type SoundKind = "page" | "card" | "click";

const KEY = "atlas-sound";
const listeners = new Set<() => void>();
let on = (() => {
  try {
    return typeof window !== "undefined" && window.localStorage.getItem(KEY) === "on";
  } catch {
    return false;
  }
})();

export function setSoundOn(next: boolean) {
  on = next;
  try {
    window.localStorage.setItem(KEY, next ? "on" : "off");
  } catch {
    /* private mode: the choice just isn't remembered */
  }
  listeners.forEach((l) => l());
  if (next) playSound("click");
}

export function useSoundOn() {
  return useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => on,
    () => false,
  );
}

let ctx: AudioContext | null = null;

/** A burst of filtered noise: the base of rustling paper. */
function noise(ac: AudioContext, at: number, dur: number, from: number, to: number, gain: number, q = 0.8) {
  const len = Math.ceil(ac.sampleRate * dur);
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (0.6 + 0.4 * Math.random());
  const src = ac.createBufferSource();
  src.buffer = buf;
  const f = ac.createBiquadFilter();
  f.type = "bandpass";
  f.Q.value = q;
  f.frequency.setValueAtTime(from, at);
  f.frequency.exponentialRampToValueAtTime(to, at + dur);
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(gain, at + dur * 0.25);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  src.connect(f).connect(g).connect(ac.destination);
  src.start(at);
  src.stop(at + dur);
}

function tick(ac: AudioContext, at: number, freq: number, gain: number) {
  const o = ac.createOscillator();
  o.type = "triangle";
  o.frequency.setValueAtTime(freq, at);
  const g = ac.createGain();
  g.gain.setValueAtTime(gain, at);
  g.gain.exponentialRampToValueAtTime(0.0001, at + 0.04);
  o.connect(g).connect(ac.destination);
  o.start(at);
  o.stop(at + 0.05);
}

export function playSound(kind: SoundKind) {
  if (!on || typeof window === "undefined") return;
  // Browsers block audio until a click/key; scroll-triggered sounds before that would queue up and burst.
  if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === "suspended") void ctx.resume();
    const t = ctx.currentTime + 0.01;
    if (kind === "page") {
      noise(ctx, t, 0.38, 700, 3200, 0.22);
      noise(ctx, t + 0.22, 0.12, 2500, 1200, 0.1, 1.5);
    } else if (kind === "card") {
      noise(ctx, t, 0.09, 3500, 1800, 0.25, 1.2);
      tick(ctx, t + 0.02, 220, 0.12);
    } else {
      tick(ctx, t, 1900, 0.08);
      tick(ctx, t + 0.05, 1300, 0.06);
    }
  } catch {
    /* no audio support: stay silent */
  }
}
