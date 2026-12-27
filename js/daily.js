/**
 * Deterministic Daily Challenge seeding & streak persistence.
 */

const DAILY_STORAGE_KEY = 'opb_daily_v1';

export function getDailyDateKey(date = new Date()) {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getYesterdayKey(dateKey) {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d - 1));
  return getDailyDateKey(dt);
}

/**
 * Mulberry32 deterministic PRNG seeded from a string (e.g. "OPB-2026-12-27").
 */
export function createSeededRng(seedStr) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  let state = h >>> 0;
  return function next() {
    state += 0x6d2b79f5;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function getSafeStorage() {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch (_) {
    return null;
  }
}

export class DailyTracker {
  constructor(storage = getSafeStorage()) {
    this.storage = storage;
    this.data = this.load();
  }

  load() {
    try {
      const raw = this.storage && this.storage.getItem(DAILY_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          streak: Number(parsed.streak) || 0,
          lastPlayedDate: parsed.lastPlayedDate || null,
          bestDailyDate: parsed.bestDailyDate || null,
          bestDailyScore: Number(parsed.bestDailyScore) || 0,
          bestDailyBridges: Number(parsed.bestDailyBridges) || 0,
        };
      }
    } catch (_) {
      // ignore storage errors
    }
    return {
      streak: 0,
      lastPlayedDate: null,
      bestDailyDate: null,
      bestDailyScore: 0,
      bestDailyBridges: 0,
    };
  }

  save() {
    try {
      if (this.storage) {
        this.storage.setItem(DAILY_STORAGE_KEY, JSON.stringify(this.data));
      }
    } catch (_) {
      // ignore storage errors
    }
  }

  getTodayBest(todayKey = getDailyDateKey()) {
    if (this.data.bestDailyDate !== todayKey) {
      return { score: 0, bridges: 0 };
    }
    return {
      score: this.data.bestDailyScore,
      bridges: this.data.bestDailyBridges,
    };
  }

  recordRun(score, bridges, todayKey = getDailyDateKey()) {
    if (this.data.bestDailyDate !== todayKey) {
      this.data.bestDailyDate = todayKey;
      this.data.bestDailyScore = 0;
      this.data.bestDailyBridges = 0;
    }

    const isNewDailyBest = score > this.data.bestDailyScore;
    if (isNewDailyBest) {
      this.data.bestDailyScore = score;
    }
    if (bridges > this.data.bestDailyBridges) {
      this.data.bestDailyBridges = bridges;
    }

    if (bridges >= 1 && this.data.lastPlayedDate !== todayKey) {
      const yesterday = getYesterdayKey(todayKey);
      this.data.streak = this.data.lastPlayedDate === yesterday ? this.data.streak + 1 : 1;
      this.data.lastPlayedDate = todayKey;
    }

    this.save();
    return {
      streak: this.data.streak,
      bestDailyScore: this.data.bestDailyScore,
      bestDailyBridges: this.data.bestDailyBridges,
      isNewDailyBest,
    };
  }
}
