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
  {
    id: 'sakura',
    name: 'Sakura Dream',
    unlockPerfects: 0,
    priceLabel: 'Free · Anime',
    isLight: true,
    skyTop: '#ff9ebb',
    skyBottom: '#ffe5ec',
    sunColor: 'rgba(255, 255, 255, 0.92)',
    mountainFar: '#e089a9',
    mountainNear: '#b55d83',
    platform: '#2a162b',
    platformHighlight: 'rgba(255, 220, 235, 0.35)',
    bridge: '#fff5f8',
    runner: '#231124',
    scarf: '#ff3b7f',
    accent: '#ff3b7f',
  },
  {
    id: 'candy',
    name: 'Candy Pop',
    unlockPerfects: 3,
    priceLabel: '3 Perfects · Kids',
    isLight: true,
    skyTop: '#60c5ff',
    skyBottom: '#fbcfe8',
    sunColor: 'rgba(254, 240, 138, 0.95)',
    mountainFar: '#c084fc',
    mountainNear: '#9333ea',
    platform: '#1e1b4b',
    platformHighlight: 'rgba(103, 232, 249, 0.4)',
    bridge: '#fef08a',
    runner: '#1e1b4b',
    scarf: '#f43f5e',
    accent: '#f59e0b',
  },
  {
    id: 'shonen',
    name: 'Cyber Shonen',
    unlockPerfects: 10,
    priceLabel: '10 Perfects · Anime',
    isLight: false,
    skyTop: '#140c36',
    skyBottom: '#db2777',
    sunColor: 'rgba(56, 189, 248, 0.9)',
    mountainFar: '#3b1566',
    mountainNear: '#220b42',
    platform: '#090617',
    platformHighlight: 'rgba(34, 211, 238, 0.45)',
    bridge: '#22d3ee',
    runner: '#0b071a',
    scarf: '#facc15',
    accent: '#22d3ee',
  },
  {
    id: 'chibi',
    name: 'Starlight Chibi',
    unlockPerfects: 20,
    priceLabel: '20 Perfects · Anime',
    isLight: false,
    skyTop: '#240b36',
    skyBottom: '#6366f1',
    sunColor: 'rgba(253, 224, 71, 0.92)',
    mountainFar: '#4338ca',
    mountainNear: '#312e81',
    platform: '#130c29',
    platformHighlight: 'rgba(244, 114, 182, 0.4)',
    bridge: '#fde047',
    runner: '#110a24',
    scarf: '#f472b6',
    accent: '#fde047',
  },
];

export const CHARACTERS = [
  {
    id: 'traveler',
    name: 'Traveler',
    unlockPerfects: 0,
    priceLabel: 'Free · Evolves',
  },
  {
    id: 'neko',
    name: 'Neko Kid',
    unlockPerfects: 0,
    priceLabel: 'Free · Cute',
  },
  {
    id: 'ninja',
    name: 'Anime Shinobi',
    unlockPerfects: 5,
    priceLabel: '5 Perfects',
  },
  {
    id: 'astro',
    name: 'Star Explorer',
    unlockPerfects: 12,
    priceLabel: '12 Perfects',
  },
  {
    id: 'hero',
    name: 'Summit Hero',
    unlockPerfects: 25,
    priceLabel: '25 Perfects / Summit',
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
        return {
          bestScore: Number(parsed.bestScore) || 0,
          bestBridges: Number(parsed.bestBridges) || 0,
          summitReached: Boolean(parsed.summitReached),
          lifetimePerfects: Number(parsed.lifetimePerfects) || 0,
          unlockedThemes: Array.isArray(parsed.unlockedThemes) ? parsed.unlockedThemes : ['dusk', 'sakura'],
          activeThemeId: parsed.activeThemeId || 'dusk',
          activeCharacterId: parsed.activeCharacterId || 'traveler',
          isPro: Boolean(parsed.isPro),
        };
      }
    } catch (_) {
      // Fallback to default save
    }
    return {
      bestScore: 0,
      bestBridges: 0,
      summitReached: false,
      lifetimePerfects: 0,
      unlockedThemes: ['dusk', 'sakura'],
      activeThemeId: 'dusk',
      activeCharacterId: 'traveler',
      isPro: false,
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

  getActiveCharacter() {
    return CHARACTERS.find((c) => c.id === this.data.activeCharacterId) || CHARACTERS[0];
  }

  isCharacterUnlocked(char) {
    if (this.data.isPro) return true;
    if (char.id === 'hero' && this.data.summitReached) return true;
    return this.data.lifetimePerfects >= char.unlockPerfects;
  }

  selectCharacter(charId) {
    const char = CHARACTERS.find((c) => c.id === charId);
    if (!char || !this.isCharacterUnlocked(char)) return false;
    this.data.activeCharacterId = char.id;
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

  recordRun(score, perfects, bridges = 0) {
    const prevThemes = new Set(THEMES.filter((t) => this.isThemeUnlocked(t)).map((t) => t.id));
    const prevChars = new Set(CHARACTERS.filter((c) => this.isCharacterUnlocked(c)).map((c) => c.id));

    const isNewBest = score > this.data.bestScore;
    if (isNewBest) this.data.bestScore = score;
    if (bridges > this.data.bestBridges) this.data.bestBridges = bridges;
    if (bridges >= 50) this.data.summitReached = true;
    this._unlockEarnedThemes(perfects);
    this.save();

    const newlyUnlockedThemes = THEMES.filter((t) => !prevThemes.has(t.id) && this.isThemeUnlocked(t));
    const newlyUnlockedCharacters = CHARACTERS.filter((c) => !prevChars.has(c.id) && this.isCharacterUnlocked(c));

    return {
      isNewBest,
      newlyUnlockedThemes,
      newlyUnlockedCharacters,
    };
  }

  mergeRemoteProfile(remote) {
    if (!remote || typeof remote !== 'object') return;
    if (typeof remote.score === 'number' && remote.score > this.data.bestScore) {
      this.data.bestScore = remote.score;
    }
    if (typeof remote.lifetime_perfects === 'number' && remote.lifetime_perfects > this.data.lifetimePerfects) {
      this.data.lifetimePerfects = remote.lifetime_perfects;
    }
    if (typeof remote.best_bridges === 'number' && remote.best_bridges > this.data.bestBridges) {
      this.data.bestBridges = remote.best_bridges;
    }
    if (remote.summit_reached) {
      this.data.summitReached = true;
    }
    this._unlockEarnedThemes(0);
    this.save();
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
