// Epitaph — pure filter and search index.

/**
 * @typedef {{
 *   finding: any,
 *   haystack: string,
 * }} IndexEntry
 */

/**
 * Build a search index from a report.
 * Pre-computes a lowercase haystack per finding.
 *
 * @param {any} report
 * @returns {IndexEntry[]}
 */
export function buildIndex(report) {
  if (!report || !Array.isArray(report.findings)) return [];
  return report.findings.map(finding => ({
    finding,
    haystack: [
      finding.symbol ?? '',
      finding.file ?? '',
      finding.cause ?? '',
      finding.epitaph?.text ?? '',
      finding.kind ?? '',
    ].join(' ').toLowerCase(),
  }));
}

/**
 * Apply filters to an index, returning matching items.
 *
 * @param {IndexEntry[]} index
 * @param {{ q: string, kinds: Set<string>, uncertainOnly: boolean }} filters
 * @returns {{ items: any[], total: number }}
 */
export function applyFilters(index, filters) {
  const { q, kinds, uncertainOnly } = filters;
  const query = q.trim().toLowerCase();

  const items = [];
  for (const entry of index) {
    const { finding } = entry;

    // Kind filter (OR semantics)
    if (kinds.size > 0 && !kinds.has(finding.kind)) continue;

    // Uncertain filter
    if (uncertainOnly && finding.confidence !== 'medium') continue;

    // Text search
    if (query && !matchesQuery(entry.haystack, query)) continue;

    items.push(finding);
  }

  return { items, total: index.length };
}

/**
 * Check if a haystack string matches a search query.
 * Simple substring match; query terms are split by whitespace and AND-ed.
 *
 * @param {string} haystack  pre-lowercased
 * @param {string} query     pre-lowercased and trimmed
 * @returns {boolean}
 */
export function matchesQuery(haystack, query) {
  const terms = query.split(/\s+/).filter(Boolean);
  return terms.every(term => haystack.includes(term));
}
