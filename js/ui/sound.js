/* «الدولاب» v11 sound: tiny self-hosted synth, OPT-IN (default off).
   Technique adapted from ZzFX by Frank Force (MIT License,
   https://github.com/KilledByAPixel/ZzFX) — a few oscillator/noise
   parameters rendered through WebAudio; no audio files, works offline.
   Only two sounds: a subtle tick (nav/press) and a soft success.
   Volume is deliberately low. Nothing plays unless the user turned
   sound on in settings (store.settings.sound === true). */

let ctx = null;
let enabled = false;

export function setSoundEnabled(on) {
  enabled = on === true;
  if (!enabled && ctx?.state === 'running') ctx.suspend().catch(() => {});
}
export const soundEnabled = () => enabled;

function audio() {
  if (!enabled) return null;
  try {
    ctx ??= new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  } catch { return null; }
}

/* ZzFX-style one-shot: osc -> gain envelope -> destination.
   params: [volume, freq, attack, sustain, release, type, slide] */
function zzfx([volume = .12, freq = 880, attack = .002, sustain = .03,
  release = .06, type = 'sine', slide = 0] = {}) {
  const ac = audio();
  if (!ac) return;
  const t = ac.currentTime;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slide) {
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(40, freq + slide), t + attack + sustain + release);
  }
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(volume, t + attack);
  gain.gain.setValueAtTime(volume, t + attack + sustain);
  gain.gain.exponentialRampToValueAtTime(.0001, t + attack + sustain + release);
  osc.connect(gain).connect(ac.destination);
  osc.start(t);
  osc.stop(t + attack + sustain + release + .02);
}

/** Subtle tick for nav / press confirmation. */
export function tick() {
  zzfx([.06, 1180, .001, .015, .045, 'sine', -260]);
}

/** Soft two-note success (wore it, saved). */
export function success() {
  zzfx([.09, 784, .003, .05, .09, 'sine', 0]);
  setTimeout(() => zzfx([.09, 1175, .003, .06, .12, 'sine', 0]), 85);
}
