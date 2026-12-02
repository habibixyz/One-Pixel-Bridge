import { getPreviousDailyKey } from './daily.js';

/**
 * Curated indie world themes & monetization-ready entitlements store.
 */
export const THEMES = [
  {
    id: 'dusk',
    name: 'Dusk Peak',
    unlockPerfects: 0,
    priceLabel: 'Free',
    isLight: false,
    skyTop: '#161b2e',
    skyBottom: '#d9846c',
    sunColor: 'rgba(255, 224, 178, 0.85)',
    mountainFar: '#27243b',
    mountainNear: '#1a1b2c',
    platform: '#0e101a',
    platformHighlight: 'rgba(255, 210, 170, 0.22)',
    bridge: '#f4eee6',
    runner: '#0d0f18',
    scarf: '#f26a4f',
    accent: '#f5c26b',
  },
  {
    id: 'ink',
    name: 'Sumi-e Paper',
    unlockPerfects: 5,
    priceLabel: '5 Perfects',
    isLight: true,
    skyTop: '#eae4d7',
    skyBottom: '#d4cbb8',
    sunColor: 'rgba(196, 62, 52, 0.85)',
    mountainFar: '#b9b09f',
    mountainNear: '#8f8778',
    platform: '#1d1c1a',
    platformHighlight: 'rgba(255, 255, 255, 0.14)',
    bridge: '#2b2824',
    runner: '#141312',
    scarf: '#c43e34',
    accent: '#c43e34',
  },
  {
    id: 'solstice',
    name: 'Arctic Solstice',
    unlockPerfects: 15,
    priceLabel: '15 Perfects',
    isLight: false,
    skyTop: '#0b1d2e',
    skyBottom: '#3e8099',
    sunColor: 'rgba(214, 248, 255, 0.85)',
    mountainFar: '#1b3e54',
    mountainNear: '#11293a',
    platform: '#081521',
    platformHighlight: 'rgba(155, 232, 255, 0.22)',
    bridge: '#d9f6ff',
    runner: '#07121c',
    scarf: '#5eead4',
    accent: '#5eead4',
  },
  {
    id: 'midnight',
    name: 'Gilded Night',
    unlockPerfects: 30,
    priceLabel: '30 Perfects / Pro',
    isLight: false,
    skyTop: '#09090d',
    skyBottom: '#231d2e',
    sunColor: 'rgba(245, 194, 107, 0.88)',
    mountainFar: '#1a1624',
    mountainNear: '#110e18',
    platform: '#07060a',
    platformHighlight: 'rgba(245, 194, 107, 0.28)',
    bridge: '#f5c26b',
    runner: '#09080c',
    scarf: '#f5c26b',
    accent: '#f5c26b',
  },
];

const STORAGE_KEY = 'opb_save_v1';

export class EntitlementStore {
  constructor() {
    this.data = this.load();
  }

  load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        const daily = parsed.daily && typeof parsed.daily === 'object' ? parsed.daily : {};
        return {
          bestScore: Number(parsed.bestScore) || 0,
          lifetimePerfects: Number(parsed.lifetimePerfects) || 0,
          unlockedThemes: Array.isArray(parsed.unlockedThemes) ? parsed.unlockedThemes : ['dusk'],
          activeThemeId: parsed.activeThemeId || 'dusk',
          isPro: Boolean(parsed.isPro),
          daily: {
            lastDate: typeof daily.lastDate === 'string' ? daily.lastDate : null,
            bestScore: Number(daily.bestScore) || 0,
            streak: Number(daily.streak) || 0,
            lastPlayedDate: typeof daily.lastPlayedDate === 'string' ? daily.lastPlayedDate : null,
          },
        };
      }
    } catch (_) {
      // Fallback to default save
    }
    return {
      bestScore: 0,
      lifetimePerfects: 0,
      unlockedThemes: ['dusk'],
      activeThemeId: 'dusk',
      isPro: false,
      daily: {
        lastDate: null,
        bestScore: 0,
        streak: 0,
        lastPlayedDate: null,
      },
    };
  }

  save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
    } catch (_) {
      // Ignore storage quota errors
    }
  }

  getActiveTheme() {
    return THEMES.find((t) => t.id === this.data.activeThemeId) || THEMES[0];
  }

  isThemeUnlocked(theme) {
    if (this.data.isPro) return true;
    if (this.data.unlockedThemes.includes(theme.id)) return true;
    return this.data.lifetimePerfects >= theme.unlockPerfects;
  }

  selectTheme(themeId) {
    const theme = THEMES.find((t) => t.id === themeId);
    if (!theme || !this.isThemeUnlocked(theme)) return false;
    this.data.activeThemeId = theme.id;
    this.save();
    return true;
  }

  _unlockEarnedThemes(perfects) {
    if (perfects > 0) this.data.lifetimePerfects += perfects;

    for (const theme of THEMES) {
      if (
        this.data.lifetimePerfects >= theme.unlockPerfects &&
        !this.data.unlockedThemes.includes(theme.id)
      ) {
        this.data.unlockedThemes.push(theme.id);
      }
    }
  }

  recordRun(score, perfects) {
    const isNewBest = score > this.data.bestScore;
    if (isNewBest) this.data.bestScore = score;
    this._unlockEarnedThemes(perfects);
    this.save();
    return isNewBest;
  }

  getDailyBest(dateKey) {
    return this.data.daily.lastDate === dateKey ? this.data.daily.bestScore : 0;
  }

  getDailyStreak(dateKey) {
    const { lastPlayedDate, streak } = this.data.daily;
    if (!lastPlayedDate) return 0;
    if (lastPlayedDate === dateKey || lastPlayedDate === getPreviousDailyKey(dateKey)) {
      return streak;
    }
    return 0;
  }

  recordDailyRun(dateKey, score, perfects) {
    const d = this.data.daily;
    const prevBest = d.lastDate === dateKey ? d.bestScore : 0;
    const isNewDailyBest = score > prevBest;
    d.lastDate = dateKey;
    d.bestScore = Math.max(prevBest, score);

    if (d.lastPlayedDate !== dateKey) {
      d.streak = d.lastPlayedDate === getPreviousDailyKey(dateKey) ? d.streak + 1 : 1;
      d.lastPlayedDate = dateKey;
    }

    this._unlockEarnedThemes(perfects);
    this.save();
    return {
      isNewDailyBest,
      dailyBest: d.bestScore,
      streak: d.streak,
    };
  }

  /**
   * Future payment hook (Stripe / LemonSqueezy / Capacitor IAP).
   * Calling grantPro() unlocks all themes immediately.
   */
  grantPro() {
    this.data.isPro = true;
    this.data.unlockedThemes = THEMES.map((t) => t.id);
    this.save();
  }
}

export const store = new EntitlementStore();
