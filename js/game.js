import { sound } from './audio.js';
import { THEMES, CHARACTERS, store } from './themes.js';
import { ModifierManager } from './modifiers.js';
import { leaderboard } from './leaderboard.js';
import { stats } from './stats.js';
import { getStageInfo, SUMMIT_BRIDGES } from './stages.js';
import { evaluateMultiLanding, formatRunEmojiGrid, PERFECT_HALF_WIDTH } from './engine.js';
import { DailyTracker, getDailyDateKey, createSeededRng } from './daily.js';

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');

// DOM Elements
const scoreDisplay = document.getElementById('score-display');
const bestDisplay = document.getElementById('best-display');
const comboPill = document.getElementById('combo-pill');
const comboText = document.getElementById('combo-text');
const modifierBadge = document.getElementById('modifier-badge');
const modifierName = document.getElementById('modifier-name');
const startPrompt = document.getElementById('start-prompt');
const perfectCallout = document.getElementById('perfect-callout');

const gameoverModal = document.getElementById('gameover-modal');
const gameoverReason = document.getElementById('gameover-reason');
const finalScoreEl = document.getElementById('final-score');
const finalBestEl = document.getElementById('final-best');
const finalPerfectsEl = document.getElementById('final-perfects');
const newBestBanner = document.getElementById('new-best-banner');
const unlockBanner = document.getElementById('unlock-banner');
const btnRestart = document.getElementById('btn-restart');
const btnShare = document.getElementById('btn-share');
const shareToast = document.getElementById('share-toast');

const btnSound = document.getElementById('btn-sound');
const iconSoundOn = document.getElementById('icon-sound-on');
const iconSoundOff = document.getElementById('icon-sound-off');

const btnThemes = document.getElementById('btn-themes');
const themesModal = document.getElementById('themes-modal');
const btnCloseThemes = document.getElementById('btn-close-themes');
const themesGrid = document.getElementById('themes-grid');
const charactersGrid = document.getElementById('characters-grid');
const lifetimePerfectsEl = document.getElementById('lifetime-perfects');

const btnLeaderboard = document.getElementById('btn-leaderboard');
const leaderboardModal = document.getElementById('leaderboard-modal');
const btnCloseLeaderboard = document.getElementById('btn-close-leaderboard');
const leaderboardList = document.getElementById('leaderboard-list');
const leaderboardModeSub = document.getElementById('leaderboard-mode-sub');
const worldRankBanner = document.getElementById('world-rank-banner');
const submitScoreRow = document.getElementById('submit-score-row');
const playerNameInput = document.getElementById('player-name-input');
const btnSubmitScore = document.getElementById('btn-submit-score');
const submitStatus = document.getElementById('submit-status');

const joinBar = document.getElementById('join-bar');
const joinNameInput = document.getElementById('join-name-input');
const btnJoinSave = document.getElementById('btn-join-save');
const joinError = document.getElementById('join-error');
const playerTag = document.getElementById('player-tag');
const playerTagName = document.getElementById('player-tag-name');
const btnChangeName = document.getElementById('btn-change-name');

const stagePill = document.getElementById('stage-pill');
const summitBadge = document.getElementById('summit-badge');
const gameoverStageEl = document.getElementById('gameover-stage');

const btnModeSolo = document.getElementById('btn-mode-solo');
const btnModeDaily = document.getElementById('btn-mode-daily');
const dailyStreakBadge = document.getElementById('daily-streak-badge');
const btnInstall = document.getElementById('btn-install');

const daily = new DailyTracker();
let deferredInstallPrompt = null;
const statsText = document.getElementById('stats-text');

// Constants
const BRIDGE_GROW_SPEED = 360; // px per second
const WALK_SPEED = 290;
const SHIFT_SPEED = 520;
const PLATFORM_HEIGHT = 240;

const modifiers = new ModifierManager();

// Game State
const state = {
  phase: 'IDLE', // IDLE | GROWING | DROPPING | WALKING | SHIFTING | FALLING | GAMEOVER
  mode: 'solo', // solo | daily
  passedGhost: false,
  width: 0,
  height: 0,
  dpr: 1,
  groundY: 0,

  score: 0,
  bridges: 0,
  perfects: 0,
  combo: 0,
  failReason: 'MISSED THE LEDGE',

  cameraX: 0,
  targetCameraX: 0,
  shakeTime: 0,
  shakeIntensity: 0,
  hitStop: 0,

  platforms: [], // { x, w }
  currentIndex: 0,

  bridge: {
    x: 0,
    length: 0,
    angle: -Math.PI / 2, // -90deg = straight up, 0 = flat right
    angularVel: 0,
    windApplied: 0,
    visible: false,
  },

  runner: {
    x: 0,
    y: 0,
    vy: 0,
    walkPhase: 0,
    targetX: 0,
    willSurvive: false,
    wasPerfect: false,
    wasClutch: false,
    clutchPx: 0,
    scarfPoints: [],
    eyeTrail: [],
  },

  particles: [],
  shockwaves: [],
  popups: [],
  ambientMotes: [],
  clouds: [],
  windLines: [],
  flashAlpha: 0,
  flipProgress: 0,
  lastTime: 0,
  isHolding: false,

  rng: Math.random,
  runHistory: [],
};

function applyThemeToUI(theme) {
  const root = document.documentElement.style;
  if (theme.isLight) {
    root.setProperty('--sky-fg', 'rgba(24, 22, 20, 0.92)');
    root.setProperty('--sky-muted', 'rgba(24, 22, 20, 0.72)');
    root.setProperty('--sky-accent', '#b53127');
    root.setProperty('--sky-kbd-bg', 'rgba(24, 22, 20, 0.08)');
    root.setProperty('--sky-kbd-border', 'rgba(24, 22, 20, 0.24)');
    root.setProperty('--sky-title-shadow', 'none');
    root.setProperty('--sky-subtitle-shadow', 'none');
    root.setProperty('--sky-input-bg', 'rgba(24, 22, 20, 0.06)');
    root.setProperty('--sky-input-border', 'rgba(24, 22, 20, 0.22)');
    root.setProperty('--sky-btn-active-fg', '#eae4d7');
    root.setProperty('--pill-active-border', 'rgba(181, 49, 39, 0.75)');
    root.setProperty('--pill-active-bg', 'rgba(181, 49, 39, 0.14)');
    root.setProperty('--pill-active-fg', '#8f1d14');
    root.setProperty('--pill-badge-bg', 'rgba(181, 49, 39, 0.2)');
    root.setProperty('--pill-badge-fg', '#7a160e');
    root.setProperty('--install-border', 'rgba(15, 118, 110, 0.55)');
    root.setProperty('--install-bg', 'rgba(15, 118, 110, 0.12)');
    root.setProperty('--install-fg', '#0f5e57');
  } else {
    root.setProperty('--sky-fg', 'rgba(255, 255, 255, 0.94)');
    root.setProperty('--sky-muted', 'rgba(255, 255, 255, 0.64)');
    root.setProperty('--sky-accent', theme.accent || '#f5c26b');
    root.setProperty('--sky-kbd-bg', 'rgba(255, 255, 255, 0.14)');
    root.setProperty('--sky-kbd-border', 'rgba(255, 255, 255, 0.24)');
    root.setProperty('--sky-title-shadow', '0 8px 30px rgba(0, 0, 0, 0.35)');
    root.setProperty('--sky-subtitle-shadow', '0 1px 10px rgba(0, 0, 0, 0.72)');
    root.setProperty('--sky-input-bg', 'rgba(255, 255, 255, 0.08)');
    root.setProperty('--sky-input-border', 'rgba(255, 255, 255, 0.22)');
    root.setProperty('--sky-btn-active-fg', '#0d111a');
    root.setProperty('--pill-active-border', 'rgba(245, 194, 107, 0.7)');
    root.setProperty('--pill-active-bg', 'rgba(245, 194, 107, 0.18)');
    root.setProperty('--pill-active-fg', '#f5c26b');
    root.setProperty('--pill-badge-bg', 'rgba(245, 194, 107, 0.25)');
    root.setProperty('--pill-badge-fg', '#fde68a');
    root.setProperty('--install-border', 'rgba(110, 231, 183, 0.5)');
    root.setProperty('--install-bg', 'rgba(110, 231, 183, 0.14)');
    root.setProperty('--install-fg', '#6ee7b7');
  }

  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme && theme.skyTop) {
    metaTheme.setAttribute('content', theme.skyTop);
  }
  const appleBar = document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]');
  if (appleBar) {
    appleBar.setAttribute('content', theme.isLight ? 'default' : 'black-translucent');
  }
  if (theme.platform) {
    document.body.style.backgroundColor = theme.platform;
  }
}

function getAnchorLeft() {
  return state.width < 520 ? 32 : Math.max(48, Math.floor(state.width * 0.16));
}

function resize() {
  state.dpr = Math.min(window.devicePixelRatio || 1, 2);
  state.width = window.innerWidth;
  state.height = window.innerHeight;
  canvas.width = Math.floor(state.width * state.dpr);
  canvas.height = Math.floor(state.height * state.dpr);
  state.groundY = Math.floor(state.height * 0.66);

  if (state.phase !== 'FALLING' && state.phase !== 'GAMEOVER') {
    state.runner.y = state.groundY;
  }

  if (state.ambientMotes.length === 0) {
    initAmbientMotes();
  }
  if (state.clouds.length === 0) {
    initClouds();
  }
  if (state.platforms.length > 0) {
    fillUpcomingPlatforms();
  }
}

function initClouds() {
  state.clouds = [];
  const count = state.width < 520 ? 3 : 5;
  for (let i = 0; i < count; i++) {
    state.clouds.push({
      x: (state.width / count) * i + Math.random() * 120,
      y: state.height * (0.12 + Math.random() * 0.24),
      w: 90 + Math.random() * 110,
      h: 18 + Math.random() * 14,
      vx: -6 - Math.random() * 8,
      alpha: 0.05 + Math.random() * 0.06,
    });
  }
}

function initAmbientMotes() {
  state.ambientMotes = [];
  for (let i = 0; i < 24; i++) {
    state.ambientMotes.push({
      x: Math.random() * state.width,
      y: Math.random() * state.height * 0.85,
      r: 0.8 + Math.random() * 1.6,
      vx: -8 - Math.random() * 14,
      vy: -3 + Math.random() * 6,
      alpha: 0.15 + Math.random() * 0.35,
    });
  }
}

function vibrate(pattern) {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(pattern);
    } catch (_) {
      // Ignore haptic errors on unsupported browsers
    }
  }
}

function spawnNextPlatform() {
  const prev = state.platforms[state.platforms.length - 1];
  const stage = getStageInfo(state.bridges);
  const minGap = state.width < 520 ? 36 : Math.max(48, Math.min(80, state.width * 0.08));
  const maxGap = Math.min(240, state.width * (state.width < 520 ? 0.52 : 0.40)) * stage.gapScale;
  const gap = minGap + state.rng() * Math.max(24, maxGap - minGap);

  const activeMod = modifiers.active;
  const modWidthScale = activeMod ? activeMod.targetWidthScale : 1.0;
  const baseMinW = 44;
  const baseMaxW = 108;
  const w = Math.max(
    24,
    (baseMinW + state.rng() * (baseMaxW - baseMinW)) * stage.widthScale * modWidthScale
  );

  const x = prev.x + prev.w + gap;
  const driftAmp = activeMod && activeMod.driftAmp ? activeMod.driftAmp : 0;
  const driftSpeed = activeMod && activeMod.driftSpeed ? activeMod.driftSpeed : 0;

  state.platforms.push({
    x,
    baseX: x,
    w,
    bridgeIndex: (prev.bridgeIndex || 0) + 1,
    driftAmp,
    driftSpeed,
    driftPhase: driftAmp > 0 ? state.rng() * Math.PI * 2 : 0,
  });
}

function fillUpcomingPlatforms() {
  const maxAhead = 5;
  while (state.platforms.length - 1 - state.currentIndex < maxAhead) {
    spawnNextPlatform();
  }
}

function syncDailyUI() {
  btnModeSolo.classList.toggle('active', state.mode === 'solo');
  btnModeDaily.classList.toggle('active', state.mode === 'daily');
  if (daily.data.streak > 0) {
    dailyStreakBadge.textContent = `${daily.data.streak}d`;
    dailyStreakBadge.classList.remove('hidden');
  } else {
    dailyStreakBadge.classList.add('hidden');
  }
}

function resetGame() {
  sound.stopStretch();
  modifiers.reset();
  state.rng = state.mode === 'daily' ? createSeededRng(`OPB-${getDailyDateKey()}`) : Math.random;
  state.passedGhost = false;

  summitBadge.classList.toggle('hidden', !store.data.summitReached);
  syncPlayerNameUI();
  syncDailyUI();

  state.phase = 'IDLE';
  state.score = 0;
  state.bridges = 0;
  state.perfects = 0;
  state.combo = 0;
  state.runHistory = [];
  state.isHolding = false;
  state.hitStop = 0;
  state.shakeTime = 0;
  state.flipProgress = 0;
  state.flashAlpha = 0;
  state.particles = [];
  state.shockwaves = [];
  state.popups = [];
  state.windLines = [];
  sound.setMusicIntensity(0, 1);
  sound.unduckMusic();

  const anchorLeft = getAnchorLeft();
  const firstW = state.width < 520 ? 74 : 86;

  state.platforms = [{ x: anchorLeft, baseX: anchorLeft, w: firstW, bridgeIndex: 0, driftAmp: 0, driftSpeed: 0, driftPhase: 0 }];
  state.currentIndex = 0;
  state.cameraX = 0;
  state.targetCameraX = 0;
  fillUpcomingPlatforms();

  const first = state.platforms[0];
  state.runner.x = first.x + first.w - 16;
  state.runner.y = state.groundY;
  state.runner.vy = 0;
  state.runner.walkPhase = 0;
  state.runner.scarfPoints = Array.from({ length: 6 }, (_, i) => ({
    x: state.runner.x - i * 4,
    y: state.runner.y - 20,
  }));
  state.runner.eyeTrail = [];

  state.bridge.x = first.x + first.w;
  state.bridge.length = 0;
  state.bridge.angle = -Math.PI / 2;
  state.bridge.angularVel = 0;
  state.bridge.visible = false;

  updateHUD();
  startPrompt.classList.remove('hidden');
  gameoverModal.classList.add('hidden');
  shareToast.classList.add('hidden');
}

function getTargetBestBridges() {
  if (state.mode === 'daily') {
    return daily.getTodayBest().bridges;
  }
  return store.data.bestBridges || 0;
}

function updateHUD() {
  scoreDisplay.textContent = String(state.score);
  const modeBest = state.mode === 'daily' ? daily.getTodayBest().score : store.data.bestScore;
  bestDisplay.textContent = String(Math.max(modeBest, state.score));

  if (state.combo >= 2) {
    comboPill.classList.remove('hidden');
    comboText.textContent = `PERFECT x${state.combo}`;
  } else {
    comboPill.classList.add('hidden');
  }

  if (modifiers.active) {
    modifierBadge.classList.remove('hidden');
    modifierName.textContent = `${modifiers.active.name} (${modifiers.remaining})`;
  } else {
    modifierBadge.classList.add('hidden');
  }

  const stage = getStageInfo(state.bridges);
  stagePill.textContent = state.mode === 'daily' ? `DAILY · ${stage.label}` : stage.label;
}

let calloutTimer = null;

function showCallout(text) {
  if (calloutTimer) {
    clearTimeout(calloutTimer);
    calloutTimer = null;
  }
  perfectCallout.textContent = text;
  perfectCallout.classList.add('hidden');
  // Restart CSS animation cleanly
  void perfectCallout.offsetWidth;
  perfectCallout.classList.remove('hidden');
  calloutTimer = setTimeout(() => {
    perfectCallout.classList.add('hidden');
    calloutTimer = null;
  }, 1460);
}

function spawnBurst(x, y, color, count = 14) {
  for (let i = 0; i < count; i++) {
    const angle = -Math.PI + Math.random() * Math.PI;
    const speed = 60 + Math.random() * 190;
    state.particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 40,
      r: 1.8 + Math.random() * 2.6,
      life: 0.45 + Math.random() * 0.35,
      maxLife: 0.8,
      color,
    });
  }
}

function syncPlayerNameUI() {
  const saved = leaderboard.getSavedName();
  if (saved) {
    joinBar.classList.add('hidden');
    playerTag.classList.remove('hidden');
    playerTagName.textContent = saved;
  } else {
    joinBar.classList.remove('hidden');
    playerTag.classList.add('hidden');
  }
}

function beginHold() {
  if (!themesModal.classList.contains('hidden')) return;
  if (!leaderboardModal.classList.contains('hidden')) return;
  if (document.activeElement === joinNameInput) return;
  if (state.phase === 'GAMEOVER') return;
  if (state.phase !== 'IDLE') return;

  state.isHolding = true;
  state.phase = 'GROWING';
  startPrompt.classList.add('hidden');

  if (state.score === 0 && state.currentIndex === 0) {
    stats.recordPlay();
  }

  sound.startMusic();
  sound.unduckMusic();

  const curr = state.platforms[state.currentIndex];
  state.bridge.x = curr.x + curr.w;
  state.bridge.length = 2;
  state.bridge.angle = -Math.PI / 2;
  state.bridge.angularVel = 0;
  state.bridge.windApplied = 0;
  state.bridge.visible = true;

  sound.startStretch();
}

function endHold() {
  if (!state.isHolding) return;
  state.isHolding = false;
  if (state.phase !== 'GROWING') return;

  sound.stopStretch();
  state.phase = 'DROPPING';
  state.bridge.angularVel = 0.8;

  // Apply Crosswind modifier if active
  if (modifiers.active && modifiers.active.windOffsetRange > 0) {
    const range = modifiers.active.windOffsetRange;
    const delta = (state.rng() * 2 - 1) * range;
    state.bridge.windApplied = delta;
    state.bridge.length = Math.max(12, state.bridge.length + delta);

    // Visual wind streaks
    for (let i = 0; i < 6; i++) {
      state.windLines.push({
        x: state.bridge.x + (Math.random() - 0.5) * 140,
        y: state.groundY - 40 - Math.random() * 120,
        len: 40 + Math.random() * 50,
        vx: delta > 0 ? 460 : -460,
        life: 0.4,
      });
    }
  }
}

function evaluateBridgeDrop() {
  sound.playDrop();
  const upcoming = state.platforms.slice(state.currentIndex + 1);
  const result = evaluateMultiLanding(state.bridge.x, state.bridge.length, upcoming);

  state.runner.willSurvive = result.landed;
  state.runner.wasPerfect = result.isPerfect;
  state.runner.wasClutch = result.isClutch;
  state.runner.clutchPx = result.clutchPx;
  state.runner.targetX = result.targetX;
  state.runner.landedOffset = result.landedOffset;
  state.runner.skipped = result.skipped;
  if (!result.landed) {
    state.failReason = result.failReason;
  }

  state.phase = 'WALKING';
}

function finishCrossing() {
  const theme = store.getActiveTheme();

  if (!state.runner.willSurvive) {
    state.runHistory.push('X');
    state.phase = 'FALLING';
    state.runner.vy = 0;
    state.shakeTime = 0.22;
    state.shakeIntensity = 6;
    sound.playFail();
    vibrate([25, 35, 25]);
    return;
  }

  const prevStage = getStageInfo(state.bridges);
  const offset = state.runner.landedOffset || 1;
  const skipped = state.runner.skipped || 0;
  state.bridges += offset;
  const nextStage = getStageInfo(state.bridges);
  const next = state.platforms[state.currentIndex + offset];
  const landX = next.x + next.w / 2;

  if (state.runner.wasPerfect) {
    state.runHistory.push('P');
    state.combo += 1;
    state.perfects += 1;
    const bonus = Math.min(4, 1 + state.combo);
    state.score += bonus;
    state.hitStop = 0.055;
    state.shakeTime = 0.16;
    state.shakeIntensity = 4;
    sound.playPerfect(state.combo);
    vibrate(18);
    showCallout(`+${bonus} ONE-PIXEL PERFECT`);

    spawnBurst(landX, state.groundY, theme.accent, state.combo >= 3 ? 24 : 18);
    state.shockwaves.push({ x: landX, y: state.groundY, r: 4, maxR: 56 + state.combo * 8, life: 0.42, maxLife: 0.42, color: theme.accent });
    state.popups.push({ x: landX, y: state.groundY - 22, text: `+${bonus} PERFECT`, color: theme.accent, life: 1.35, maxLife: 1.35, big: true });
  } else if (state.runner.wasClutch) {
    state.runHistory.push('C');
    state.combo = 0;
    state.score += 2;
    state.shakeTime = 0.1;
    state.shakeIntensity = 2.5;
    sound.playLand();
    vibrate(10);
    showCallout(`+2 CLUTCH · ${state.runner.clutchPx}PX SAVE`);
    state.shockwaves.push({ x: landX, y: state.groundY, r: 4, maxR: 40, life: 0.34, maxLife: 0.34, color: theme.scarf });
    state.popups.push({ x: landX, y: state.groundY - 22, text: '+2 CLUTCH', color: theme.scarf, life: 1.25, maxLife: 1.25, big: true });
  } else {
    state.runHistory.push('O');
    state.combo = 0;
    state.score += 1;
    sound.playLand();
    state.popups.push({ x: landX, y: state.groundY - 18, text: '+1', color: theme.bridge, life: 0.95, maxLife: 0.95, big: false });
  }

  if (skipped > 0) {
    const skipBonus = skipped * 2;
    state.score += skipBonus;
    showCallout(`MEGA SKIP ×${skipped + 1} · +${skipBonus}`);
    state.popups.push({ x: landX, y: state.groundY - 46, text: `SKIP +${skipBonus}`, color: theme.accent, life: 1.25, maxLife: 1.25, big: true });
  }

  const ghostBridge = getTargetBestBridges();
  if (!state.passedGhost && ghostBridge > 0 && state.bridges > ghostBridge) {
    state.passedGhost = true;
    showCallout('NEW RECORD PACE!');
  }

  if (state.bridges === SUMMIT_BRIDGES) {
    sound.playPerfect(5);
    vibrate([20, 40, 30]);
    state.flashAlpha = 0.42;
    showCallout('THE SUMMIT! ENDLESS MASTERY UNLOCKED');
    spawnBurst(landX, state.groundY - 24, theme.accent, 32);
    state.shockwaves.push({ x: landX, y: state.groundY, r: 6, maxR: 120, life: 0.65, maxLife: 0.65, color: theme.accent });
  } else if (nextStage.part !== prevStage.part || nextStage.masteryTier > prevStage.masteryTier) {
    sound.playModifier();
    state.flashAlpha = 0.2;
    state.shockwaves.push({ x: landX, y: state.groundY, r: 6, maxR: 85, life: 0.5, maxLife: 0.5, color: theme.accent });
    showCallout(`LEVEL UP · ${nextStage.isMastery ? nextStage.name.toUpperCase() : `PART ${nextStage.part}: ${nextStage.name.toUpperCase()}`}`);
  }

  sound.setMusicIntensity(state.combo, nextStage.part);

  if (nextStage.modifiersUnlocked) {
    const startedMod = modifiers.onStep(state.score, state.rng);
    if (startedMod) {
      sound.playModifier();
    }
  }

  updateHUD();

  // Advance camera to align landed platform to anchor
  state.currentIndex += offset;
  const newCurr = state.platforms[state.currentIndex];
  const anchorLeft = getAnchorLeft();
  state.targetCameraX = newCurr.x - anchorLeft;
  fillUpcomingPlatforms();
  state.phase = 'SHIFTING';
}

function triggerGameOver() {
  state.phase = 'GAMEOVER';
  sound.duckMusic();

  btnRestart.innerHTML = 'Play Again <kbd>Space</kbd>';

  const { isNewBest, newlyUnlockedThemes, newlyUnlockedCharacters } = store.recordRun(
    state.score,
    state.perfects,
    state.bridges
  );
  const dailyResult = state.mode === 'daily' ? daily.recordRun(state.score, state.bridges) : null;
  syncDailyUI();
  updateHUD();

  const stage = getStageInfo(state.bridges);
  gameoverReason.textContent = state.failReason;
  gameoverStageEl.textContent = `${state.mode === 'daily' ? `DAILY (${getDailyDateKey()}) · ` : ''}${stage.isMastery ? `SUMMIT · ${stage.name.toUpperCase()}` : `PART ${stage.part} · ${stage.name.toUpperCase()}`} · BRIDGE ${state.bridges}`;
  finalScoreEl.textContent = String(state.score);
  finalBestEl.textContent = String(state.mode === 'daily' && dailyResult ? dailyResult.bestDailyScore : store.data.bestScore);
  finalPerfectsEl.textContent = String(state.perfects);

  if (state.mode === 'daily' && dailyResult) {
    newBestBanner.textContent = dailyResult.isNewDailyBest
      ? `NEW DAILY BEST · ${dailyResult.streak}D STREAK`
      : `DAILY STREAK: ${dailyResult.streak}D`;
    newBestBanner.classList.remove('hidden');
  } else if (isNewBest && state.score > 0) {
    newBestBanner.textContent = 'NEW PERSONAL BEST';
    newBestBanner.classList.remove('hidden');
  } else {
    newBestBanner.classList.add('hidden');
  }

  const unlockedNames = [
    ...newlyUnlockedCharacters.map((c) => c.name),
    ...newlyUnlockedThemes.map((t) => t.name),
  ];
  if (unlockedNames.length > 0) {
    unlockBanner.textContent = `UNLOCKED: ${unlockedNames.join(' · ')} — TAP TO EQUIP`;
    unlockBanner.classList.remove('hidden');
  } else {
    unlockBanner.classList.add('hidden');
  }

  worldRankBanner.classList.add('hidden');
  submitStatus.classList.add('hidden');
  const savedName = leaderboard.getSavedName();
  playerNameInput.value = savedName;

  if (state.score > 0 && savedName) {
    // Auto-submit score & unlock progress for named players
    submitScoreRow.classList.add('hidden');
    leaderboard
      .submitScore(savedName, state.score, state.perfects, store.data)
      .then(({ rank, topPct }) => {
        worldRankBanner.textContent = `WORLD RANK #${rank} · TOP ${topPct}%`;
        worldRankBanner.classList.remove('hidden');
        submitStatus.textContent = `Posted as ${savedName}`;
        submitStatus.classList.remove('hidden');
      })
      .catch(() => {
        submitScoreRow.classList.remove('hidden');
        btnSubmitScore.disabled = false;
        btnSubmitScore.textContent = 'Post Score';
      });
  } else if (state.score > 0) {
    submitScoreRow.classList.remove('hidden');
    btnSubmitScore.disabled = false;
    btnSubmitScore.textContent = 'Post Score';
    leaderboard
      .getRankSummary(state.score)
      .then(({ rank, topPct }) => {
        worldRankBanner.textContent = `WORLD RANK #${rank} · TOP ${topPct}%`;
        worldRankBanner.classList.remove('hidden');
      })
      .catch(() => { });
  } else {
    submitScoreRow.classList.add('hidden');
  }

  gameoverModal.classList.remove('hidden');
}

// Update Loop
function update(dt) {
  // Ambient motes always drift
  for (const m of state.ambientMotes) {
    m.x += m.vx * dt;
    m.y += m.vy * dt;
    if (m.x < -10) m.x = state.width + 10;
    if (m.y < -10) m.y = state.height * 0.85;
    if (m.y > state.height * 0.9) m.y = 0;
  }

  for (const c of state.clouds) {
    c.x += c.vx * dt;
    if (c.x + c.w < -40) {
      c.x = state.width + 40;
    }
  }

  // Particles
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const p = state.particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 420 * dt;
    p.life -= dt;
    if (p.life <= 0) state.particles.splice(i, 1);
  }

  for (const c of state.clouds) {
    c.x += c.vx * dt;
    if (c.x + c.w < -40) {
      c.x = state.width + 40;
    }
  }

  // Wind lines
  for (let i = state.windLines.length - 1; i >= 0; i--) {
    const w = state.windLines[i];
    w.x += w.vx * dt;
    w.life -= dt;
    if (w.life <= 0) state.windLines.splice(i, 1);
  }

  // Shockwaves
  for (let i = state.shockwaves.length - 1; i >= 0; i--) {
    const s = state.shockwaves[i];
    s.life -= dt;
    const progress = 1 - Math.max(0, s.life / s.maxLife);
    s.r = s.maxR * progress;
    if (s.life <= 0) state.shockwaves.splice(i, 1);
  }

  // Floating popups
  for (let i = state.popups.length - 1; i >= 0; i--) {
    const p = state.popups[i];
    p.y -= 36 * dt;
    p.life -= dt;
    if (p.life <= 0) state.popups.splice(i, 1);
  }

  if (state.flashAlpha > 0) {
    state.flashAlpha = Math.max(0, state.flashAlpha - dt * 1.8);
  }

  // Smooth gravity flip interpolation
  const wantFlip = modifiers.active && modifiers.active.gravityFlip ? 1 : 0;
  state.flipProgress += (wantFlip - state.flipProgress) * Math.min(1, dt * 8);

  if (state.shakeTime > 0) {
    state.shakeTime = Math.max(0, state.shakeTime - dt);
  }

  if (state.hitStop > 0) {
    state.hitStop = Math.max(0, state.hitStop - dt);
    return;
  }

  // Oscillate any drifting ledges while player is aiming
  if (state.phase === 'IDLE' || state.phase === 'GROWING') {
    const nowSec = performance.now() * 0.001;
    for (let i = state.currentIndex + 1; i < state.platforms.length; i++) {
      const p = state.platforms[i];
      if (p.driftAmp > 0) {
        p.x = p.baseX + Math.sin(nowSec * p.driftSpeed + p.driftPhase) * p.driftAmp;
      }
    }
  }

  if (state.phase === 'GROWING') {
    const stage = getStageInfo(state.bridges);
    const modMult = modifiers.active ? modifiers.active.lengthMultiplier : 1.0;
    state.bridge.length += BRIDGE_GROW_SPEED * stage.growScale * modMult * dt;
    sound.updateStretch(state.bridge.length);

    // Cap bridge length so it can't grow infinitely off-screen
    if (state.bridge.length > state.height * 0.72) {
      endHold();
    }
  } else if (state.phase === 'DROPPING') {
    state.bridge.angularVel += 18 * dt;
    state.bridge.angle += state.bridge.angularVel * dt;
    if (state.bridge.angle >= 0) {
      state.bridge.angle = 0;
      evaluateBridgeDrop();
    }
  } else if (state.phase === 'WALKING') {
    state.runner.x += WALK_SPEED * dt;
    state.runner.walkPhase += dt * 16;

    if (state.runner.x >= state.runner.targetX) {
      state.runner.x = state.runner.targetX;
      finishCrossing();
    }
  } else if (state.phase === 'SHIFTING') {
    const diff = state.targetCameraX - state.cameraX;
    const step = Math.min(diff, SHIFT_SPEED * dt);
    state.cameraX += step;
    if (diff - step <= 0.5) {
      state.cameraX = state.targetCameraX;
      state.bridge.visible = false;
      state.phase = 'IDLE';

      // Prune old off-screen platforms to keep memory flat
      while (state.currentIndex > 2) {
        state.platforms.shift();
        state.currentIndex -= 1;
      }
    }
  } else if (state.phase === 'FALLING') {
    state.runner.vy += 1500 * dt;
    state.runner.y += state.runner.vy * dt;
    state.bridge.angle = Math.min(Math.PI / 2, state.bridge.angle + 7 * dt);

    if (state.runner.y > state.height + 90) {
      triggerGameOver();
    }
  }

  // Update runner scarf physics
  const headX = state.runner.x - 2;
  const headY = state.runner.y - 22 + Math.sin(state.runner.walkPhase) * 1.5;
  const pts = state.runner.scarfPoints;
  if (pts.length > 0) {
    pts[0].x = headX;
    pts[0].y = headY;
    for (let i = 1; i < pts.length; i++) {
      const prev = pts[i - 1];
      const curr = pts[i];
      const targetX = prev.x - 5.5;
      const targetY = prev.y + Math.sin(performance.now() * 0.008 + i * 0.9) * 1.4;
      curr.x += (targetX - curr.x) * Math.min(1, dt * 18);
      curr.y += (targetY - curr.y) * Math.min(1, dt * 18);
    }
  }

  // Update shining eye trail when moving
  const isMoving = state.phase === 'WALKING' || state.phase === 'FALLING';
  if (isMoving) {
    const walkBob = state.phase === 'WALKING' ? Math.abs(Math.sin(state.runner.walkPhase)) * 2.5 : 0;
    state.runner.eyeTrail.push({
      x: state.runner.x + 4,
      y: state.runner.y - 29.5 - walkBob,
      life: 0.26,
      maxLife: 0.26,
    });
    if (state.runner.eyeTrail.length > 16) {
      state.runner.eyeTrail.shift();
    }
  }
  for (const t of state.runner.eyeTrail) {
    t.life -= dt;
  }
  state.runner.eyeTrail = state.runner.eyeTrail.filter((t) => t.life > 0);
}

// Render Helpers
function drawMountainLayer(color, parallax, baseHeight, amp, freq) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, state.height);

  const offset = state.cameraX * parallax;
  const step = 42;
  for (let x = 0; x <= state.width + step; x += step) {
    const wx = x + offset;
    const h =
      Math.sin(wx * freq) * amp +
      Math.sin(wx * freq * 2.3 + 1.4) * (amp * 0.45);
    ctx.lineTo(x, baseHeight - h);
  }

  ctx.lineTo(state.width, state.height);
  ctx.closePath();
  ctx.fill();
}

function render() {
  const theme = store.getActiveTheme();

  ctx.save();
  ctx.scale(state.dpr, state.dpr);

  // Gravity flip transform
  if (state.flipProgress > 0.001) {
    const scaleY = 1 - state.flipProgress * 2;
    ctx.translate(0, state.height / 2);
    ctx.scale(1, scaleY);
    ctx.translate(0, -state.height / 2);
  }

  // Screen shake
  if (state.shakeTime > 0) {
    const mag = state.shakeIntensity * (state.shakeTime / 0.22);
    ctx.translate((Math.random() - 0.5) * mag * 2, (Math.random() - 0.5) * mag * 2);
  }

  // Sky Gradient
  const skyGrad = ctx.createLinearGradient(0, 0, 0, state.height);
  skyGrad.addColorStop(0, theme.skyTop);
  skyGrad.addColorStop(1, theme.skyBottom);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, state.width, state.height);

  // Subtle stage atmosphere tint as player climbs Parts 2–5 / Mastery
  const stage = getStageInfo(state.bridges);
  if (stage.atmosphereOverlay) {
    ctx.fillStyle = stage.atmosphereOverlay;
    ctx.fillRect(0, 0, state.width, state.height);
  }

  // Sun / Moon disc + radial halo
  const sunX = state.width * 0.74;
  const sunY = state.height * 0.28;
  const sunR = Math.min(state.width, state.height) * 0.085;
  const haloR = sunR * (2.2 + Math.min(1.4, state.combo * 0.22));
  const haloGrad = ctx.createRadialGradient(sunX, sunY, sunR * 0.4, sunX, sunY, haloR);
  haloGrad.addColorStop(0, theme.sunColor);
  haloGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.save();
  ctx.globalAlpha = 0.28 + Math.min(0.25, state.combo * 0.05);
  ctx.fillStyle = haloGrad;
  ctx.beginPath();
  ctx.arc(sunX, sunY, haloR, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = theme.sunColor;
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
  ctx.fill();

  // Soft Drifting Clouds (using universal ellipse for full mobile compatibility)
  for (const c of state.clouds) {
    ctx.save();
    ctx.fillStyle = theme.isLight ? `rgba(255, 255, 255, ${c.alpha * 3.5})` : `rgba(255, 255, 255, ${c.alpha})`;
    ctx.beginPath();
    ctx.ellipse(c.x + c.w * 0.5, c.y + c.h * 0.5, c.w * 0.5, c.h * 0.5, 0, 0, Math.PI * 2);
    ctx.ellipse(c.x + c.w * 0.45, c.y + c.h * 0.15, c.w * 0.3, c.h * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Subtle Horizon Aura Ribbon behind mountains
  const auraGrad = ctx.createLinearGradient(0, state.groundY - 120, 0, state.groundY + 20);
  auraGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
  auraGrad.addColorStop(0.6, theme.accent);
  auraGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.save();
  ctx.globalAlpha = 0.05 + Math.min(0.08, state.combo * 0.015);
  ctx.fillStyle = auraGrad;
  ctx.fillRect(0, state.groundY - 120, state.width, 140);
  ctx.restore();

  // Parallax Mountains
  drawMountainLayer(theme.mountainFar, 0.08, state.groundY - 40, 48, 0.0042);
  drawMountainLayer(theme.mountainNear, 0.18, state.groundY + 10, 34, 0.0075);

  // Ambient dust motes
  for (const m of state.ambientMotes) {
    ctx.fillStyle = `rgba(255, 255, 255, ${m.alpha})`;
    ctx.beginPath();
    ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // World Space
  ctx.save();
  ctx.translate(-state.cameraX, 0);

  // Platforms
  for (let i = 0; i < state.platforms.length; i++) {
    const p = state.platforms[i];
    ctx.fillStyle = theme.platform;
    ctx.fillRect(p.x, state.groundY, p.w, PLATFORM_HEIGHT + 120);

    // Subtle top edge highlight
    ctx.fillStyle = theme.platformHighlight;
    ctx.fillRect(p.x, state.groundY, p.w, 2);

    // Personal-Best Ghost Flag on the pillar where your record ended
    const ghostBridge = getTargetBestBridges();
    if (ghostBridge > 0 && p.bridgeIndex === ghostBridge) {
      const gx = p.x + p.w * 0.5;
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(gx, state.groundY);
      ctx.lineTo(gx, state.groundY - 34);
      ctx.stroke();

      ctx.fillStyle = theme.accent;
      ctx.beginPath();
      ctx.moveTo(gx, state.groundY - 34);
      ctx.lineTo(gx + 14, state.groundY - 28);
      ctx.lineTo(gx, state.groundY - 22);
      ctx.closePath();
      ctx.fill();

      ctx.font = '700 9px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
      ctx.fillText('BEST', gx, state.groundY - 39);
      ctx.restore();
    }

    // Draw "One-Pixel Perfect" center marker + pulsing beacon on the upcoming target platform
    if (i === state.currentIndex + 1) {
      const cx = p.x + p.w / 2;
      const pulseWave = 0.5 + 0.5 * Math.sin(performance.now() * 0.006);
      const beamAlpha = 0.28 + 0.28 * pulseWave;
      const beamGrad = ctx.createLinearGradient(cx, state.groundY - 54, cx, state.groundY);
      beamGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
      beamGrad.addColorStop(1, theme.accent);
      ctx.save();
      ctx.globalAlpha = beamAlpha;
      ctx.fillStyle = beamGrad;
      ctx.fillRect(cx - PERFECT_HALF_WIDTH, state.groundY - 54, PERFECT_HALF_WIDTH * 2, 54);

      // Subtle pulsing diamond pip above the perfect zone for quick peripheral visibility
      const pipY = state.groundY - 12 - pulseWave * 3;
      const pipR = 3 + pulseWave * 1.2;
      ctx.globalAlpha = 0.65 + 0.35 * pulseWave;
      ctx.fillStyle = theme.accent;
      ctx.beginPath();
      ctx.moveTo(cx, pipY - pipR);
      ctx.lineTo(cx + pipR, pipY);
      ctx.lineTo(cx, pipY + pipR);
      ctx.lineTo(cx - pipR, pipY);
      ctx.closePath();
      ctx.fill();

      ctx.globalAlpha = 1;
      ctx.shadowColor = theme.accent;
      ctx.shadowBlur = 6 + 6 * pulseWave;
      ctx.fillStyle = theme.accent;
      ctx.fillRect(cx - PERFECT_HALF_WIDTH, state.groundY, PERFECT_HALF_WIDTH * 2, 4);
      ctx.restore();
    }
  }

  // Bridge
  if (state.bridge.visible) {
    let alpha = 1;
    if (
      state.phase === 'GROWING' &&
      modifiers.active &&
      modifiers.active.ghostAfter !== null &&
      state.bridge.length > modifiers.active.ghostAfter
    ) {
      const over = state.bridge.length - modifiers.active.ghostAfter;
      alpha = Math.max(0.06, 1 - over / 70);
    }

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(state.bridge.x, state.groundY);
    ctx.rotate(state.bridge.angle);
    if (state.phase === 'GROWING' && alpha > 0.3) {
      ctx.shadowColor = theme.accent;
      ctx.shadowBlur = 10;
    }
    ctx.fillStyle = theme.bridge;
    ctx.fillRect(0, -2, state.bridge.length, 4);
    ctx.restore();
  }

  // Wind Streaks
  for (const w of state.windLines) {
    ctx.strokeStyle = `rgba(255, 255, 255, ${w.life * 1.4})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(w.x, w.y);
    ctx.lineTo(w.x + w.len, w.y);
    ctx.stroke();
  }

  // Runner Scarf (glows in Fever Mode at combo >= 3)
  const pts = state.runner.scarfPoints;
  if (pts.length > 1) {
    ctx.save();
    if (state.combo >= 3) {
      ctx.shadowColor = theme.accent;
      ctx.shadowBlur = 12;
    }
    ctx.strokeStyle = theme.scarf;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(pts[i].x, pts[i].y);
    }
    ctx.stroke();
    ctx.restore();
  }

  // Runner Character + In-Run Level-Up Evolutions
  const rx = state.runner.x;
  const ry = state.runner.y;
  const bob = state.phase === 'WALKING' ? Math.abs(Math.sin(state.runner.walkPhase)) * 2.5 : 0;
  const charId = store.getActiveCharacter().id;
  const part = stage.part;

  ctx.save();
  // Part 5 / Mastery / Summit Hero radiant aura
  if (part >= 5 || charId === 'hero') {
    ctx.shadowColor = theme.accent;
    ctx.shadowBlur = part >= 5 ? 14 : 8;
  }

  ctx.fillStyle = theme.runner;
  // Torso / cloak
  ctx.beginPath();
  ctx.moveTo(rx - 8, ry - 4 - bob);
  ctx.lineTo(rx - 4, ry - 24 - bob);
  ctx.lineTo(rx + 5, ry - 24 - bob);
  ctx.lineTo(rx + 8, ry - 4 - bob);
  ctx.closePath();
  ctx.fill();

  // Part 4+ Shoulder armor / knight pauldrons
  if (part >= 4) {
    ctx.fillStyle = theme.accent;
    ctx.fillRect(rx - 6, ry - 24 - bob, 13, 3);
  }

  // Head
  ctx.fillStyle = theme.runner;
  const headY = ry - 29 - bob;
  ctx.beginPath();
  ctx.arc(rx + 1, headY, charId === 'astro' ? 6.8 : 5.5, 0, Math.PI * 2);
  ctx.fill();

  // Character-specific details
  if (charId === 'neko') {
    // Cute cat ears + bouncy tail
    ctx.fillStyle = theme.runner;
    ctx.beginPath();
    ctx.moveTo(rx - 4, headY - 3);
    ctx.lineTo(rx - 3, headY - 10);
    ctx.lineTo(rx + 1, headY - 5);
    ctx.moveTo(rx + 1, headY - 5);
    ctx.lineTo(rx + 5, headY - 10);
    ctx.lineTo(rx + 6, headY - 3);
    ctx.fill();

    ctx.strokeStyle = theme.scarf;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(rx - 6, ry - 9 - bob);
    ctx.quadraticCurveTo(rx - 14, ry - 14 - bob + Math.sin(performance.now() * 0.01) * 3, rx - 11, ry - 20 - bob);
    ctx.stroke();
  } else if (charId === 'astro') {
    // Glowing space visor
    ctx.fillStyle = theme.accent;
    ctx.fillRect(rx + 1, headY - 2, 6, 3.5);
  } else if (charId === 'ninja' || part >= 2) {
    // Anime headband (unlocks automatically in Part 2+ for any character!)
    ctx.fillStyle = theme.scarf;
    ctx.fillRect(rx - 4.5, headY - 3, 11, 2.2);
  }

  // Shining eyes + movement eye-shine trail
  const isMoving = state.phase === 'WALKING' || state.phase === 'FALLING';
  const eyePulse = 0.5 + 0.5 * Math.sin(performance.now() * (isMoving ? 0.022 : 0.006));
  const eyeX = rx + 4;
  const eyeY = headY - 0.5;

  // Luminous trail behind the eyes while moving
  const trail = state.runner.eyeTrail;
  if (trail.length > 1) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.shadowColor = theme.accent;
    ctx.shadowBlur = 10;
    for (let i = 1; i < trail.length; i++) {
      const a = trail[i - 1];
      const b = trail[i];
      const ratio = Math.max(0, b.life / b.maxLife);
      ctx.globalAlpha = ratio * 0.72;
      ctx.strokeStyle = theme.accent;
      ctx.lineWidth = 0.6 + ratio * 2.0;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Glowing eyes (bright core + accent aura, extra flare when moving)
  ctx.save();
  ctx.shadowColor = theme.accent;
  ctx.shadowBlur = isMoving ? 14 + eyePulse * 6 : 7 + eyePulse * 3;
  ctx.fillStyle = theme.accent;
  if (charId !== 'astro') {
    // Sleek glowing eye + subtle trailing glint
    ctx.beginPath();
    ctx.ellipse(eyeX, eyeY, 2.2, 1.35, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(eyeX + 0.4, eyeY - 0.15, 0.85, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Bright glint on Astro's visor
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(rx + 4.5, headY - 0.3, 1.1, 0, Math.PI * 2);
    ctx.fill();
  }

  // 4-point star shine flare when moving
  if (isMoving) {
    const flareR = 4.2 + eyePulse * 2.4;
    ctx.globalAlpha = 0.65 + 0.35 * eyePulse;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(eyeX - flareR, eyeY);
    ctx.lineTo(eyeX + flareR, eyeY);
    ctx.moveTo(eyeX, eyeY - flareR * 0.75);
    ctx.lineTo(eyeX, eyeY + flareR * 0.75);
    ctx.stroke();
  }
  ctx.restore();

  // Part 5+ / Summit Hero Golden Crown / Halo
  if (part >= 5 || charId === 'hero') {
    ctx.fillStyle = theme.accent;
    ctx.beginPath();
    ctx.moveTo(rx - 3, headY - 6);
    ctx.lineTo(rx - 2, headY - 11);
    ctx.lineTo(rx + 1, headY - 7.5);
    ctx.lineTo(rx + 4, headY - 11);
    ctx.lineTo(rx + 5, headY - 6);
    ctx.closePath();
    ctx.fill();
  }

  // Legs
  const legSwing = state.phase === 'WALKING' ? Math.sin(state.runner.walkPhase) * 4.5 : 0;
  ctx.strokeStyle = theme.runner;
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(rx - 2, ry - 5 - bob);
  ctx.lineTo(rx - 2 + legSwing, ry);
  ctx.moveTo(rx + 2, ry - 5 - bob);
  ctx.lineTo(rx + 2 - legSwing, ry);
  ctx.stroke();
  ctx.restore();

  // Particles
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Shockwave Rings
  for (const s of state.shockwaves) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, (s.life / s.maxLife) * 0.75);
    ctx.strokeStyle = s.color;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, Math.PI, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Floating Score Popups
  for (const p of state.popups) {
    const t = Math.max(0, p.life / p.maxLife);
    const alpha = t > 0.55 ? 1 : t / 0.55;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = p.big ? '700 15px "JetBrains Mono", monospace' : '700 13px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    ctx.miterLimit = 2;
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(10, 12, 20, 0.72)';
    ctx.strokeText(p.text, p.x, p.y);
    ctx.fillStyle = p.color;
    ctx.fillText(p.text, p.x, p.y);
    ctx.restore();
  }

  ctx.restore(); // end world space

  // First-bridge onboarding hint (fades out once the first bridge is released)
  if (state.currentIndex === 0 && (state.phase === 'IDLE' || state.phase === 'GROWING')) {
    ctx.save();
    ctx.globalAlpha = state.phase === 'GROWING' ? 0.65 : 0.88;
    ctx.font = '600 11px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    ctx.miterLimit = 2;
    ctx.lineWidth = 3;
    const hintText = 'LAND ON NEXT PILLAR · GLOW = BONUS';
    const hintY = Math.min(state.height - 56, state.groundY + 52);
    ctx.strokeStyle = theme.isLight ? 'rgba(255, 255, 255, 0.88)' : 'rgba(10, 12, 20, 0.78)';
    ctx.strokeText(hintText, state.width / 2, hintY);
    ctx.fillStyle = theme.isLight ? 'rgba(15, 23, 42, 0.92)' : 'rgba(248, 250, 252, 0.92)';
    ctx.fillText(hintText, state.width / 2, hintY);
    ctx.restore();
  }

  // Subtle Chasm Mist at the bottom
  const mistTop = state.groundY + 70;
  if (state.height > mistTop) {
    const mistGrad = ctx.createLinearGradient(0, mistTop, 0, state.height);
    mistGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
    mistGrad.addColorStop(1, theme.isLight ? 'rgba(255, 255, 255, 0.22)' : 'rgba(6, 8, 14, 0.45)');
    ctx.fillStyle = mistGrad;
    ctx.fillRect(0, mistTop, state.width, state.height - mistTop);
  }

  // Level-up / Summit screen flash
  if (state.flashAlpha > 0) {
    ctx.fillStyle = theme.accent;
    ctx.globalAlpha = state.flashAlpha;
    ctx.fillRect(0, 0, state.width, state.height);
    ctx.globalAlpha = 1;
  }

  ctx.restore(); // end dpr/flip
}

function loop(now) {
  if (!state.lastTime) state.lastTime = now;
  const dt = Math.min(0.05, (now - state.lastTime) / 1000);
  state.lastTime = now;

  update(dt);
  render();
  requestAnimationFrame(loop);
}

function getCharacterIconSVG(id) {
  const svgs = {
    traveler: `<svg viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M12 31L15 17H21L24 31H12Z" fill="#e2e8f0"/>
      <circle cx="18" cy="11.5" r="4.5" fill="#e2e8f0"/>
      <path d="M15 16.5C11.5 17.5 9 19 7 18" stroke="#f26a4f" stroke-width="2.8" stroke-linecap="round"/>
    </svg>`,
    neko: `<svg viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M12 31L15 17H21L24 31H12Z" fill="#f8fafc"/>
      <circle cx="18" cy="12.5" r="4.5" fill="#f8fafc"/>
      <path d="M13.5 10L14 5L17.5 8.5L18.5 8.5L22 5L22.5 10Z" fill="#f8fafc"/>
      <path d="M13 25C9.5 23.5 8 20.5 9.5 17.5" stroke="#ff5c8a" stroke-width="2.4" stroke-linecap="round"/>
      <circle cx="19.5" cy="12" r="1" fill="#ff5c8a"/>
    </svg>`,
    ninja: `<svg viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M12 31L15 17H21L24 31H12Z" fill="#cbd5e1"/>
      <circle cx="18" cy="11.5" r="4.5" fill="#cbd5e1"/>
      <rect x="13" y="9" width="10" height="2.4" rx="1" fill="#f43f5e"/>
      <path d="M13 10.2L7 12.5M13 10.8L8 15" stroke="#f43f5e" stroke-width="2" stroke-linecap="round"/>
      <rect x="19" y="11.5" width="2.8" height="1.8" rx="0.5" fill="#22d3ee"/>
    </svg>`,
    astro: `<svg viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M12 31L15 18H21L24 31H12Z" fill="#e2e8f0"/>
      <circle cx="18" cy="11.5" r="6" fill="#e2e8f0"/>
      <rect x="16.5" y="9.5" width="6.5" height="3.8" rx="1.6" fill="#38bdf8"/>
      <path d="M14 19.5H22" stroke="#f59e0b" stroke-width="2.2" stroke-linecap="round"/>
    </svg>`,
    hero: `<svg viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M12 31L15 17H21L24 31H12Z" fill="#f8fafc"/>
      <rect x="13.5" y="17" width="9" height="2.4" rx="1" fill="#f5c26b"/>
      <circle cx="18" cy="12" r="4.5" fill="#f8fafc"/>
      <path d="M13.5 7.5L14.5 3.5L18 6L21.5 3.5L22.5 7.5Z" fill="#f5c26b"/>
      <path d="M15 17.5C11 18.5 8 21 6.5 24" stroke="#f5c26b" stroke-width="2.8" stroke-linecap="round"/>
    </svg>`,
  };
  return svgs[id] || svgs.traveler;
}

// Themes & Characters Modal Rendering
function renderThemesModal() {
  lifetimePerfectsEl.textContent = String(store.data.lifetimePerfects);

  charactersGrid.innerHTML = '';
  CHARACTERS.forEach((char) => {
    const unlocked = store.isCharacterUnlocked(char);
    const active = store.data.activeCharacterId === char.id;

    const item = document.createElement('button');
    item.type = 'button';
    item.className = `theme-item${active ? ' active' : ''}`;

    const badge = document.createElement('div');
    badge.className = 'char-badge';
    badge.innerHTML = getCharacterIconSVG(char.id);

    const name = document.createElement('div');
    name.className = 'theme-name';
    name.textContent = char.name;

    const meta = document.createElement('div');
    meta.className = 'theme-meta';
    meta.textContent = active ? 'ACTIVE' : unlocked ? 'UNLOCKED' : `LOCKED · ${char.priceLabel}`;

    item.appendChild(badge);
    item.appendChild(name);
    item.appendChild(meta);

    item.addEventListener('click', () => {
      if (unlocked) {
        store.selectCharacter(char.id);
        renderThemesModal();
      }
    });

    charactersGrid.appendChild(item);
  });

  themesGrid.innerHTML = '';

  THEMES.forEach((theme) => {
    const unlocked = store.isThemeUnlocked(theme);
    const active = store.data.activeThemeId === theme.id;

    const item = document.createElement('button');
    item.type = 'button';
    item.className = `theme-item${active ? ' active' : ''}`;

    const swatch = document.createElement('div');
    swatch.className = 'theme-swatch';
    swatch.style.background = `linear-gradient(180deg, ${theme.skyTop}, ${theme.skyBottom})`;

    const name = document.createElement('div');
    name.className = 'theme-name';
    name.textContent = theme.name;

    const meta = document.createElement('div');
    meta.className = 'theme-meta';
    if (active) {
      meta.textContent = 'ACTIVE';
    } else if (unlocked) {
      meta.textContent = 'UNLOCKED';
    } else {
      meta.textContent = `LOCKED · ${theme.priceLabel}`;
    }

    item.appendChild(swatch);
    item.appendChild(name);
    item.appendChild(meta);

    item.addEventListener('click', () => {
      if (unlocked) {
        store.selectTheme(theme.id);
        applyThemeToUI(theme);
        renderThemesModal();
      }
    });

    themesGrid.appendChild(item);
  });
}

// Event Listeners
function isInteractiveTarget(target) {
  const el = target instanceof Element ? target : target?.parentElement;
  return Boolean(el && el.closest('button, a, input, textarea, select, .modal-backdrop'));
}

function handlePressStart(e) {
  if (isInteractiveTarget(e.target)) return;
  if (document.activeElement === joinNameInput) {
    joinNameInput.blur();
  }
  if (e.cancelable) e.preventDefault();
  beginHold();
}

window.addEventListener('pointerdown', handlePressStart, { passive: false });
window.addEventListener('pointerup', () => endHold());
window.addEventListener('pointercancel', () => endHold());
window.addEventListener('touchstart', handlePressStart, { passive: false });
window.addEventListener('touchend', () => endHold());
window.addEventListener('touchcancel', () => endHold());

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (!leaderboardModal.classList.contains('hidden')) {
      leaderboardModal.classList.add('hidden');
      return;
    }
    if (!themesModal.classList.contains('hidden')) {
      themesModal.classList.add('hidden');
      return;
    }
  }
  if (e.target === playerNameInput) {
    if (e.key === 'Enter') {
      e.preventDefault();
      btnSubmitScore.click();
    }
    return;
  }
  if (e.target === joinNameInput) {
    if (e.key === 'Enter') {
      e.preventDefault();
      btnJoinSave.click();
    }
    return;
  }
  if (e.repeat) return;
  if (e.code === 'Space' || e.code === 'ArrowUp') {
    e.preventDefault();
    if (state.phase === 'GAMEOVER') {
      btnRestart.click();
    } else {
      beginHold();
    }
  }
});

window.addEventListener('keyup', (e) => {
  if (e.target === playerNameInput || e.target === joinNameInput) return;
  if (e.code === 'Space' || e.code === 'ArrowUp') {
    e.preventDefault();
    endHold();
  }
});

btnRestart.addEventListener('click', () => {
  resetGame();
});

gameoverModal.addEventListener('click', (e) => {
  if (e.target === gameoverModal) {
    resetGame();
  }
});

btnShare.addEventListener('click', async () => {
  const emojiGrid = formatRunEmojiGrid(state.runHistory);
  const stage = getStageInfo(state.bridges);
  const stageTag = stage.isMastery ? `Summit ${stage.name}` : `Part ${stage.part}: ${stage.name}`;
  const rankLine = !worldRankBanner.classList.contains('hidden')
    ? ` | ${worldRankBanner.textContent}`
    : '';
  const text = `One-Pixel Bridge · ${stageTag}\nScore: ${state.score} | Bridges: ${state.bridges} | Perfects: ${state.perfects}${rankLine}${emojiGrid ? `\n${emojiGrid}` : ''}`;

  if (navigator.share) {
    try {
      await navigator.share({ title: 'One-Pixel Bridge', text });
      return;
    } catch (_) {
      // User cancelled or share failed; fall back to clipboard
    }
  }

  try {
    await navigator.clipboard.writeText(text);
    shareToast.classList.remove('hidden');
    setTimeout(() => shareToast.classList.add('hidden'), 2200);
  } catch (_) {
    // Fallback if clipboard permission is unavailable
  }
});

btnSubmitScore.addEventListener('click', async () => {
  if (state.score <= 0 || btnSubmitScore.disabled) return;
  btnSubmitScore.disabled = true;
  btnSubmitScore.textContent = 'Posting...';
  submitStatus.classList.add('hidden');

  try {
    const { rank, topPct } = await leaderboard.submitScore(
      playerNameInput.value,
      state.score,
      state.perfects,
      store.data
    );
    worldRankBanner.textContent = `WORLD RANK #${rank} · TOP ${topPct}%`;
    worldRankBanner.classList.remove('hidden');
    btnSubmitScore.textContent = 'Posted!';
    submitStatus.textContent = 'Saved to worldwide leaderboard';
    submitStatus.classList.remove('hidden');
  } catch (err) {
    btnSubmitScore.disabled = false;
    btnSubmitScore.textContent = 'Post Score';
    submitStatus.textContent =
      err?.message === 'NAME_TAKEN'
        ? 'That name is already taken — choose another.'
        : 'Could not post score. Try again.';
    submitStatus.classList.remove('hidden');
  }
});

async function openLeaderboardModal() {
  leaderboardModal.classList.remove('hidden');
  leaderboardModeSub.textContent = 'Live worldwide rankings';
  leaderboardList.innerHTML = '<div class="leaderboard-empty">Loading rankings...</div>';

  try {
    const rows = await leaderboard.fetchTopScores(50);
    if (!rows.length) {
      leaderboardList.innerHTML = '<div class="leaderboard-empty">No scores yet. Play a round to claim #1!</div>';
      return;
    }

    const myName = leaderboard.getSavedName().toLowerCase();
    leaderboardList.innerHTML = '';
    rows.forEach((row, idx) => {
      const el = document.createElement('div');
      const isMe = myName && row.player_name.toLowerCase() === myName;
      el.className = `lb-row${isMe ? ' is-me' : ''}`;

      const left = document.createElement('div');
      left.className = 'lb-left';
      const rankSpan = document.createElement('span');
      rankSpan.className = 'lb-rank';
      rankSpan.textContent = `#${idx + 1}`;
      const nameSpan = document.createElement('span');
      nameSpan.className = 'lb-name';
      nameSpan.textContent = row.player_name;
      left.appendChild(rankSpan);
      left.appendChild(nameSpan);

      const right = document.createElement('div');
      right.className = 'lb-right';
      const perfSpan = document.createElement('span');
      perfSpan.className = 'lb-perfects';
      perfSpan.textContent = `${row.perfects}P`;
      const scoreSpan = document.createElement('span');
      scoreSpan.className = 'lb-score';
      scoreSpan.textContent = String(row.score);
      right.appendChild(perfSpan);
      right.appendChild(scoreSpan);

      el.appendChild(left);
      el.appendChild(right);
      leaderboardList.appendChild(el);
    });
  } catch (_) {
    leaderboardList.innerHTML = '<div class="leaderboard-empty">Failed to load leaderboard.</div>';
  }
}

btnLeaderboard.addEventListener('click', openLeaderboardModal);
btnCloseLeaderboard.addEventListener('click', () => {
  leaderboardModal.classList.add('hidden');
});
leaderboardModal.addEventListener('click', (e) => {
  if (e.target === leaderboardModal) {
    leaderboardModal.classList.add('hidden');
  }
});

function syncSoundIcons() {
  iconSoundOn.classList.toggle('hidden', sound.muted);
  iconSoundOff.classList.toggle('hidden', !sound.muted);
}

btnSound.addEventListener('click', () => {
  sound.toggleMute();
  syncSoundIcons();
});

btnThemes.addEventListener('click', () => {
  renderThemesModal();
  themesModal.classList.remove('hidden');
});

unlockBanner.addEventListener('click', () => {
  gameoverModal.classList.add('hidden');
  renderThemesModal();
  themesModal.classList.remove('hidden');
});

btnCloseThemes.addEventListener('click', () => {
  themesModal.classList.add('hidden');
});

themesModal.addEventListener('click', (e) => {
  if (e.target === themesModal) {
    themesModal.classList.add('hidden');
  }
});

btnJoinSave.addEventListener('click', async () => {
  const val = joinNameInput.value.trim();
  if (!val) {
    joinError.textContent = 'Enter a username first.';
    joinError.classList.remove('hidden');
    joinNameInput.focus();
    return;
  }
  joinError.classList.add('hidden');
  btnJoinSave.disabled = true;
  btnJoinSave.textContent = '...';

  try {
    await leaderboard.claimName(val);
    if (leaderboard.lastProfile) {
      store.mergeRemoteProfile(leaderboard.lastProfile);
      updateHUD();
    }
    joinNameInput.blur();
    syncPlayerNameUI();
  } catch (err) {
    joinError.textContent =
      err?.message === 'NAME_TAKEN'
        ? 'That name is already taken — choose another.'
        : `Could not claim name: ${err?.message || 'network error'}`;
    joinError.classList.remove('hidden');
  } finally {
    btnJoinSave.disabled = false;
    btnJoinSave.textContent = 'Claim';
  }
});

btnChangeName.addEventListener('click', () => {
  joinNameInput.value = leaderboard.getSavedName();
  joinBar.classList.remove('hidden');
  playerTag.classList.add('hidden');
  joinNameInput.focus();
});

btnModeSolo.addEventListener('click', (e) => {
  e.stopPropagation();
  if (state.mode !== 'solo') {
    state.mode = 'solo';
    resetGame();
  }
});

btnModeDaily.addEventListener('click', (e) => {
  e.stopPropagation();
  if (state.mode !== 'daily') {
    state.mode = 'daily';
    resetGame();
  }
});

const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;
const isStandalone = window.matchMedia('(display-mode: fullscreen)').matches || window.navigator.standalone === true;
if (isIOS && !isStandalone) {
  btnInstall.classList.remove('hidden');
}

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredInstallPrompt = e;
  btnInstall.classList.remove('hidden');
});

btnInstall.addEventListener('click', async (e) => {
  e.stopPropagation();
  if (deferredInstallPrompt) {
    deferredInstallPrompt.prompt();
    await deferredInstallPrompt.userChoice.catch(() => {});
    deferredInstallPrompt = null;
    btnInstall.classList.add('hidden');
  } else if (isIOS) {
    showCallout('TAP SHARE ↑ → ADD TO HOME SCREEN');
  }
});

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}

window.addEventListener('resize', resize);

// Boot
applyThemeToUI(store.getActiveTheme());
syncSoundIcons();
syncPlayerNameUI();
resize();
resetGame();

stats.start(({ online, plays }) => {
  const playsLabel = plays > 0 ? ` · ${plays.toLocaleString()} plays` : '';
  statsText.textContent = `${online} online${playsLabel}`;
});
requestAnimationFrame(loop);
