// Epitaph — application state management.
// State is mutated only via setState(patch). Render is driven by subscriptions.

/**
 * @typedef {{
 *   report: any | null,
 *   status: 'loading' | 'ready' | 'scanning' | 'offline' | 'error',
 *   error: string | null,
 *   filters: { q: string, kinds: Set<string>, uncertainOnly: boolean },
 *   page: number,
 *   selected: Set<string>,
 *   detailId: string | null,
 *   seance: boolean,
 *   plain: boolean,
 * }} AppState
 */

/** @type {AppState} */
export const initialState = {
  report: null,
  status: 'loading',
  error: null,
  filters: { q: '', kinds: new Set(), uncertainOnly: false },
  page: 0,
  selected: new Set(),
  detailId: null,
  seance: false,
  plain: false,
};

/** @type {AppState} */
let state = { ...initialState, filters: { ...initialState.filters, kinds: new Set() }, selected: new Set() };

/** @type {Set<(state: AppState) => void>} */
const subscribers = new Set();

/**
 * Get the current state (read-only view).
 * @returns {AppState}
 */
export function getState() {
  return state;
}

/**
 * Update state with a partial patch and notify subscribers.
 * @param {Partial<AppState>} patch
 */
export function setState(patch) {
  state = { ...state, ...patch };
  for (const fn of subscribers) fn(state);
}

/**
 * Subscribe to state changes.
 * @param {(state: AppState) => void} fn
 * @returns {() => void}  unsubscribe
 */
export function subscribe(fn) {
  subscribers.add(fn);
  return () => subscribers.delete(fn);
}

// ── URL hash persistence ──────────────────────────────────────────────────────

/**
 * Persist filter-related state to location.hash.
 * Keys: q, kinds, page, seance, plain
 */
export function pushStateToHash(s = state) {
  const params = new URLSearchParams();
  if (s.filters.q) params.set('q', s.filters.q);
  if (s.filters.kinds.size > 0) params.set('kinds', [...s.filters.kinds].join(','));
  if (s.page > 0) params.set('page', String(s.page));
  if (s.seance) params.set('seance', '1');
  if (s.plain) params.set('plain', '1');
  if (s.filters.uncertainOnly) params.set('uncertain', '1');
  const hash = params.toString();
  history.replaceState(null, '', hash ? '#' + hash : '#');
}

/**
 * Parse location.hash and return a partial state patch.
 * @returns {Partial<AppState>}
 */
export function parseHashToState() {
  const hash = location.hash.replace(/^#/, '');
  if (!hash) return {};
  let params;
  try {
    params = new URLSearchParams(hash);
  } catch {
    return {};
  }
  const patch = {};
  const q = params.get('q');
  const kinds = params.get('kinds');
  const page = params.get('page');
  const seance = params.get('seance');
  const plain = params.get('plain');
  const uncertain = params.get('uncertain');

  const filters = { q: q ?? '', kinds: new Set(kinds ? kinds.split(',').filter(Boolean) : []), uncertainOnly: uncertain === '1' };
  patch.filters = filters;
  if (page) patch.page = parseInt(page, 10) || 0;
  if (seance) patch.seance = seance === '1';
  if (plain) patch.plain = plain === '1';
  return patch;
}
