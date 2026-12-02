/**
 * Chaos modifiers that trigger periodically to create viral clip moments.
 */
export const MODIFIERS = [
  {
    id: 'crosswind',
    name: 'CROSSWIND',
    description: 'Wind shifts bridge length on drop',
    lengthMultiplier: 1.0,
    windOffsetRange: 26,
    targetWidthScale: 1.0,
    ghostAfter: null,
    gravityFlip: false,
  },
  {
    id: 'speed_grow',
    name: '2X SPEED GROW',
    description: 'Bridge grows twice as fast',
    lengthMultiplier: 1.85,
    windOffsetRange: 0,
    targetWidthScale: 1.0,
    ghostAfter: null,
    gravityFlip: false,
  },
  {
    id: 'narrow_ledge',
    name: 'RAZOR LEDGE',
    description: 'Target platform is extra narrow',
    lengthMultiplier: 1.0,
    windOffsetRange: 0,
    targetWidthScale: 0.55,
    ghostAfter: null,
    gravityFlip: false,
  },
  {
    id: 'ghost_bridge',
    name: 'GHOST BRIDGE',
    description: 'Bridge fades invisible as it grows',
    lengthMultiplier: 1.0,
    windOffsetRange: 0,
    targetWidthScale: 1.0,
    ghostAfter: 75,
    gravityFlip: false,
  },
  {
    id: 'gravity_flip',
    name: 'UPSIDE DOWN',
    description: 'World flips upside down',
    lengthMultiplier: 1.0,
    windOffsetRange: 0,
    targetWidthScale: 1.0,
    ghostAfter: null,
    gravityFlip: true,
  },
];

export class ModifierManager {
  constructor() {
    this.active = null;
    this.remaining = 0;
    this.lastId = null;
  }

  reset() {
    this.active = null;
    this.remaining = 0;
    this.lastId = null;
  }

  /**
   * Called after each successful crossing.
   * Activates a random modifier every 5 points for 3 platforms.
   * Returns true if a new modifier just started.
   */
  onStep(score, rng = Math.random) {
    if (this.active) {
      this.remaining -= 1;
      if (this.remaining <= 0) {
        this.active = null;
      }
      return false;
    }

    if (score >= 5 && score % 5 === 0) {
      const pool = MODIFIERS.filter((m) => m.id !== this.lastId);
      this.active = pool[Math.floor(rng() * pool.length)];
      this.lastId = this.active.id;
      this.remaining = 3;
      return true;
    }

    return false;
  }
}
