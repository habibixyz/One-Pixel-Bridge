import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { getStageInfo, SUMMIT_BRIDGES } from '../js/stages.js';
import { ModifierManager } from '../js/modifiers.js';
import { evaluateLanding, evaluateMultiLanding, formatRunEmojiGrid } from '../js/engine.js';

describe('stages.js', () => {
  it('progresses through Parts 1–5 before reaching The Summit at 50 bridges', () => {
    assert.equal(SUMMIT_BRIDGES, 50);

    const p1 = getStageInfo(0);
    assert.equal(p1.part, 1);
    assert.equal(p1.modifiersUnlocked, false);
    assert.equal(p1.atmosphereOverlay, null);

    const p2 = getStageInfo(10);
    assert.equal(p2.part, 2);
    assert.equal(p2.modifiersUnlocked, true);
    assert.ok(p2.atmosphereOverlay);

    const p5 = getStageInfo(49);
    assert.equal(p5.part, 5);
    assert.equal(p5.isMastery, false);
  });

  it('unlocks Endless Mastery at 50 bridges and scales tiers every 25 bridges', () => {
    const m1 = getStageInfo(50);
    assert.equal(m1.isMastery, true);
    assert.equal(m1.masteryTier, 1);
    assert.equal(m1.label, 'SUMMIT · MASTER I');

    const m2 = getStageInfo(75);
    assert.equal(m2.masteryTier, 2);
    assert.equal(m2.label, 'SUMMIT · MASTER II');
    assert.ok(m2.growScale > m1.growScale);
  });
});

describe('modifiers.js', () => {
  it('activates every 5 points for 3 platforms without repeating back-to-back', () => {
    const mgr = new ModifierManager();
    assert.equal(mgr.onStep(4, () => 0), false);
    assert.equal(mgr.active, null);

    assert.equal(mgr.onStep(5, () => 0), true);
    const firstId = mgr.active.id;
    assert.equal(mgr.remaining, 3);

    mgr.onStep(6);
    assert.equal(mgr.remaining, 2);
    mgr.onStep(7);
    assert.equal(mgr.remaining, 1);
    mgr.onStep(8);
    assert.equal(mgr.active, null);

    assert.equal(mgr.onStep(10, () => 0), true);
    assert.notEqual(mgr.active.id, firstId);
  });
});

describe('engine.js', () => {
  const platform = { x: 200, w: 60 }; // center = 230, range [200, 260]

  it('detects One-Pixel Perfect landings within ±6px of center', () => {
    const res = evaluateLanding(100, 130, platform); // tipX = 230
    assert.equal(res.landed, true);
    assert.equal(res.isPerfect, true);
    assert.equal(res.isClutch, false);
  });

  it('detects Clutch saves within 3px of platform edge', () => {
    const res = evaluateLanding(100, 102, platform); // tipX = 202 (2px from left edge)
    assert.equal(res.landed, true);
    assert.equal(res.isPerfect, false);
    assert.equal(res.isClutch, true);
    assert.equal(res.clutchPx, 2);
  });

  it('reports SO CLOSE when missing by <= 8px and TOO SHORT / OVERSHOT otherwise', () => {
    const closeShort = evaluateLanding(100, 95, platform); // tipX = 195 (-5px)
    assert.equal(closeShort.landed, false);
    assert.equal(closeShort.failReason, 'SO CLOSE · 5PX SHORT');

    const farOver = evaluateLanding(100, 180, platform); // tipX = 280 (+20px)
    assert.equal(farOver.landed, false);
    assert.equal(farOver.failReason, 'OVERSHOT THE LEDGE');
  });

  it('formats run emoji grids and truncates runs > 24 steps', () => {
    assert.equal(formatRunEmojiGrid(['P', 'C', 'O', 'X']), '🟨🟦🟩🟥');
    const longRun = Array.from({ length: 26 }, () => 'O');
    assert.equal(formatRunEmojiGrid(longRun), '…(2) ' + '🟩'.repeat(24));
  });

  it('allows long bridges to skip intermediate pillars and land on further ones', () => {
    const upcoming = [
      { x: 200, w: 60 },
      { x: 340, w: 60 },
      { x: 480, w: 60 },
    ];
    const skipOne = evaluateMultiLanding(100, 270, upcoming); // tipX = 370 (center of 2nd pillar)
    assert.equal(skipOne.landed, true);
    assert.equal(skipOne.isPerfect, true);
    assert.equal(skipOne.landedOffset, 2);
    assert.equal(skipOne.skipped, 1);

    const missAll = evaluateMultiLanding(100, 325, upcoming); // tipX = 425 (25px past 2nd, 55px short of 3rd)
    assert.equal(missAll.landed, false);
  });
});
