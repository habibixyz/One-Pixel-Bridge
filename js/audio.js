/**
 * Lightweight procedural Web Audio synthesizer.
 * Zero external audio files; safe on slow devices.
 */
class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    try {
      this.muted = localStorage.getItem('opb_muted') === '1';
    } catch (_) {
      this.muted = false;
    }
    this.stretchOsc = null;
    this.stretchGain = null;
    this.musicRunning = false;
    this.musicMaster = null;
    this.musicFilter = null;
    this.musicTimer = null;
    this.musicStep = 0;
    this.musicIntensity = 0;
  }

  ensureContext() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  toggleMute() {
    this.muted = !this.muted;
    try {
      localStorage.setItem('opb_muted', this.muted ? '1' : '0');
    } catch (_) {
      // ignore storage errors in sandboxed iframes
    }
    if (this.muted) {
      this.stopStretch();
      this.stopMusic();
    }
    return this.muted;
  }

  startMusic() {
    if (this.muted || this.musicRunning) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    this.musicRunning = true;
    const now = ctx.currentTime;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, now);

    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, now);
    master.gain.linearRampToValueAtTime(0.055, now + 0.8);

    filter.connect(master);
    master.connect(ctx.destination);

    this.musicFilter = filter;
    this.musicMaster = master;

    // Warm pentatonic flow sequencer (C4, D4, E4, G4, A4, C5)
    const notes = [261.63, 329.63, 392.0, 440.0, 392.0, 329.63, 293.66, 523.25];
    this.musicTimer = setInterval(() => {
      if (!this.musicRunning || this.muted || !this.ctx || this.ctx.state !== 'running') return;
      const t = this.ctx.currentTime;
      const idx = this.musicStep % notes.length;
      this.musicStep += 1;

      // Play soft pulse note
      const freq = notes[idx] * (this.musicIntensity >= 2 && idx % 4 === 3 ? 1.5 : 1);
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = this.musicIntensity >= 2 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, t);

      const peak = 0.22 + Math.min(0.18, this.musicIntensity * 0.05);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(peak, t + 0.04);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);

      osc.connect(g);
      g.connect(this.musicFilter);
      osc.start(t);
      osc.stop(t + 0.58);

      // Subtle warm bass root every 4 steps
      if (idx % 4 === 0) {
        const bass = this.ctx.createOscillator();
        const bg = this.ctx.createGain();
        bass.type = 'sine';
        bass.frequency.setValueAtTime(idx === 0 ? 130.81 : 98.0, t);
        bg.gain.setValueAtTime(0.0001, t);
        bg.gain.linearRampToValueAtTime(0.28, t + 0.08);
        bg.gain.exponentialRampToValueAtTime(0.0001, t + 1.1);
        bass.connect(bg);
        bg.connect(this.musicFilter);
        bass.start(t);
        bass.stop(t + 1.15);
      }
    }, 420);
  }

  setMusicIntensity(combo = 0, part = 1) {
    this.musicIntensity = Math.min(4, Math.floor(combo / 2) + Math.max(0, part - 1) * 0.5);
    if (!this.musicFilter || !this.ctx || this.muted) return;
    const cutoff = 420 + this.musicIntensity * 140;
    this.musicFilter.frequency.setTargetAtTime(cutoff, this.ctx.currentTime, 0.25);
  }

  duckMusic() {
    if (!this.musicMaster || !this.ctx) return;
    this.musicMaster.gain.setTargetAtTime(0.012, this.ctx.currentTime, 0.15);
  }

  unduckMusic() {
    if (!this.musicMaster || !this.ctx || this.muted) return;
    this.musicMaster.gain.setTargetAtTime(0.055, this.ctx.currentTime, 0.35);
  }

  stopMusic() {
    this.musicRunning = false;
    if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    if (this.musicMaster && this.ctx) {
      try {
        this.musicMaster.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.08);
      } catch (_) {
        // Ignore
      }
    }
    this.musicMaster = null;
    this.musicFilter = null;
  }

  startStretch() {
    const ctx = this.ensureContext();
    if (!ctx || this.stretchOsc) return;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(190, ctx.currentTime);

    gain.gain.setValueAtTime(0.001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.045, ctx.currentTime + 0.05);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();

    this.stretchOsc = osc;
    this.stretchGain = gain;
  }

  updateStretch(lengthPx) {
    if (!this.stretchOsc || !this.ctx || this.muted) return;
    const freq = Math.min(680, 190 + lengthPx * 1.15);
    this.stretchOsc.frequency.setTargetAtTime(freq, this.ctx.currentTime, 0.02);
  }

  stopStretch() {
    if (!this.stretchOsc || !this.ctx) return;
    const now = this.ctx.currentTime;
    try {
      this.stretchGain.gain.cancelScheduledValues(now);
      this.stretchGain.gain.setTargetAtTime(0.0001, now, 0.02);
      this.stretchOsc.stop(now + 0.06);
    } catch (_) {
      // Ignore if already stopped
    }
    this.stretchOsc = null;
    this.stretchGain = null;
    this.musicRunning = false;
    this.musicMaster = null;
    this.musicFilter = null;
    this.musicTimer = null;
    this.musicStep = 0;
    this.musicIntensity = 0;
  }

  playDrop() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.09);

    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  playLand() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(330, now);
    osc.frequency.exponentialRampToValueAtTime(440, now + 0.08);

    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  playPerfect(combo = 1) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Pentatonic scale steps for a pleasant rising chime
    const scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
    const baseFreq = scale[Math.min(combo - 1, scale.length - 1)];

    [baseFreq, baseFreq * 1.5].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.045);

      gain.gain.setValueAtTime(0.001, now + idx * 0.045);
      gain.gain.linearRampToValueAtTime(0.11, now + idx * 0.045 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.045 + 0.34);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.045);
      osc.stop(now + idx * 0.045 + 0.36);
    });
  }

  playModifier() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(440, now);
    osc.frequency.exponentialRampToValueAtTime(660, now + 0.16);

    gain.gain.setValueAtTime(0.05, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.21);
  }

  playFail() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(75, now + 0.32);

    gain.gain.setValueAtTime(0.07, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.35);
  }
}

export const sound = new SoundEngine();
