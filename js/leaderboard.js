/**
 * Lightweight Firebase Firestore REST Leaderboard Client (zero SDK dependencies).
 * Project: one-pixel-bridge
 */
const FIREBASE_PROJECT_ID = 'one-pixel-bridge';
const FIRESTORE_BASE = `https://firestore.googleapis.com/v1/projects/${FIREBASE_PROJECT_ID}/databases/(default)/documents`;

const PLAYER_NAME_KEY = 'opb_player_name_v1';

export class LeaderboardClient {
  constructor() {
    this.isLive = true;
  }

  getSavedName() {
    return localStorage.getItem(PLAYER_NAME_KEY) || '';
  }

  saveName(name) {
    const clean = name.trim().slice(0, 18);
    if (clean) {
      localStorage.setItem(PLAYER_NAME_KEY, clean);
    }
    return clean;
  }

  parseDoc(doc) {
    const f = doc.fields || {};
    return {
      player_name: f.player_name?.stringValue || 'Anonymous',
      score: Number(f.score?.integerValue ?? f.score?.doubleValue ?? 0),
      perfects: Number(f.perfects?.integerValue ?? f.perfects?.doubleValue ?? 0),
    };
  }

  async fetchTopScores(limit = 20) {
    const res = await fetch(`${FIRESTORE_BASE}:runQuery`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: 'scores' }],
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

  async submitScore(playerName, score, perfects) {
    const cleanName = this.saveName(playerName) || 'Anonymous';

    const res = await fetch(`${FIRESTORE_BASE}/scores`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fields: {
          player_name: { stringValue: cleanName },
          score: { integerValue: String(Math.floor(score)) },
          perfects: { integerValue: String(Math.floor(perfects)) },
          created_at: { timestampValue: new Date().toISOString() },
        },
      }),
    });

    if (!res.ok) {
      throw new Error(`Firestore write failed (${res.status})`);
    }

    return this.getRankSummary(score);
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
