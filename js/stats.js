/**
 * Lightweight live presence ("online now") & total plays counter via Firestore REST.
 * Project: one-pixel-bridge
 */
const FIREBASE_PROJECT_ID = 'one-pixel-bridge';
const FIRESTORE_ROOT = `projects/${FIREBASE_PROJECT_ID}/databases/(default)/documents`;
const FIRESTORE_BASE = `https://firestore.googleapis.com/v1/${FIRESTORE_ROOT}`;

export class StatsClient {
  constructor() {
    this.sessionId =
      (crypto.randomUUID && crypto.randomUUID()) ||
      `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    this.onlineCount = 1;
    this.totalPlays = 0;
    this.onUpdate = null;
  }

  start(onUpdate) {
    this.onUpdate = onUpdate;
    this.heartbeatAndRefresh();
    this._lastHeartbeat = Date.now();

    setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      const now = Date.now();
      if (now - this._lastHeartbeat >= 30000) {
        this._lastHeartbeat = now;
        this.heartbeatAndRefresh();
      } else {
        this.refreshCounts();
      }
    }, 10000);

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        this._lastHeartbeat = Date.now();
        this.heartbeatAndRefresh();
      }
    });
  }

  async refreshCounts() {
    await Promise.allSettled([
      this.fetchOnlineCount(),
      this.fetchTotalPlays(),
    ]);
    if (this.onUpdate) {
      this.onUpdate({
        online: this.onlineCount,
        plays: this.totalPlays,
      });
    }
  }

  async heartbeatAndRefresh() {
    await Promise.allSettled([
      this.sendHeartbeat(),
      this.fetchOnlineCount(),
      this.fetchTotalPlays(),
    ]);
    if (this.onUpdate) {
      this.onUpdate({
        online: this.onlineCount,
        plays: this.totalPlays,
      });
    }
  }

  async sendHeartbeat() {
    const url = `${FIRESTORE_BASE}/presence/${encodeURIComponent(this.sessionId)}`;
    await fetch(url, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fields: {
          last_seen: { timestampValue: new Date().toISOString() },
        },
      }),
    });
  }

  async fetchOnlineCount() {
    const cutoff = new Date(Date.now() - 90 * 1000).toISOString();
    const res = await fetch(`${FIRESTORE_BASE}:runQuery`, {
      method: 'POST',
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: 'presence' }],
          where: {
            fieldFilter: {
              field: { fieldPath: 'last_seen' },
              op: 'GREATER_THAN',
              value: { timestampValue: cutoff },
            },
          },
          limit: 100,
        },
      }),
    });
    if (!res.ok) return;
    const data = await res.json();
    const count = data.filter((item) => item.document).length;
    this.onlineCount = Math.max(1, count);
  }

  async fetchTotalPlays() {
    const res = await fetch(`${FIRESTORE_BASE}/stats/global`, { cache: 'no-store' });
    if (!res.ok) return;
    const doc = await res.json();
    this.totalPlays = Number(doc.fields?.plays?.integerValue ?? 0);
  }

  /**
   * Atomically increments total plays by 1 when a run starts.
   */
  async recordPlay() {
    try {
      const res = await fetch(`${FIRESTORE_BASE}:commit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          writes: [
            {
              transform: {
                document: `${FIRESTORE_ROOT}/stats/global`,
                fieldTransforms: [
                  {
                    fieldPath: 'plays',
                    increment: { integerValue: '1' },
                  },
                ],
              },
            },
          ],
        }),
      });
      if (res.ok) {
        this.totalPlays += 1;
        await this.fetchTotalPlays();
        if (this.onUpdate) {
          this.onUpdate({
            online: this.onlineCount,
            plays: this.totalPlays,
          });
        }
      }
    } catch (_) {
      // Non-critical telemetry; ignore network errors
    }
  }
}

export const stats = new StatsClient();
