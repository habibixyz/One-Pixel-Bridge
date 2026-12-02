/**
 * Lightweight 1v1 Live Room client using Firebase Firestore REST API.
 * Project: one-pixel-bridge
 *
 * Uses field-masked PATCHes so Player 1 and Player 2 never overwrite each other,
 * and a shared `seed` + `round` so both players get identical bridges & modifiers.
 */
const FIREBASE_PROJECT_ID = 'one-pixel-bridge';
const FIRESTORE_BASE = `https://firestore.googleapis.com/v1/projects/${FIREBASE_PROJECT_ID}/databases/(default)/documents`;
const PLAYER_TOKEN_KEY = 'opb_player_token_v1';

function getPlayerToken() {
  let token = localStorage.getItem(PLAYER_TOKEN_KEY);
  if (!token) {
    token =
      (crypto.randomUUID && crypto.randomUUID()) ||
      `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
    localStorage.setItem(PLAYER_TOKEN_KEY, token);
  }
  return token;
}

function makeSeed() {
  return Math.floor(100000 + Math.random() * 900000000);
}

function parseRoomDoc(doc) {
  const f = doc.fields || {};
  return {
    code: f.code?.stringValue || '',
    round: Number(f.round?.integerValue || 1),
    seed: Number(f.seed?.integerValue || 1),
    p1Name: f.p1_name?.stringValue || 'Player 1',
    p1Token: f.p1_token?.stringValue || '',
    p1Score: Number(f.p1_score?.integerValue || 0),
    p1Done: Boolean(f.p1_done?.booleanValue),
    p2Name: f.p2_name?.stringValue || '',
    p2Token: f.p2_token?.stringValue || '',
    p2Score: Number(f.p2_score?.integerValue || 0),
    p2Done: Boolean(f.p2_done?.booleanValue),
  };
}

function buildUpdateUrl(code, fieldPaths) {
  const mask = fieldPaths.map((p) => `updateMask.fieldPaths=${encodeURIComponent(p)}`).join('&');
  return `${FIRESTORE_BASE}/rooms/${encodeURIComponent(code)}?${mask}`;
}

export class RoomClient {
  constructor() {
    this.token = getPlayerToken();
    this.code = null;
    this.slot = 1; // 1 or 2
    this.room = null;
    this._pollTimer = null;
  }

  async createRoom(playerName) {
    const cleanName = (playerName || 'Player 1').trim().slice(0, 18) || 'Player 1';

    for (let attempt = 0; attempt < 4; attempt++) {
      const code = String(Math.floor(1000 + Math.random() * 9000));
      const seed = makeSeed();
      const url = `${FIRESTORE_BASE}/rooms/${code}?currentDocument.exists=false`;
      const res = await fetch(url, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fields: {
            code: { stringValue: code },
            round: { integerValue: '1' },
            seed: { integerValue: String(seed) },
            p1_name: { stringValue: cleanName },
            p1_token: { stringValue: this.token },
            p1_score: { integerValue: '0' },
            p1_done: { booleanValue: false },
            p2_name: { stringValue: '' },
            p2_token: { stringValue: '' },
            p2_score: { integerValue: '0' },
            p2_done: { booleanValue: false },
            updated_at: { timestampValue: new Date().toISOString() },
          },
        }),
      });

      if (res.status === 409) continue; // Code already exists, retry
      if (!res.ok) throw new Error(`CREATE_FAILED_${res.status}`);

      const doc = await res.json();
      this.code = code;
      this.slot = 1;
      this.room = parseRoomDoc(doc);
      return this.room;
    }

    throw new Error('CREATE_COLLISION');
  }

  async fetchRoom(code) {
    const cleanCode = String(code || '').trim();
    if (!/^\d{4}$/.test(cleanCode)) throw new Error('INVALID_CODE');

    const res = await fetch(`${FIRESTORE_BASE}/rooms/${encodeURIComponent(cleanCode)}`);
    if (res.status === 404) throw new Error('ROOM_NOT_FOUND');
    if (!res.ok) throw new Error(`FETCH_FAILED_${res.status}`);

    const doc = await res.json();
    return parseRoomDoc(doc);
  }

  async joinRoom(code, playerName) {
    const cleanName = (playerName || 'Player 2').trim().slice(0, 18) || 'Player 2';
    const room = await this.fetchRoom(code);

    if (room.p1Token === this.token) {
      this.code = room.code;
      this.slot = 1;
      this.room = room;
      return room;
    }

    if (room.p2Token && room.p2Token !== this.token) {
      throw new Error('ROOM_FULL');
    }

    const fieldsToUpdate = ['p2_name', 'p2_token', 'updated_at'];
    const res = await fetch(buildUpdateUrl(room.code, fieldsToUpdate), {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fields: {
          p2_name: { stringValue: cleanName },
          p2_token: { stringValue: this.token },
          updated_at: { timestampValue: new Date().toISOString() },
        },
      }),
    });

    if (!res.ok) throw new Error(`JOIN_FAILED_${res.status}`);
    const doc = await res.json();
    this.code = room.code;
    this.slot = 2;
    this.room = parseRoomDoc(doc);
    return this.room;
  }

  async syncProgress(score, done) {
    if (!this.code) return null;
    const prefix = this.slot === 1 ? 'p1' : 'p2';
    const scoreField = `${prefix}_score`;
    const doneField = `${prefix}_done`;

    const res = await fetch(buildUpdateUrl(this.code, [scoreField, doneField, 'updated_at']), {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fields: {
          [scoreField]: { integerValue: String(score) },
          [doneField]: { booleanValue: Boolean(done) },
          updated_at: { timestampValue: new Date().toISOString() },
        },
      }),
    });

    if (!res.ok) return null;
    const doc = await res.json();
    this.room = parseRoomDoc(doc);
    return this.room;
  }

  async requestRematch() {
    if (!this.code || !this.room) return null;
    const nextRound = this.room.round + 1;
    const nextSeed = makeSeed();

    const fieldPaths = [
      'round',
      'seed',
      'p1_score',
      'p1_done',
      'p2_score',
      'p2_done',
      'updated_at',
    ];
    const res = await fetch(buildUpdateUrl(this.code, fieldPaths), {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fields: {
          round: { integerValue: String(nextRound) },
          seed: { integerValue: String(nextSeed) },
          p1_score: { integerValue: '0' },
          p1_done: { booleanValue: false },
          p2_score: { integerValue: '0' },
          p2_done: { booleanValue: false },
          updated_at: { timestampValue: new Date().toISOString() },
        },
      }),
    });

    if (!res.ok) throw new Error(`REMATCH_FAILED_${res.status}`);
    const doc = await res.json();
    this.room = parseRoomDoc(doc);
    return this.room;
  }

  startPolling(onUpdate, intervalMs = 1500) {
    this.stopPolling();
    if (!this.code) return;
    this._pollTimer = setInterval(async () => {
      if (!this.code || document.visibilityState !== 'visible') return;
      try {
        const updated = await this.fetchRoom(this.code);
        this.room = updated;
        onUpdate(updated);
      } catch (_) {
        // Ignore transient network errors during poll
      }
    }, intervalMs);
  }

  stopPolling() {
    if (this._pollTimer) {
      clearInterval(this._pollTimer);
      this._pollTimer = null;
    }
  }

  leaveRoom() {
    this.stopPolling();
    this.code = null;
    this.slot = 1;
    this.room = null;
  }
}

export const rooms = new RoomClient();
