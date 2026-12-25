/**
 * Solo Campaign Stages ("Parts 1–5" -> The Summit at 50 bridges)
 * and Endless Mastery (50+ bridges for global leaderboard pushing).
 */

export const SUMMIT_BRIDGES = 50;

export const CAMPAIGN_PARTS = [
  {
    part: 1,
    name: 'Foothills',
    minBridges: 0,
    growScale: 1.0,
    gapScale: 1.0,
    widthScale: 1.0,
    modifiersUnlocked: false,
    atmosphereOverlay: null,
  },
  {
    part: 2,
    name: 'Windward Ridge',
    minBridges: 10,
    growScale: 1.05,
    gapScale: 1.04,
    widthScale: 0.96,
    modifiersUnlocked: true,
    atmosphereOverlay: 'rgba(245, 194, 107, 0.06)',
  },
  {
    part: 3,
    name: 'Mist Gorge',
    minBridges: 20,
    growScale: 1.1,
    gapScale: 1.08,
    widthScale: 0.92,
    modifiersUnlocked: true,
    atmosphereOverlay: 'rgba(148, 210, 235, 0.08)',
  },
  {
    part: 4,
    name: 'Iron Spire',
    minBridges: 30,
    growScale: 1.15,
    gapScale: 1.12,
    widthScale: 0.88,
    modifiersUnlocked: true,
    atmosphereOverlay: 'rgba(129, 140, 248, 0.09)',
  },
  {
    part: 5,
    name: 'Summit Approach',
    minBridges: 40,
    growScale: 1.2,
    gapScale: 1.15,
    widthScale: 0.84,
    modifiersUnlocked: true,
    atmosphereOverlay: 'rgba(251, 146, 60, 0.11)',
  },
];

function toRoman(num) {
  const numerals = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
  return numerals[num - 1] || String(num);
}

/**
 * Returns stage metadata and difficulty scaling for a given number of bridges crossed.
 */
export function getStageInfo(bridgesCrossed) {
  const count = Math.max(0, Math.floor(bridgesCrossed));

  if (count >= SUMMIT_BRIDGES) {
    const masteryTier = Math.floor((count - SUMMIT_BRIDGES) / 25) + 1;
    const roman = toRoman(masteryTier);
    return {
      part: 6,
      name: `Mastery ${roman}`,
      label: `SUMMIT · MASTER ${roman}`,
      isMastery: true,
      masteryTier,
      growScale: Math.min(1.45, 1.25 + (masteryTier - 1) * 0.04),
      gapScale: 1.18,
      widthScale: 0.8,
      modifiersUnlocked: true,
      atmosphereOverlay: 'rgba(245, 194, 107, 0.12)',
    };
  }

  let current = CAMPAIGN_PARTS[0];
  for (const stage of CAMPAIGN_PARTS) {
    if (count >= stage.minBridges) {
      current = stage;
    }
  }

  return {
    part: current.part,
    name: current.name,
    label: `PART ${current.part} · ${current.name.toUpperCase()} (${count}/${SUMMIT_BRIDGES})`,
    isMastery: false,
    masteryTier: 0,
    growScale: current.growScale,
    gapScale: current.gapScale,
    widthScale: current.widthScale,
    modifiersUnlocked: current.modifiersUnlocked,
    atmosphereOverlay: current.atmosphereOverlay,
  };
}
