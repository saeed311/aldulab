// garment-3d.js — depth for the garment icons on precise pointers (v17):
// the art tilts toward the cursor in a shallow 3D plane with a soft colored
// shadow behind it, so the flat SVG reads as a physical cut-out. Pure CSS
// vars + rAF; hover-capable pointers only; reduced motion = off.
// Touch devices keep the existing press-scale feedback.

const REDUCED = () => typeof matchMedia === 'function'
  && matchMedia('(prefers-reduced-motion: reduce)').matches;
const FINE = () => typeof matchMedia === 'function'
  && matchMedia('(hover: hover) and (pointer: fine)').matches;

const MAX_X = 13; // deg, top/bottom tilt is halved for restraint
const MAX_Y = 16;

let active = null;
let frame = 0;

function reset(el) {
  if (!el) return;
  el.classList.remove('is-tilting');
  el.style.removeProperty('--tilt-x');
  el.style.removeProperty('--tilt-y');
}

// .garment-art is pointer-events:none (tap integrity), so the hover event
// lands on its host (tile / tray / item photo / preview) — resolve the art
// from the container, not just closest() from the target.
const HOSTS = '.tile, .tile-tray, .tile-photo, .piece-tray, .item-photo, .picker-preview, .pattern-preview';

function artFrom(target) {
  return target?.closest?.('.garment-art')
    || target?.closest?.(HOSTS)?.querySelector?.('.garment-art')
    || null;
}

function onMove(e) {
  const el = artFrom(e.target);
  if (el !== active) {
    reset(active);
    active = el;
  }
  if (!el || frame) return;
  frame = requestAnimationFrame(() => {
    frame = 0;
    if (!active) return;
    const r = active.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const px = (e.clientX - r.left) / r.width - 0.5;
    const py = (e.clientY - r.top) / r.height - 0.5;
    active.style.setProperty('--tilt-x', `${(-py * MAX_X).toFixed(1)}deg`);
    active.style.setProperty('--tilt-y', `${(px * MAX_Y).toFixed(1)}deg`);
    active.classList.add('is-tilting');
  });
}

export function initGarmentTilt() {
  if (REDUCED() || !FINE()) return () => {};
  const leave = () => { reset(active); active = null; };
  document.addEventListener('pointermove', onMove, { passive: true });
  document.addEventListener('pointerleave', leave, { passive: true });
  return () => {
    document.removeEventListener('pointermove', onMove);
    document.removeEventListener('pointerleave', leave);
    leave();
  };
}
