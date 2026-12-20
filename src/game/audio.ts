class FrostAudioEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  setMuted(muted: boolean) {
    this.muted = muted;
  }

  isMuted(): boolean {
    return this.muted;
  }

  unlock() {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0
  ) {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private noiseBurst(duration: number, filterFreq: number, volume: number, q = 1.5) {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const sampleCount = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / sampleCount);
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = q;

    const gain = ctx.createGain();
    const now = ctx.currentTime;
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
  }

  playJump() {
    this.tone(290, 610, 0.14, 'triangle', 0.14);
  }

  playDoubleJump() {
    this.tone(420, 880, 0.13, 'sine', 0.13);
    this.tone(640, 1180, 0.14, 'triangle', 0.09, 0.04);
  }

  playSlide() {
    this.noiseBurst(0.16, 2200, 0.11, 2.2);
    this.tone(180, 110, 0.14, 'sine', 0.06);
  }

  playFreeze() {
    this.tone(860, 1620, 0.18, 'sine', 0.12);
    this.tone(540, 260, 0.22, 'triangle', 0.11, 0.02);
    this.noiseBurst(0.18, 4200, 0.08, 3.0);
  }

  playShatter() {
    this.noiseBurst(0.22, 3400, 0.16, 1.4);
    this.tone(1120, 420, 0.12, 'square', 0.06);
    this.tone(1480, 620, 0.14, 'triangle', 0.07, 0.03);
  }

  playCoin(combo = 0) {
    const pitchBoost = Math.min(combo, 10) * 35;
    this.tone(740 + pitchBoost, 1110 + pitchBoost, 0.09, 'sine', 0.11);
    this.tone(1110 + pitchBoost, 1480 + pitchBoost, 0.11, 'sine', 0.08, 0.045);
  }

  playCrystal() {
    this.tone(920, 1440, 0.1, 'triangle', 0.12);
    this.tone(1380, 1980, 0.16, 'sine', 0.1, 0.05);
  }

  playPowerUp() {
    this.tone(440, 660, 0.1, 'triangle', 0.11, 0);
    this.tone(554, 880, 0.1, 'triangle', 0.11, 0.07);
    this.tone(659, 1320, 0.18, 'sine', 0.12, 0.14);
  }

  playHit() {
    this.tone(170, 58, 0.24, 'sawtooth', 0.16);
    this.noiseBurst(0.16, 520, 0.14, 0.9);
  }

  playRevive() {
    this.tone(330, 523, 0.14, 'sine', 0.13, 0);
    this.tone(523, 784, 0.16, 'sine', 0.13, 0.09);
    this.tone(784, 1046, 0.24, 'triangle', 0.14, 0.18);
  }

  playLevelUp() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      this.tone(n, n * 1.03, 0.18, 'triangle', 0.11, i * 0.075);
    });
  }

  playUnlockFanfare() {
    const notes = [523.25, 659.25, 783.99, 987.77, 1174.66, 1567.98];
    notes.forEach((n, i) => {
      this.tone(n, n * 1.02, 0.26, i % 2 === 0 ? 'triangle' : 'sine', 0.12, i * 0.085);
    });
  }
}

export const frostAudio = new FrostAudioEngine();
