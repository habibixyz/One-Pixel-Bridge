/**
 * Lightweight Firebase Firestore REST Leaderboard Client (zero SDK dependencies).
 * Enforces unique player names: 1 player_name = 1 Firestore document + private player_token.
 * Project: one-pixel-bridge
 */
const FIREBASE_PROJECT_ID = 'one-pixel-bridge';
const FIRESTORE_BASE = `https://firestore.googleapis.com/v1/projects/${FIREBASE_PROJECT_ID}/databases/(default)/documents`;

const PLAYER_NAME_KEY = 'opb_player_name_v1';
const PLAYER_TOKEN_KEY = 'opb_player_token_v1';

export class LeaderboardClient {
  constructor() {
    this.isLive = true;
    this.lastProfile = null;
  }

  getPlayerToken() {
    let token = null;
    try {
      token = localStorage.getItem(PLAYER_TOKEN_KEY);
    } catch (_) {
      token = null;
    }
    if (!token) {
      token =
        (typeof crypto !== 'undefined' && crypto.randomUUID && crypto.randomUUID()) ||
        `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
      try {
        localStorage.setItem(PLAYER_TOKEN_KEY, token);
      } catch (_) {
        // ignore storage errors in sandboxed iframes
      }
    }
    return token;
  }

  getSavedName() {
    try {
      return localStorage.getItem(PLAYER_NAME_KEY) || '';
    } catch (_) {
      return '';
    }
  }

  normalizeKey(name) {
    return name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_@-]/g, '_')
      .slice(0, 24);
  }

  saveNameLocally(name) {
    const clean = name.trim().slice(0, 18);
    if (clean) {
      try {
        localStorage.setItem(PLAYER_NAME_KEY, clean);
      } catch (_) {
        // ignore storage errors in sandboxed iframes
      }
    }
    return clean;
  }

  parseDoc(doc) {
    const f = doc.fields || {};
    return {
      player_name: f.player_name?.stringValue || 'Anonymous',
      score: Number(f.score?.integerValue ?? f.score?.doubleValue ?? 0),
      perfects: Number(f.perfects?.integerValue ?? f.perfects?.doubleValue ?? 0),
      lifetime_perfects: Number(f.lifetime_perfects?.integerValue ?? 0),
      best_bridges: Number(f.best_bridges?.integerValue ?? 0),
      summit_reached: Boolean(f.summit_reached?.booleanValue),
      active_theme: f.active_theme?.stringValue || '',
      active_character: f.active_character?.stringValue || '',
      player_token: f.player_token?.stringValue || '',
    };
  }

  /**
   * Claims a unique player name in Firestore.
   * If renaming from a previously claimed name owned by this browser,
   * carries over score/perfects and deletes the old leaderboard entry.
   * Throws an Error('NAME_TAKEN') if another player already owns it.
   */
  async claimName(rawName) {
    const cleanName = rawName.trim().slice(0, 18);
    if (!cleanName) throw new Error('EMPTY_NAME');

    const key = this.normalizeKey(cleanName);
    const token = this.getPlayerToken();
    const docUrl = `${FIRESTORE_BASE}/scores/${encodeURIComponent(key)}`;

    let targetExists = false;
    let targetScore = 0;
    let targetPerfects = 0;

    const checkRes = await fetch(docUrl);
    if (checkRes.ok) {
      const existing = this.parseDoc(await checkRes.json());
      if (existing.player_token && existing.player_token !== token) {
        throw new Error('NAME_TAKEN');
      }
      targetExists = true;
      targetScore = existing.score;
      targetPerfects = existing.perfects;
      this.lastProfile = existing;
    } else if (checkRes.status !== 404) {
      throw new Error(`Firestore check failed (${checkRes.status})`);
    }

    // Check if renaming from an existing saved name owned by this browser
    const oldName = this.getSavedName();
    const oldKey = oldName ? this.normalizeKey(oldName) : '';
    let oldDocUrl = null;
    let carryScore = 0;
    let carryPerfects = 0;

    if (oldKey && oldKey !== key) {
      const candidateUrl = `${FIRESTORE_BASE}/scores/${encodeURIComponent(oldKey)}`;
      const oldRes = await fetch(candidateUrl);
      if (oldRes.ok) {
        const oldDoc = this.parseDoc(await oldRes.json());
        if (!oldDoc.player_token || oldDoc.player_token === token) {
          oldDocUrl = candidateUrl;
          carryScore = oldDoc.score;
          carryPerfects = oldDoc.perfects;
        }
      }
    }

    const finalScore = Math.max(targetScore, carryScore);
    const finalPerfects = Math.max(targetPerfects, carryPerfects);

    const payload = JSON.stringify({
      fields: {
        player_name: { stringValue: cleanName },
        player_token: { stringValue: token },
        score: { integerValue: String(Math.floor(finalScore)) },
        perfects: { integerValue: String(Math.floor(finalPerfects)) },
        created_at: { timestampValue: new Date().toISOString() },
      },
    });

    if (targetExists) {
      const patchRes = await fetch(docUrl, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: payload,
      });
      if (!patchRes.ok) {
        throw new Error(`Firestore rename failed (${patchRes.status})`);
      }
    } else {
      const createRes = await fetch(`${FIRESTORE_BASE}/scores?documentId=${encodeURIComponent(key)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payload,
      });
      if (createRes.status === 409) {
        throw new Error('NAME_TAKEN');
      }
      if (!createRes.ok) {
        throw new Error(`Firestore claim failed (${createRes.status})`);
      }
    }

    // Remove old entry so 1 player = 1 row on the leaderboard
    if (oldDocUrl) {
      await fetch(oldDocUrl, { method: 'DELETE' }).catch(() => {});
    }

    this.saveNameLocally(cleanName);
    return cleanName;
  }

  async fetchTopScores(limit = 50) {
    const res = await fetch(`${FIRESTORE_BASE}:runQuery`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: 'scores' }],
          where: {
            fieldFilter: {
              field: { fieldPath: 'score' },
              op: 'GREATER_THAN',
              value: { integerValue: '0' },
            },
          },
          orderBy: [{ field: { fieldPath: 'score' }, direction: 'DESCENDING' }],
          limit,
        },
      }),
    });

    if (!res.ok) {
      throw new Error(`Firestore read failed (${res.status})`);
    }

    const data = await res.json();
    return data
      .filter((item) => item.document)
      .map((item) => this.parseDoc(item.document))
      .sort((a, b) => b.score - a.score || b.perfects - a.perfects);
  }

  /**
   * Updates the player's single leaderboard document if this run beats their previous best,
   * and syncs unlock progress (lifetime_perfects, best_bridges, summit_reached, cosmetics).
   */
  async submitScore(playerName, score, perfects, profile = null) {
    const cleanName = await this.claimName(playerName);
    const key = this.normalizeKey(cleanName);
    const token = this.getPlayerToken();
    const docUrl = `${FIRESTORE_BASE}/scores/${encodeURIComponent(key)}`;

    const existingRes = await fetch(docUrl);
    let prevScore = 0;
    let prevPerfects = 0;
    let prevLifetime = 0;
    let prevBridges = 0;
    let prevSummit = false;
    if (existingRes.ok) {
      const existing = this.parseDoc(await existingRes.json());
      prevScore = existing.score;
      prevPerfects = existing.perfects;
      prevLifetime = existing.lifetime_perfects || 0;
      prevBridges = existing.best_bridges || 0;
      prevSummit = Boolean(existing.summit_reached);
    }

    const bestScore = Math.max(score, prevScore);
    const bestPerfects =
      score > prevScore ? perfects : score === prevScore ? Math.max(perfects, prevPerfects) : prevPerfects;
    const lifetimePerfects = Math.max(prevLifetime, Number(profile?.lifetimePerfects) || 0);
    const bestBridges = Math.max(prevBridges, Number(profile?.bestBridges) || 0);
    const summitReached = prevSummit || Boolean(profile?.summitReached);

    const fields = {
      player_name: { stringValue: cleanName },
      player_token: { stringValue: token },
      score: { integerValue: String(Math.floor(bestScore)) },
      perfects: { integerValue: String(Math.floor(bestPerfects)) },
      lifetime_perfects: { integerValue: String(Math.floor(lifetimePerfects)) },
      best_bridges: { integerValue: String(Math.floor(bestBridges)) },
      summit_reached: { booleanValue: summitReached },
      created_at: { timestampValue: new Date().toISOString() },
    };

    if (profile?.activeThemeId) {
      fields.active_theme = { stringValue: String(profile.activeThemeId) };
    }
    if (profile?.activeCharacterId) {
      fields.active_character = { stringValue: String(profile.activeCharacterId) };
    }

    const patchRes = await fetch(docUrl, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fields }),
    });

    if (!patchRes.ok) {
      throw new Error(`Firestore update failed (${patchRes.status})`);
    }

    return this.getRankSummary(bestScore);
  }

  async getRankSummary(score) {
    const top = await this.fetchTopScores(100);
    if (top.length === 0) {
      return { rank: 1, total: 1, topPct: 1 };
    }
    const higher = top.filter((r) => r.score > score).length;
    const total = Math.max(1, top.length);
    const rank = higher + 1;
    const topPct = Math.max(1, Math.round((rank / total) * 100));
    return { rank, total, topPct };
  }
}

export const leaderboard = new LeaderboardClient();
