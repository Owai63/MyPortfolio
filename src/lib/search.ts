/* ============================================================================
   search — the one matcher behind the command palette and the project index
   ========================================================================== */

/** Lower-case, strip Latin accents and Arabic diacritics, unify alef forms. */
export function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ًͯ-ٰٟ]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/\s+/g, ' ')
    .trim();
}

export function tokenize(query: string): string[] {
  return normalize(query).split(' ').filter(Boolean);
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const cache = new Map<string, RegExp>();

/**
 * Every token must occur in the (normalized) haystack. Short tokens — three
 * characters or fewer, which in this portfolio is nearly always an acronym
 * (BLE, GPS, OTA, AWS) — must start a word, so "ble" finds "BLE GATT" and
 * not "CSS Variables".
 */
export function matchesAll(haystack: string, tokens: string[]): boolean {
  return tokens.every((t) => {
    if (t.length > 3) return haystack.includes(t);
    let re = cache.get(t);
    if (!re) {
      re = new RegExp(`(^|[^\\p{L}\\p{N}])${escape(t)}`, 'u');
      cache.set(t, re);
    }
    return re.test(haystack);
  });
}
