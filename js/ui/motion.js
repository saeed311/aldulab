/* «الدولاب» v11 motion system. Tokens mirror css/tokens.css.
   Professional, not silly: transform/opacity only, interruptible,
   exit = 65% of enter, no bounce/wobble. Route transitions use the
   View Transitions API when available (CSS in base.css keyed by
   html[data-route]); WAAPI enter animation is the fallback.
   Reduced motion: gentle opacity-only, feedback kept. */

export const DUR = {
  press: 120, state: 220, overlay: 320, focal: 520,
  routeTab: 180, routePush: 260, nav: 260,
  sheetIn: 340, sheetOut: 220, toastIn: 220, toastOut: 160,
};
export const EASE = {
  out: 'cubic-bezier(.16, 1, .3, 1)',
  in: 'cubic-bezier(.7, 0, .84, 0)',
  sheet: 'cubic-bezier(.32, .72, 0, 1)',
};

const mq = typeof matchMedia === 'function'
  ? matchMedia('(prefers-reduced-motion: reduce)') : null;
export const reducedMotion = () => Boolean(mq?.matches);

/** Route kind from previous -> next screen (tab crossfade, push, pop). */
export function routeKind(prev, next, tabScreens) {
  if (!prev || prev === next) return 'none';
  const prevTab = tabScreens.includes(prev);
  const nextTab = tabScreens.includes(next);
  if (prevTab && nextTab) return 'tab';
  if (prevTab && !nextTab) return 'push';
  if (!prevTab && nextTab) return 'pop';
  return 'push';
}

/**
 * Run a route DOM update with transition. `update` may be async.
 * kind: 'tab' | 'push' | 'pop' | 'none'. RTL: push enters from
 * inline-end (left), pop reverses — encoded in base.css keyframes
 * and in the WAAPI fallback below.
 */
export async function routeTransition(kind, update, rootEl) {
  /* rootEl may be a getter: main.js swaps #screen-root for a fresh node
     inside update(), so the element has to be resolved AFTER the update —
     animating the pre-update node hit a detached element (hard cut). */
  const resolve = () => (typeof rootEl === 'function' ? rootEl() : rootEl);
  if (kind === 'none' || reducedMotion()) {
    const reduced = kind !== 'none' && reducedMotion();
    await update();
    const el = resolve();
    if (reduced && el?.animate) {
      el.animate([{ opacity: 0 }, { opacity: 1 }],
        { duration: 140, easing: 'ease-out' });
    }
    return;
  }
  if (typeof document !== 'undefined' && document.startViewTransition) {
    document.documentElement.dataset.route = kind;
    try {
      const vt = document.startViewTransition(async () => { await update(); });
      /* v15: rapid taps start a second transition while the first is still
         running; the browser then rejects vt.ready with "Transition was
         skipped". Only vt.finished was handled, so the rejection surfaced as
         a page error. Handle both. */
      vt.ready?.catch?.(() => {});
      await vt.finished.catch(() => {});
    } catch {
      /* update already ran inside the transition callback */
    } finally {
      delete document.documentElement.dataset.route;
    }
    return;
  }
  await update();
  enterFallback(kind, resolve());
}

function enterFallback(kind, el) {
  if (!el?.animate) return;
  const frames = kind === 'tab'
    ? [{ opacity: 0 }, { opacity: 1 }]
    : kind === 'push'
      ? [{ opacity: 0, transform: 'translateX(-28px)' },
         { opacity: 1, transform: 'translateX(0)' }]
      : [{ opacity: 0, transform: 'translateX(18px)' },
         { opacity: 1, transform: 'translateX(0)' }];
  el.animate(frames, {
    duration: kind === 'tab' ? DUR.routeTab : DUR.routePush,
    easing: EASE.out,
  });
}

/**
 * Cap stagger delays: sets --i on the first `cap` children matching
 * `selector` (CSS .stagger/.grid-stagger/.reveal-item consume it).
 * First mount only — callers must not re-run on filter changes
 * (filter = .fade-swap FLIP-lite fade instead).
 */
export function stagger(container, selector = ':scope > *', cap = 8) {
  if (!container) return;
  [...container.querySelectorAll(selector)].slice(0, cap)
    .forEach((el, i) => el.style.setProperty('--i', String(i)));
}

/** Swap one piece: crossfade + slide in inline direction (RTL: from left). */
export function swapPiece(el) {
  if (!el?.animate) return;
  if (reducedMotion()) {
    el.animate([{ opacity: 0 }, { opacity: 1 }],
      { duration: 140, easing: 'ease-out' });
    return;
  }
  el.animate(
    [{ opacity: 0, transform: 'translateX(-14px)' },
     { opacity: 1, transform: 'translateX(0)' }],
    { duration: DUR.state, easing: EASE.out });
}

/** Animate an overlay out, then remove it. Resolves after removal. */
export function exitOverlay(el, closingClass = 'closing', ms = DUR.sheetOut) {
  return new Promise((resolve) => {
    if (!el?.isConnected) { el?.remove(); resolve(); return; }
    el.classList.add(closingClass);
    const done = () => { el.remove(); resolve(); };
    const timer = setTimeout(done, reducedMotion() ? 150 : ms + 40);
    el.addEventListener('animationend', () => {
      clearTimeout(timer); done();
    }, { once: true });
  });
}
