/**
 * Lightweight Supabase REST Leaderboard Client (zero dependencies).
 *
 * To enable live worldwide rankings across all players:
 * 1. Create a free project at https://supabase.com
 * 2. Run supabase_setup.sql in the SQL Editor
 * 3. Paste your Project URL and Anon Key below
 */
const SUPABASE_URL = '';
const SUPABASE_ANON_KEY = '';

const LOCAL_LB_KEY = 'opb_real_scores_v1';
const PLAYER_NAME_KEY = 'opb_player_name_v1';

export class LeaderboardClient {
  constructor() {
    this.isLive = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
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

  headers(extra = {}) {
    return {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
      'Content-Type': 'application/json',
      ...extra,
    };
  }

  loadLocalScores() {
    try {
      const raw = localStorage.getItem(LOCAL_LB_KEY);
      if (raw) return JSON.parse(raw);
    } catch (_) {}
    return [];
  }

  async fetchTopScores(limit = 20) {
    if (!this.isLive) {
      const list = this.loadLocalScores();
      return list
        .sort((a, b) => b.score - a.score || b.perfects - a.perfects)
        .slice(0, limit);
    }

    const url = `${SUPABASE_URL}/rest/v1/scores?select=player_name,score,perfects&order=score.desc,perfects.desc,created_at.asc&limit=${limit}`;
    const res = await fetch(url, { headers: this.headers() });
    if (!res.ok) throw new Error('Failed to load leaderboard');
    return res.json();
  }

  async submitScore(playerName, score, perfects) {
    const cleanName = this.saveName(playerName) || 'Anonymous';

    if (!this.isLive) {
      const list = this.loadLocalScores();
      list.push({ player_name: cleanName, score, perfects });
      list.sort((a, b) => b.score - a.score || b.perfects - a.perfects);
      localStorage.setItem(LOCAL_LB_KEY, JSON.stringify(list.slice(0, 100)));
      return this.getRankSummary(score);
    }

    const res = await fetch(`${SUPABASE_URL}/rest/v1/scores`, {
      method: 'POST',
      headers: this.headers({ Prefer: 'return=minimal' }),
      body: JSON.stringify({
        player_name: cleanName,
        score,
        perfects,
      }),
    });

    if (!res.ok) throw new Error('Could not submit score');
    return this.getRankSummary(score);
  }

  async getRankSummary(score) {
    if (!this.isLive) {
      const list = this.loadLocalScores();
      if (list.length === 0) return { rank: 1, total: 1, topPct: 1 };
      const higher = list.filter((r) => r.score > score).length;
      const total = Math.max(1, list.length);
      const rank = higher + 1;
      const topPct = Math.max(1, Math.round((rank / total) * 100));
      return { rank, total, topPct };
    }

    const [higherRes, totalRes] = await Promise.all([
      fetch(`${SUPABASE_URL}/rest/v1/scores?select=id&score=gt.${score}`, {
        method: 'HEAD',
        headers: this.headers({ Prefer: 'count=exact' }),
      }),
      fetch(`${SUPABASE_URL}/rest/v1/scores?select=id`, {
        method: 'HEAD',
        headers: this.headers({ Prefer: 'count=exact' }),
      }),
    ]);

    const parseCount = (res) => {
      const range = res.headers.get('content-range') || '0/0';
      return Number(range.split('/')[1]) || 0;
    };

    const higher = parseCount(higherRes);
    const total = Math.max(1, parseCount(totalRes));
    const rank = higher + 1;
    const topPct = Math.max(1, Math.round((rank / total) * 100));
    return { rank, total, topPct };
  }
}

export const leaderboard = new LeaderboardClient();
