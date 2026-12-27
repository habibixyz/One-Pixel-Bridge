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
    name: '1.5X SPEED GROW',
    description: 'Bridge grows 1.5x faster',
    lengthMultiplier: 1.5,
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
    driftAmp: 0,
    driftSpeed: 0,
  },
  {
    id: 'drifting_ledge',
    name: 'DRIFTING LEDGE',
    description: 'Target platform glides left and right',
    lengthMultiplier: 1.0,
    windOffsetRange: 0,
    targetWidthScale: 1.0,
    ghostAfter: null,
    gravityFlip: false,
    driftAmp: 22,
    driftSpeed: 2.1,
  },
];

export class ModifierManager {
  constructor() {
    this.active = null;
    this.remaining = 0;
    this.lastId = null;
    this.lastBucket = 0;
  }

  reset() {
    this.active = null;
    this.remaining = 0;
    this.lastId = null;
    this.lastBucket = 0;
  }

  /**
   * Called after each successful crossing.
   * Activates a random modifier whenever score crosses a 5-point threshold
   * (so +2 Perfects / Mega Skips never skip a trigger).
   */
  onStep(score, rng = Math.random) {
    const bucket = Math.floor(score / 5);

    if (this.active) {
      this.remaining -= 1;
      if (this.remaining <= 0) {
        this.active = null;
      }
      if (bucket > this.lastBucket) {
        this.lastBucket = bucket;
      }
      return false;
    }

    if (bucket >= 1 && bucket > this.lastBucket) {
      this.lastBucket = bucket;
      const pool = MODIFIERS.filter((m) => m.id !== this.lastId);
      this.active = pool[Math.floor(rng() * pool.length)];
      this.lastId = this.active.id;
      this.remaining = 3;
      return true;
    }

    return false;
  }
}
