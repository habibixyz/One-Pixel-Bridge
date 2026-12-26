/**
 * Pure, DOM-free game evaluation & formatting helpers.
 */

export const PERFECT_HALF_WIDTH = 6;
export const CLUTCH_EDGE_PX = 3;

/**
 * Evaluates where the dropped bridge tip lands relative to the target platform.
 */
export function evaluateLanding(bridgeX, bridgeLength, nextPlatform) {
  const tipX = bridgeX + bridgeLength;
  const landed = tipX >= nextPlatform.x && tipX <= nextPlatform.x + nextPlatform.w;
  const targetCenter = nextPlatform.x + nextPlatform.w / 2;
  const isPerfect = landed && Math.abs(tipX - targetCenter) <= PERFECT_HALF_WIDTH;
  const edgeDist = landed ? Math.min(tipX - nextPlatform.x, nextPlatform.x + nextPlatform.w - tipX) : Infinity;
  const isClutch = landed && !isPerfect && edgeDist <= CLUTCH_EDGE_PX;

  let failReason = '';
  if (!landed) {
    const missPx = Math.max(
      1,
      Math.round(tipX < nextPlatform.x ? nextPlatform.x - tipX : tipX - (nextPlatform.x + nextPlatform.w))
    );
    if (missPx <= 8) {
      failReason = tipX < nextPlatform.x ? `SO CLOSE · ${missPx}PX SHORT` : `SO CLOSE · ${missPx}PX OVER`;
    } else {
      failReason = tipX < nextPlatform.x ? 'TOO SHORT' : 'OVERSHOT THE LEDGE';
    }
  }

  return {
    landed,
    isPerfect,
    isClutch,
    clutchPx: isClutch ? Math.max(1, Math.round(edgeDist)) : 0,
    targetX: landed ? nextPlatform.x + nextPlatform.w - 16 : tipX + 6,
    failReason,
  };
}

/**
 * Evaluates a dropped bridge against all upcoming platforms so long bridges
 * can legitimately skip intermediate pillars and land on a further one.
 */
export function evaluateMultiLanding(bridgeX, bridgeLength, upcomingPlatforms) {
  const tipX = bridgeX + bridgeLength;
  for (let i = 0; i < upcomingPlatforms.length; i++) {
    const plat = upcomingPlatforms[i];
    if (tipX >= plat.x && tipX <= plat.x + plat.w) {
      const res = evaluateLanding(bridgeX, bridgeLength, plat);
      return {
        ...res,
        landedOffset: i + 1,
        skipped: i,
      };
    }
  }

  // Missed every platform — report relative to the nearest one
  let nearest = upcomingPlatforms[0];
  let bestDist = Infinity;
  for (const plat of upcomingPlatforms) {
    const d = tipX < plat.x ? plat.x - tipX : tipX - (plat.x + plat.w);
    if (d < bestDist) {
      bestDist = d;
      nearest = plat;
    }
  }

  const miss = evaluateLanding(bridgeX, bridgeLength, nearest);
  return {
    ...miss,
    landedOffset: 1,
    skipped: 0,
  };
}

/**
 * Formats a run's landing history ('P', 'C', 'O', 'X') as a compact emoji strip.
 */
export function formatRunEmojiGrid(history) {
  if (!history || !history.length) return '';
  const map = { P: '🟨', C: '🟦', O: '🟩', X: '🟥' };
  const slice = history.length > 24 ? history.slice(-24) : history;
  const prefix = history.length > 24 ? `…(${history.length - 24}) ` : '';
  return prefix + slice.map((step) => map[step] || '🟩').join('');
}
