/**
 * Deterministic Daily Challenge utilities (UTC-based so every player gets
 * the exact same sequence of bridges and chaos modifiers each day).
 */

const DAILY_EPOCH_MS = Date.UTC(2026, 11, 1); // Dec 1, 2026 -> Daily #1

/**
 * Returns YYYY-MM-DD in UTC.
 */
export function getDailyKey(date = new Date()) {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Returns 1-based daily challenge number for display & sharing.
 */
export function getDailyNumber(dateKey) {
  const [y, m, d] = dateKey.split('-').map(Number);
  const utcMs = Date.UTC(y, m - 1, d);
  const diffDays = Math.floor((utcMs - DAILY_EPOCH_MS) / 86400000);
  return Math.max(1, diffDays + 1);
}

/**
 * Returns yesterday's YYYY-MM-DD UTC key relative to the given dateKey.
 */
export function getPreviousDailyKey(dateKey) {
  const [y, m, d] = dateKey.split('-').map(Number);
  const prev = new Date(Date.UTC(y, m - 1, d) - 86400000);
  return getDailyKey(prev);
}

/**
 * FNV-1a 32-bit string hash for seeding Mulberry32.
 */
export function hashSeed(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Mulberry32 deterministic PRNG returning floats in [0, 1).
 */
export function createSeededRng(seed) {
  let a = seed >>> 0;
  return function nextRandom() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
