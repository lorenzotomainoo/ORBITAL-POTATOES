// Tactile Web Audio API sound effects + cozy royalty-free background music

export const BGM_TRACK = {
  title: 'Space Jazz',
  artist: 'Kevin MacLeod',
  source: 'incompetech.com',
  license: 'CC BY 4.0 • No Copyright',
  url: `${import.meta.env.BASE_URL}audio/space-jazz.mp3`,
};

export class SoundEffects {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.muted = false;
    this.masterMuted = false;
    this.volume = 0.85;
    this.musicEnabled = true;
    this.musicVolume = 0.45;
    this.bgm = null;
    this.userInteracted = false;
    this.noiseBuffer = null;
    this.lastScrapeTime = 0;
    this.lastStepTime = 0;
    this.lastCrankTick = 0;
  }

  ensureAudioContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.muted || this.masterMuted ? 0 : this.volume;
        this.masterGain.connect(this.ctx.destination);
        this.createNoiseBuffer();
      }
    }
    if (this.ctx && this.ctx.state !== 'running' && this.ctx.state !== 'closed') {
      this.ctx.resume().catch(() => {});
    }
  }

  init() {
    this.userInteracted = true;
    this.ensureAudioContext();
    this.ensureBgm();
    this.syncBgmState();
  }

  computeBgmGain(vol) {
    const v = Math.max(0, Math.min(1, Number(vol) || 0));
    if (v <= 0) return 0;
    // Perceptual curve + cozy headroom so low percentages (1-10%) are genuinely quiet
    return 0.35 * v * v;
  }

  ensureBgm() {
    if (this.bgm || typeof Audio === 'undefined') return;
    const audio = new Audio(BGM_TRACK.url);
    audio.loop = true;
    audio.preload = 'auto';
    audio.volume = this.computeBgmGain(this.musicVolume);
    this.bgm = audio;
  }

  syncBgmState() {
    if (!this.bgm) return;
    const gain = this.computeBgmGain(this.musicVolume);
    const shouldPlay = this.userInteracted && this.musicEnabled && !this.masterMuted && gain > 0;
    this.bgm.volume = gain;
    if (shouldPlay) {
      if (this.bgm.paused) {
        const p = this.bgm.play();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      }
    } else if (!this.bgm.paused) {
      this.bgm.pause();
    }
  }

  syncSfxGain() {
    if (this.masterGain) {
      this.masterGain.gain.value = this.muted || this.masterMuted ? 0 : this.volume;
    }
  }

  setMuted(muted) {
    this.muted = !!muted;
    this.syncSfxGain();
    if (!this.muted && !this.masterMuted && this.userInteracted) {
      this.ensureAudioContext();
    }
  }

  setMasterMuted(muted) {
    this.masterMuted = !!muted;
    this.syncSfxGain();
    if (!this.muted && !this.masterMuted && this.userInteracted) {
      this.ensureAudioContext();
    }
    this.syncBgmState();
  }

  setVolume(vol) {
    const v = Number(vol);
    if (!Number.isFinite(v)) return;
    this.volume = Math.max(0, Math.min(1, v));
    this.syncSfxGain();
  }

  setMusicEnabled(enabled) {
    this.musicEnabled = !!enabled;
    this.ensureBgm();
    this.syncBgmState();
  }

  setMusicVolume(vol) {
    const v = Number(vol);
    if (!Number.isFinite(v)) return;
    this.musicVolume = Math.max(0, Math.min(1, v));
    this.ensureBgm();
    this.syncBgmState();
  }

  isMusicPlaying() {
    return !!(this.bgm && !this.bgm.paused && this.musicEnabled && !this.masterMuted && this.musicVolume > 0);
  }

  getOutput() {
    return this.masterGain;
  }

  createNoiseBuffer() {
    const sampleRate = this.ctx.sampleRate;
    const length = sampleRate * 1.5;
    const buffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
  }

  ready() {
    if (this.muted || this.masterMuted) return false;
    if (!this.userInteracted) return false;
    this.ensureAudioContext();
    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running') return false;
    return true;
  }

  // Soft wooden/mechanical crank ratchet tick rising with progress
  playCrankTick(progress = 0) {
    if (!this.ready()) return;
    const now = this.ctx.currentTime;
    if (now - this.lastCrankTick < 0.085) return;
    this.lastCrankTick = now;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const baseFreq = 190 + progress * 240 + (Math.random() * 14 - 7);
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.55, now + 0.055);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.09, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);

    osc.connect(gain);
    gain.connect(this.getOutput());
    osc.start(now);
    osc.stop(now + 0.065);
  }

  // Pneumatic pop when the crank machine spits out a potato
  playPotatoPop(golden = false) {
    if (!this.ready()) return;
    const now = this.ctx.currentTime;

    // Pop thump
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.065);
    osc.frequency.exponentialRampToValueAtTime(190, now + 0.14);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.2, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

    osc.connect(gain);
    gain.connect(this.getOutput());
    osc.start(now);
    osc.stop(now + 0.17);

    // Subtle puff of air
    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1200, now);
      filter.Q.value = 1.2;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.08, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      src.connect(filter);
      filter.connect(ng);
      ng.connect(this.getOutput());
      src.start(now);
      src.stop(now + 0.13);
    }

    if (golden) {
      this.playTone(880, 0.12, 'sine', 0.08, 0.05);
      this.playTone(1320, 0.2, 'triangle', 0.09, 0.12);
    }
  }

  // Cozy thump when potato lands in wooden basket
  playWoodBounce() {
    if (!this.ready()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(145 + Math.random() * 25, now);
    osc.frequency.exponentialRampToValueAtTime(68, now + 0.08);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain);
    gain.connect(this.getOutput());
    osc.start(now);
    osc.stop(now + 0.095);
  }

  // Soft tactile pickup
  playPickup(pitchOffset = 0) {
    if (!this.ready()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    const startF = 280 + pitchOffset * 30;
    osc.frequency.setValueAtTime(startF, now);
    osc.frequency.exponentialRampToValueAtTime(startF * 1.42, now + 0.075);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.12, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain);
    gain.connect(this.getOutput());
    osc.start(now);
    osc.stop(now + 0.095);
  }

  // Water splash + cozy bubble bloop
  playWaterSplash() {
    if (!this.ready()) return;
    const now = this.ctx.currentTime;

    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(900, now);
      filter.frequency.exponentialRampToValueAtTime(380, now + 0.22);
      filter.Q.value = 1.6;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.16, now + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.getOutput());
      src.start(now);
      src.stop(now + 0.25);
    }

    // Bubble bloop
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(240, now + 0.03);
    osc.frequency.exponentialRampToValueAtTime(580, now + 0.13);
    g.gain.setValueAtTime(0.001, now + 0.03);
    g.gain.linearRampToValueAtTime(0.11, now + 0.05);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(g);
    g.connect(this.getOutput());
    osc.start(now + 0.03);
    osc.stop(now + 0.16);
  }

  // Crisp, organic potato-peeling fibrous scrape
  playPeelScrape(speed = 1) {
    if (!this.ready() || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    if (now - this.lastScrapeTime < 0.055) return;
    this.lastScrapeTime = now;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const offset = Math.random() * 0.9;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    const clamped = Math.min(2.2, Math.max(0.5, speed));
    filter.frequency.setValueAtTime(1650 + clamped * 650 + Math.random() * 250, now);
    filter.Q.value = 2.6;

    const gain = this.ctx.createGain();
    const vol = Math.min(0.12, 0.045 + clamped * 0.032);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.getOutput());
    src.start(now, offset, 0.085);
  }

  // Satisfying cozy chime when potato hits 97%+ peeled
  playPeelComplete(golden = false) {
    if (!this.ready()) return;
    const notes = golden ? [587.33, 739.99, 880, 1174.66] : [523.25, 659.25, 783.99];
    notes.forEach((f, idx) => {
      this.playTone(f, 0.24, 'triangle', 0.11, idx * 0.055);
    });
  }

  // Pneumatic tube whoosh when delivering to sales station
  playSalesTube() {
    if (!this.ready()) return;
    const now = this.ctx.currentTime;

    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(360, now);
      filter.frequency.exponentialRampToValueAtTime(1900, now + 0.34);
      filter.Q.value = 2.1;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.16, now + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.getOutput());
      src.start(now);
      src.stop(now + 0.4);
    }

    this.playTone(698.46, 0.15, 'sine', 0.09, 0.08);
    this.playTone(932.33, 0.18, 'sine', 0.08, 0.16);
  }

  // Cozy order completed chord
  playOrderComplete() {
    if (!this.ready()) return;
    const chord = [523.25, 659.25, 783.99, 1046.5];
    chord.forEach((f, idx) => {
      this.playTone(f, 0.42, 'triangle', 0.12, idx * 0.075);
    });
  }

  // Tactile upgrade purchase sound
  playUpgradeBuy() {
    if (!this.ready()) return;
    this.playTone(440, 0.1, 'triangle', 0.12, 0);
    this.playTone(659.25, 0.14, 'triangle', 0.12, 0.07);
    this.playTone(880, 0.24, 'sine', 0.11, 0.14);
  }

  // Subtle footstep on warehouse deck
  playFootstep() {
    if (!this.ready()) return;
    const now = this.ctx.currentTime;
    if (now - this.lastStepTime < 0.36) return;
    this.lastStepTime = now;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(88 + Math.random() * 14, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.055);
    gain.gain.setValueAtTime(0.045, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(gain);
    gain.connect(this.getOutput());
    osc.start(now);
    osc.stop(now + 0.065);
  }

  // Cinematic Warp Drive Ignition (deep rising turbine charge!)
  playWarpIgnition() {
    if (!this.ready()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc2.type = 'sine';
    osc.frequency.setValueAtTime(55, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 2.7);
    osc2.frequency.setValueAtTime(110, now);
    osc2.frequency.exponentialRampToValueAtTime(680, now + 2.7);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(180, now);
    filter.frequency.exponentialRampToValueAtTime(1800, now + 2.7);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.14, now + 0.6);
    gain.gain.linearRampToValueAtTime(0.22, now + 2.6);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 3.0);

    osc.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(this.getOutput());
    osc.start(now);
    osc2.start(now);
    osc.stop(now + 3.05);
    osc2.stop(now + 3.05);
  }

  // Light-speed jump boom + shimmering hyperspace wormhole rush!
  playWarpJumpBoom() {
    if (!this.ready()) return;
    const now = this.ctx.currentTime;

    // Deep sub-bass punch
    const sub = this.ctx.createOscillator();
    const sg = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(160, now);
    sub.frequency.exponentialRampToValueAtTime(34, now + 0.85);
    sg.gain.setValueAtTime(0.32, now);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.95);
    sub.connect(sg);
    sg.connect(this.getOutput());
    sub.start(now);
    sub.stop(now + 1.0);

    // Filtered cosmic wormhole rush spanning ~3.6 seconds
    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.loop = true;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(420, now);
      bp.frequency.exponentialRampToValueAtTime(1450, now + 1.6);
      bp.frequency.exponentialRampToValueAtTime(520, now + 3.6);
      bp.Q.value = 1.4;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.001, now);
      ng.gain.linearRampToValueAtTime(0.16, now + 0.25);
      ng.gain.linearRampToValueAtTime(0.14, now + 3.0);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 3.75);
      src.connect(bp);
      bp.connect(ng);
      ng.connect(this.getOutput());
      src.start(now);
      src.stop(now + 3.8);
    }

    // Harmonic hyper-shimmer
    [220, 330, 440, 660].forEach((f, i) => {
      this.playTone(f, 1.4, 'sine', 0.045, 0.12 + i * 0.16);
    });
  }

  // Radiant celestial chord upon emerging into the brand-new sector!
  playWarpArrival() {
    if (!this.ready()) return;
    const chord = [261.63, 392.0, 493.88, 587.33, 783.99, 1046.5];
    chord.forEach((f, idx) => {
      this.playTone(f, 1.25, idx % 2 === 0 ? 'triangle' : 'sine', 0.09, idx * 0.065);
    });
  }

  // Crystalline Prestige Tree node unlock chime
  playPrestigeUnlock() {
    if (!this.ready()) return;
    const notes = [523.25, 659.25, 987.77, 1318.51];
    notes.forEach((f, idx) => {
      this.playTone(f, 0.34, 'triangle', 0.1, idx * 0.05);
    });
  }

  playTone(freq, duration, type = 'sine', volume = 0.1, delay = 0) {
    if (!this.ready()) return;
    const safeFreq = Math.max(20, Number(freq) || 440);
    const safeDur = Math.max(0.02, Number(duration) || 0.1);
    const safeVol = Math.max(0.002, Number(volume) || 0.05);
    const safeDelay = Math.max(0, Number(delay) || 0);
    const attack = Math.min(0.015, safeDur * 0.4);
    const now = this.ctx.currentTime + safeDelay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(safeFreq, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(safeVol, now + attack);
    gain.gain.exponentialRampToValueAtTime(0.001, now + safeDur);
    osc.connect(gain);
    gain.connect(this.getOutput());
    osc.start(now);
    osc.stop(now + safeDur + 0.02);
  }
}
