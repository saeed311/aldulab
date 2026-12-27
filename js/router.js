// router.js — hash router for «الدولاب»
// Routes: #/today #/wardrobe #/outfits #/stats #/settings #/item/<id> #/add
// Back handling: history stack of visited hashes; sheet-close hook takes priority.

export const SCREENS = ['today', 'wardrobe', 'outfits', 'stats', 'settings', 'item', 'add'];
export const TAB_SCREENS = ['today', 'wardrobe', 'outfits', 'stats'];

export function parseHash(hash = location.hash) {
  const raw = String(hash || '').replace(/^#\/?/, '');
  const [screen, ...rest] = raw.split('?')[0].split('/');
  const params = {};
  if (rest.length) {
    // #/item/<id> or #/today/locked=<id> style segments
    for (const seg of rest) {
      const eq = seg.indexOf('=');
      if (eq > 0) params[decodeURIComponent(seg.slice(0, eq))] = decodeURIComponent(seg.slice(eq + 1));
      else if (!params.id) params.id = decodeURIComponent(seg);
    }
  }
  // query part: #/wardrobe?focus=search
  const q = raw.indexOf('?');
  if (q >= 0) {
    const sp = new URLSearchParams(raw.slice(q + 1));
    for (const [k, v] of sp) params[k] = v;
  }
  return { screen: SCREENS.includes(screen) ? screen : 'today', params };
}

export function hashFor(screen, params = {}) {
  let h = '#/' + screen;
  const rest = { ...params };
  if (rest.id != null) { h += '/' + encodeURIComponent(rest.id); delete rest.id; }
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(rest)) if (v != null && v !== '') qs.set(k, String(v));
  const q = qs.toString();
  return q ? h + '?' + q : h;
}

export function createRouter({ onRoute, onSheetBack } = {}) {
  const stack = [];
  let current = parseHash();
  let suppress = false;

  function emit() {
    current = parseHash();
    if (stack[stack.length - 1] !== location.hash) stack.push(location.hash);
    if (stack.length > 60) stack.shift();
    onRoute && onRoute(current.screen, current.params);
  }

  window.addEventListener('hashchange', () => {
    if (suppress) { suppress = false; return; }
    // If a sheet is open and user pressed system back, close sheet first
    // and restore the hash we were on (sheet is not a route).
    const isBack = stack.length > 1 && location.hash === stack[stack.length - 2];
    if (isBack && onSheetBack && onSheetBack()) {
      suppress = true;
      history.replaceState(null, '', stack[stack.length - 1] || '#/today');
      return;
    }
    emit();
  });

  const nav = {
    go(screen, params = {}) {
      const h = hashFor(screen, params);
      if (location.hash === h) { emit(); return; }
      location.hash = h;
    },
    replace(screen, params = {}) {
      suppress = true;
      history.replaceState(null, '', hashFor(screen, params));
      emit();
    },
    back(fallback = 'today') {
      if (onSheetBack && onSheetBack()) return;
      stack.pop(); // current
      const prev = stack[stack.length - 1];
      if (prev && prev !== location.hash) { history.back(); return; }
      nav.go(fallback);
    },
    get current() { return current; },
  };

  return { nav, start: emit };
}
