import { sound } from './audio.js';
import { THEMES, store } from './themes.js';
import { ModifierManager } from './modifiers.js';
import { leaderboard } from './leaderboard.js';
import { stats } from './stats.js';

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

const btnModeSolo = document.getElementById('btn-mode-solo');
const btnModeDuo = document.getElementById('btn-mode-duo');
const duoPill = document.getElementById('duo-pill');
const startTitleEl = startPrompt.querySelector('.game-title');
const startSubEl = startPrompt.querySelector('.game-subtitle');
const statsText = document.getElementById('stats-text');

// Constants
const BRIDGE_GROW_SPEED = 360; // px per second
const WALK_SPEED = 290;
const SHIFT_SPEED = 520;
const PERFECT_HALF_WIDTH = 6;
const PLATFORM_HEIGHT = 240;

const modifiers = new ModifierManager();

// Game State
const state = {
  phase: 'IDLE', // IDLE | GROWING | DROPPING | WALKING | SHIFTING | FALLING | GAMEOVER
  width: 0,
  height: 0,
  dpr: 1,
  groundY: 0,

  score: 0,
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
    scarfPoints: [],
  },

  particles: [],
  ambientMotes: [],
  windLines: [],
  flipProgress: 0,
  lastTime: 0,
  isHolding: false,

  mode: 'solo', // 'solo' | 'duo'
  duoTurn: 1,
  duoScores: [0, 0],
  duoPerfects: [0, 0],
};

function applyThemeToUI(theme) {
  const root = document.documentElement.style;
  if (theme.isLight) {
    root.setProperty('--sky-fg', 'rgba(24, 22, 20, 0.92)');
    root.setProperty('--sky-muted', 'rgba(24, 22, 20, 0.65)');
    root.setProperty('--sky-accent', '#b53127');
    root.setProperty('--sky-kbd-bg', 'rgba(24, 22, 20, 0.08)');
    root.setProperty('--sky-kbd-border', 'rgba(24, 22, 20, 0.24)');
    root.setProperty('--sky-title-shadow', 'none');
    root.setProperty('--sky-input-bg', 'rgba(24, 22, 20, 0.06)');
    root.setProperty('--sky-input-border', 'rgba(24, 22, 20, 0.22)');
    root.setProperty('--sky-btn-active-fg', '#eae4d7');
  } else {
    root.setProperty('--sky-fg', 'rgba(255, 255, 255, 0.94)');
    root.setProperty('--sky-muted', 'rgba(255, 255, 255, 0.64)');
    root.setProperty('--sky-accent', theme.accent || '#f5c26b');
    root.setProperty('--sky-kbd-bg', 'rgba(255, 255, 255, 0.14)');
    root.setProperty('--sky-kbd-border', 'rgba(255, 255, 255, 0.24)');
    root.setProperty('--sky-title-shadow', '0 8px 30px rgba(0, 0, 0, 0.35)');
    root.setProperty('--sky-input-bg', 'rgba(255, 255, 255, 0.08)');
    root.setProperty('--sky-input-border', 'rgba(255, 255, 255, 0.22)');
    root.setProperty('--sky-btn-active-fg', '#0d111a');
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

function spawnNextPlatform() {
  const prev = state.platforms[state.platforms.length - 1];
  const minGap = state.width < 520 ? 36 : Math.max(48, Math.min(80, state.width * 0.08));
  const maxGap = Math.min(240, state.width * (state.width < 520 ? 0.52 : 0.40));
  const gap = minGap + Math.random() * (maxGap - minGap);

  const activeMod = modifiers.active;
  const widthScale = activeMod ? activeMod.targetWidthScale : 1.0;
  const baseMinW = 44;
  const baseMaxW = 108;
  const w = Math.max(26, (baseMinW + Math.random() * (baseMaxW - baseMinW)) * widthScale);

  state.platforms.push({
    x: prev.x + prev.w + gap,
    w,
  });
}

function resetGame(keepDuoMatch = false) {
  sound.stopStretch();
  modifiers.reset();

  if (!keepDuoMatch) {
    state.duoTurn = 1;
    state.duoScores = [0, 0];
    state.duoPerfects = [0, 0];
    startTitleEl.textContent = 'One-Pixel Bridge';
    startSubEl.innerHTML = 'Hold anywhere or press <kbd>Space</kbd> to grow. Release to drop.';
  }

  state.phase = 'IDLE';
  state.score = 0;
  state.perfects = 0;
  state.combo = 0;
  state.isHolding = false;
  state.hitStop = 0;
  state.shakeTime = 0;
  state.flipProgress = 0;
  state.particles = [];
  state.windLines = [];

  const anchorLeft = getAnchorLeft();
  const firstW = state.width < 520 ? 74 : 86;

  state.platforms = [{ x: anchorLeft, w: firstW }];
  spawnNextPlatform();
  spawnNextPlatform();

  state.currentIndex = 0;
  state.cameraX = 0;
  state.targetCameraX = 0;

  const first = state.platforms[0];
  state.runner.x = first.x + first.w - 16;
  state.runner.y = state.groundY;
  state.runner.vy = 0;
  state.runner.walkPhase = 0;
  state.runner.scarfPoints = Array.from({ length: 6 }, (_, i) => ({
    x: state.runner.x - i * 4,
    y: state.runner.y - 20,
  }));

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

function updateHUD() {
  scoreDisplay.textContent = String(state.score);
  bestDisplay.textContent = String(store.data.bestScore);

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

  if (state.mode === 'duo') {
    const p1 = state.duoTurn === 1 ? state.score : state.duoScores[0];
    const p2 = state.duoTurn === 2 ? state.score : state.duoScores[1];
    duoPill.textContent = `P${state.duoTurn} TURN · P1 ${p1} - ${p2} P2`;
    duoPill.classList.remove('hidden');
  } else {
    duoPill.classList.add('hidden');
  }
}

function showPerfectCallout(points) {
  perfectCallout.textContent = `+${points} ONE-PIXEL PERFECT`;
  perfectCallout.classList.remove('hidden');
  // Restart CSS animation cleanly
  void perfectCallout.offsetWidth;
  perfectCallout.classList.remove('hidden');
  setTimeout(() => {
    perfectCallout.classList.add('hidden');
  }, 760);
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
    const delta = (Math.random() * 2 - 1) * range;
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
  const curr = state.platforms[state.currentIndex];
  const next = state.platforms[state.currentIndex + 1];
  const tipX = state.bridge.x + state.bridge.length;

  const landed = tipX >= next.x && tipX <= next.x + next.w;
  const targetCenter = next.x + next.w / 2;
  const isPerfect = landed && Math.abs(tipX - targetCenter) <= PERFECT_HALF_WIDTH;

  state.runner.willSurvive = landed;
  state.runner.wasPerfect = isPerfect;

  if (landed) {
    state.runner.targetX = next.x + next.w - 16;
  } else {
    state.runner.targetX = tipX + 6;
    state.failReason = tipX < next.x ? 'TOO SHORT' : 'OVERSHOT THE LEDGE';
  }

  state.phase = 'WALKING';
}

function finishCrossing() {
  const theme = store.getActiveTheme();

  if (!state.runner.willSurvive) {
    state.phase = 'FALLING';
    state.runner.vy = 0;
    state.shakeTime = 0.22;
    state.shakeIntensity = 6;
    sound.playFail();
    return;
  }

  if (state.runner.wasPerfect) {
    state.combo += 1;
    state.perfects += 1;
    const bonus = Math.min(4, 1 + state.combo);
    state.score += bonus;
    state.hitStop = 0.055;
    state.shakeTime = 0.16;
    state.shakeIntensity = 4;
    sound.playPerfect(state.combo);
    showPerfectCallout(bonus);

    const next = state.platforms[state.currentIndex + 1];
    spawnBurst(next.x + next.w / 2, state.groundY, theme.accent, 18);
  } else {
    state.combo = 0;
    state.score += 1;
    sound.playLand();
  }

  const startedMod = modifiers.onStep(state.score);
  if (startedMod) {
    sound.playModifier();
  }

  updateHUD();

  // Advance camera to align next platform to anchor
  state.currentIndex += 1;
  spawnNextPlatform();
  const newCurr = state.platforms[state.currentIndex];
  const anchorLeft = getAnchorLeft();
  state.targetCameraX = newCurr.x - anchorLeft;
  state.phase = 'SHIFTING';
}

function triggerGameOver() {
  if (state.mode === 'duo' && state.duoTurn === 1) {
    state.duoScores[0] = state.score;
    state.duoPerfects[0] = state.perfects;
    state.duoTurn = 2;
    startTitleEl.textContent = "Player 2's Turn";
    startSubEl.textContent = `Player 1 scored ${state.score}. Pass the device and beat it!`;
    resetGame(true);
    return;
  }

  state.phase = 'GAMEOVER';

  if (state.mode === 'duo') {
    state.duoScores[1] = state.score;
    state.duoPerfects[1] = state.perfects;
    const [p1, p2] = state.duoScores;
    updateHUD();

    gameoverReason.textContent =
      p1 === p2 ? '2P DUO · TIE GAME!' : p1 > p2 ? '2P DUO · PLAYER 1 WINS!' : '2P DUO · PLAYER 2 WINS!';
    finalScoreEl.textContent = `${p1} - ${p2}`;
    finalBestEl.textContent = String(Math.max(p1, p2));
    finalPerfectsEl.textContent = `${state.duoPerfects[0]}/${state.duoPerfects[1]}`;
    newBestBanner.classList.add('hidden');
    worldRankBanner.classList.add('hidden');
    submitScoreRow.classList.add('hidden');
    submitStatus.classList.add('hidden');
    gameoverModal.classList.remove('hidden');
    return;
  }

  const isNewBest = store.recordRun(state.score, state.perfects);
  updateHUD();

  gameoverReason.textContent = state.failReason;
  finalScoreEl.textContent = String(state.score);
  finalBestEl.textContent = String(store.data.bestScore);
  finalPerfectsEl.textContent = String(state.perfects);

  if (isNewBest && state.score > 0) {
    newBestBanner.classList.remove('hidden');
  } else {
    newBestBanner.classList.add('hidden');
  }

  worldRankBanner.classList.add('hidden');
  submitStatus.classList.add('hidden');
  const savedName = leaderboard.getSavedName();
  playerNameInput.value = savedName;

  if (state.score > 0 && savedName) {
    // Auto-submit score for named players
    submitScoreRow.classList.add('hidden');
    leaderboard
      .submitScore(savedName, state.score, state.perfects)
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
      .catch(() => {});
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

  // Particles
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const p = state.particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 420 * dt;
    p.life -= dt;
    if (p.life <= 0) state.particles.splice(i, 1);
  }

  // Wind lines
  for (let i = state.windLines.length - 1; i >= 0; i--) {
    const w = state.windLines[i];
    w.x += w.vx * dt;
    w.life -= dt;
    if (w.life <= 0) state.windLines.splice(i, 1);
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

  if (state.phase === 'GROWING') {
    const mult = modifiers.active ? modifiers.active.lengthMultiplier : 1.0;
    state.bridge.length += BRIDGE_GROW_SPEED * mult * dt;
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
      if (state.currentIndex > 2) {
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

  // Sun / Moon disc
  const sunX = state.width * 0.74;
  const sunY = state.height * 0.28;
  const sunR = Math.min(state.width, state.height) * 0.085;
  ctx.fillStyle = theme.sunColor;
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
  ctx.fill();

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

    // Draw "One-Pixel Perfect" center marker on the upcoming target platform
    if (i === state.currentIndex + 1) {
      const cx = p.x + p.w / 2;
      ctx.fillStyle = theme.accent;
      ctx.fillRect(cx - PERFECT_HALF_WIDTH, state.groundY, PERFECT_HALF_WIDTH * 2, 4);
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

  // Runner Scarf
  const pts = state.runner.scarfPoints;
  if (pts.length > 1) {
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
  }

  // Runner Silhouette
  const rx = state.runner.x;
  const ry = state.runner.y;
  const bob = state.phase === 'WALKING' ? Math.abs(Math.sin(state.runner.walkPhase)) * 2.5 : 0;

  ctx.fillStyle = theme.runner;
  // Torso / cloak
  ctx.beginPath();
  ctx.moveTo(rx - 8, ry - 4 - bob);
  ctx.lineTo(rx - 4, ry - 24 - bob);
  ctx.lineTo(rx + 5, ry - 24 - bob);
  ctx.lineTo(rx + 8, ry - 4 - bob);
  ctx.closePath();
  ctx.fill();

  // Head
  ctx.beginPath();
  ctx.arc(rx + 1, ry - 29 - bob, 5.5, 0, Math.PI * 2);
  ctx.fill();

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

  // Particles
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  ctx.restore(); // end world space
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

// Themes Modal Rendering
function renderThemesModal() {
  lifetimePerfectsEl.textContent = String(store.data.lifetimePerfects);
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
canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  beginHold();
});

window.addEventListener('pointerup', () => endHold());
window.addEventListener('pointercancel', () => endHold());

window.addEventListener('keydown', (e) => {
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
      resetGame();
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

btnRestart.addEventListener('click', () => resetGame(false));

function setGameMode(mode) {
  state.mode = mode;
  btnModeSolo.classList.toggle('active', mode === 'solo');
  btnModeDuo.classList.toggle('active', mode === 'duo');
  resetGame(false);
}

btnModeSolo.addEventListener('click', () => setGameMode('solo'));
btnModeDuo.addEventListener('click', () => setGameMode('duo'));

btnShare.addEventListener('click', async () => {
  const rankLine = !worldRankBanner.classList.contains('hidden')
    ? ` | ${worldRankBanner.textContent}`
    : '';
  const text = `One-Pixel Bridge (by @ritmir11)\nScore: ${state.score} | Perfects: ${state.perfects}${rankLine}`;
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
      state.perfects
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
    const rows = await leaderboard.fetchTopScores(20);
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
  if (!val) return;
  joinError.classList.add('hidden');
  btnJoinSave.disabled = true;
  btnJoinSave.textContent = '...';

  try {
    await leaderboard.claimName(val);
    syncPlayerNameUI();
  } catch (err) {
    joinError.textContent =
      err?.message === 'NAME_TAKEN'
        ? 'That name is already taken — choose another.'
        : 'Could not claim name (check Firestore rules).';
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
