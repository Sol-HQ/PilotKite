import { Howl, Howler } from 'howler';
import type { LevelId } from './types';

function outputNode(ctx: AudioContext): AudioNode {
  const master = (Howler as unknown as { masterGain?: GainNode | null }).masterGain;
  return master ?? ctx.destination;
}

export class AudioEngine {
  private unlocked = false;
  private muted = false;

  private windLoop: Howl | null = null;
  private oceanLoop: Howl | null = null;
  private flutterLoop: Howl | null = null;
  private tensionHum: Howl | null = null;
  private droneBuzz: Howl | null = null;

  private sfxSnap: Howl | null = null;
  private sfxSnip: Howl | null = null;
  private sfxChirp: Howl | null = null;
  private sfxGate: Howl | null = null;
  private sfxTear: Howl | null = null;
  private sfxClick: Howl | null = null;
  private sfxSplash: Howl | null = null;

  private windId: number | null = null;
  private oceanId: number | null = null;
  private flutterId: number | null = null;
  private tensionId: number | null = null;
  private droneId: number | null = null;
  private oceanVolSmooth = 0;

  private initialized = false;
  private onUnlocked: (() => void) | null = null;

  init(muted: boolean): void {
    this.muted = muted;
    Howler.mute(muted);
    if (this.initialized) return;
    this.initialized = true;

    this.windLoop = new Howl({ src: ['assets/audio/wind_loop.wav'], loop: true, volume: 0.0, preload: true });
    this.oceanLoop = new Howl({ src: ['assets/audio/ocean_waves_loop.mp3'], loop: true, volume: 0.0, preload: true });
    this.flutterLoop = new Howl({ src: ['assets/audio/flutter_loop.wav'], loop: true, volume: 0.0, preload: true });
    this.tensionHum = new Howl({ src: ['assets/audio/tension_hum.wav'], loop: true, volume: 0.0, preload: true });
    this.droneBuzz = new Howl({ src: ['assets/audio/drone_buzz.wav'], loop: true, volume: 0.0, preload: true });

    this.sfxSnap = new Howl({ src: ['assets/audio/line_snap.wav'], volume: 0.85, preload: true });
    this.sfxSnip = new Howl({ src: ['assets/audio/drone_snip.wav'], volume: 0.72, preload: true });
    this.sfxChirp = new Howl({ src: ['assets/audio/bird_chirp.wav'], volume: 0.55, preload: true });
    this.sfxGate = new Howl({ src: ['assets/audio/gate_chime.wav'], volume: 0.65, preload: true });
    this.sfxTear = new Howl({ src: ['assets/audio/panel_tear.wav'], volume: 0.78, preload: true });
    this.sfxClick = new Howl({ src: ['assets/audio/ui_click.wav'], volume: 0.48, preload: true });
    this.sfxSplash = new Howl({ src: ['assets/audio/water_splash.wav'], volume: 0.82, preload: true });
  }

  unlock(): void {
    if (this.unlocked) return;
    this.unlocked = true;
    try {
      if (Howler.ctx && Howler.ctx.state === 'suspended') {
        void Howler.ctx.resume();
      }
      if (this.windLoop && this.windId === null) this.windId = this.windLoop.play();
      if (this.oceanLoop && this.oceanId === null) this.oceanId = this.oceanLoop.play();
      if (this.flutterLoop && this.flutterId === null) this.flutterId = this.flutterLoop.play();
      if (this.tensionHum && this.tensionId === null) this.tensionId = this.tensionHum.play();
      if (this.droneBuzz && this.droneId === null) this.droneId = this.droneBuzz.play();
    } catch {
      // Ignore audio errors in headless environments without audio device
    }
    this.onUnlocked?.();
  }

  setUnlockListener(listener: () => void): void {
    this.onUnlocked = listener;
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    Howler.mute(muted);
  }

  isMuted(): boolean {
    return this.muted;
  }

  updateContinuous(params: {
    playing: boolean;
    windSpeed: number;
    airspeed: number;
    tensionRatio: number;
    stalled: boolean;
    tearTotal: number;
    droneActive: boolean;
    wrapCount?: number;
    levelId?: LevelId;
    /** When true, the chosen MusicEngine track is the only soundtrack — no ocean bed. */
    musicTrackActive?: boolean;
  }): void {
    if (!this.unlocked) return;
    if (this.muted) {
      if (this.windLoop && this.windId !== null) this.windLoop.volume(0, this.windId);
      if (this.oceanLoop && this.oceanId !== null) this.oceanLoop.volume(0, this.oceanId);
      if (this.flutterLoop && this.flutterId !== null) this.flutterLoop.volume(0, this.flutterId);
      if (this.tensionHum && this.tensionId !== null) this.tensionHum.volume(0, this.tensionId);
      if (this.droneBuzz && this.droneId !== null) this.droneBuzz.volume(0, this.droneId);
      return;
    }
    const {
      playing,
      windSpeed,
      airspeed,
      tensionRatio,
      stalled,
      tearTotal,
      droneActive,
      wrapCount = 0,
      levelId = 'pass',
      musicTrackActive = false,
    } = params;

    if (this.windLoop && this.windId !== null) {
      const windNorm = Math.min(1, Math.max(0, (windSpeed - 3.5) / 14));
      const baseVol = levelId === 'beach' ? 0.11 : 0.14;
      const targetVol = playing ? baseVol + windNorm * 0.38 : 0.10;
      this.windLoop.volume(targetVol, this.windId);
      this.windLoop.rate(0.85 + windNorm * 0.45, this.windId);
    }

    if (this.oceanLoop && this.oceanId !== null) {
      // Ocean waves were loud enough to sound like a second music track on the beach.
      // Only allow quiet waves when Music is Off. Chosen music owns the soundtrack.
      const targetOcean =
        musicTrackActive || levelId !== 'beach' ? 0.0 : playing ? 0.08 : 0.04;
      this.oceanVolSmooth += (targetOcean - this.oceanVolSmooth) * 0.12;
      this.oceanLoop.volume(this.oceanVolSmooth, this.oceanId);
    }

    if (this.flutterLoop && this.flutterId !== null) {
      const flutterLevel = playing
        ? Math.min(1, (stalled ? 0.55 : 0) + Math.max(0, (airspeed - 12) / 14) * 0.45 + tearTotal * 0.35)
        : 0;
      this.flutterLoop.volume(flutterLevel * 0.35, this.flutterId);
      this.flutterLoop.rate(0.9 + Math.min(0.5, airspeed / 28), this.flutterId);
    }

    if (this.tensionHum && this.tensionId !== null) {
      const wrapHum = Math.min(0.25, Math.abs(wrapCount) * 0.04);
      const humNorm = playing ? Math.max(0, (tensionRatio - 0.38) / 0.62) + wrapHum : 0;
      this.tensionHum.volume(Math.min(0.58, humNorm * 0.5), this.tensionId);
      this.tensionHum.rate(0.8 + humNorm * 0.85, this.tensionId);
    }

    if (this.droneBuzz && this.droneId !== null) {
      this.droneBuzz.volume(droneActive ? 0.42 : 0, this.droneId);
      this.droneBuzz.rate(droneActive ? 1.05 : 1.0, this.droneId);
    }
  }

  playClick(): void {
    if (this.unlocked && !this.muted) this.sfxClick?.play();
  }

  playSnap(): void {
    if (this.unlocked && !this.muted) this.sfxSnap?.play();
  }

  playSnip(): void {
    if (this.unlocked && !this.muted) this.sfxSnip?.play();
  }

  playChirp(): void {
    if (this.unlocked && !this.muted) this.sfxChirp?.play();
  }

  playWaterSplash(): void {
    if (this.unlocked && !this.muted) this.sfxSplash?.play();
  }

  private getAudioContext(): AudioContext | null {
    if (this.muted) return null;
    try {
      const ctx = (Howler.ctx as AudioContext | null) ?? null;
      if (ctx) {
        if (ctx.state === 'suspended') void ctx.resume();
        return ctx;
      }
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      const fallback = new AudioCtx();
      if (fallback.state === 'suspended') void fallback.resume();
      return fallback;
    } catch {
      return null;
    }
  }

  private playSynthBellNote(ctx: AudioContext, freq: number, startTime: number, duration: number, gainPeak: number): void {
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, startTime);
    master.gain.linearRampToValueAtTime(gainPeak, startTime + 0.008);
    master.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
    master.connect(outputNode(ctx));

    // Pure bell fundamental
    const osc1 = ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, startTime);
    osc1.connect(master);

    // Crisp crystal 2nd harmonic shimmer
    const osc2 = ctx.createOscillator();
    const g2 = ctx.createGain();
    g2.gain.setValueAtTime(0.28, startTime);
    g2.gain.exponentialRampToValueAtTime(0.001, startTime + duration * 0.55);
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq * 2.0, startTime);
    osc2.connect(g2);
    g2.connect(master);

    // Delicate airy 3rd harmonic sparkle
    const osc3 = ctx.createOscillator();
    const g3 = ctx.createGain();
    g3.gain.setValueAtTime(0.1, startTime);
    g3.gain.exponentialRampToValueAtTime(0.001, startTime + duration * 0.35);
    osc3.type = 'sine';
    osc3.frequency.setValueAtTime(freq * 3.0, startTime);
    osc3.connect(g3);
    g3.connect(master);

    osc1.start(startTime);
    osc2.start(startTime);
    osc3.start(startTime);
    osc1.stop(startTime + duration + 0.02);
    osc2.stop(startTime + duration + 0.02);
    osc3.stop(startTime + duration + 0.02);
  }

  playGateChime(sequenceIndex = 0, combo = 1, patternComplete = false): void {
    if (!this.unlocked || this.muted) return;

    // Layer subtle acoustic chime sample if loaded
    if (this.sfxGate) {
      const id = this.sfxGate.play();
      const rate = Math.min(1.45, 0.96 + sequenceIndex * 0.075 + Math.min(0.18, (combo - 1) * 0.03));
      this.sfxGate.rate(rate, id);
      this.sfxGate.volume(0.32, id);
    }

    // Crisp, rewarding Web Audio API precision chime (ascending pentatonic scale)
    const ctx = this.getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const scaleHz = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];
    const idx = Math.max(0, Math.min(scaleHz.length - 1, sequenceIndex));
    const baseFreq = scaleHz[idx];

    this.playSynthBellNote(ctx, baseFreq, now, 0.48, 0.22);
    // Warm fifth interval grace note for combo/precision feel
    this.playSynthBellNote(ctx, baseFreq * 1.498, now + 0.055, 0.42, 0.13);

    if (patternComplete) {
      // Celebratory ascending major arpeggio chord on full sky pattern completion!
      const chord = [523.25, 659.25, 783.99, 1046.5, 1318.51];
      chord.forEach((f, i) => {
        this.playSynthBellNote(ctx, f, now + 0.08 + i * 0.065, 0.62, 0.17);
      });
    }
  }

  playGoldenBirdChime(combo = 1): void {
    if (!this.unlocked || this.muted) return;
    if (this.sfxGate) {
      const id = this.sfxGate.play();
      this.sfxGate.rate(Math.min(1.6, 1.18 + (combo - 1) * 0.06), id);
      this.sfxGate.volume(0.35, id);
    }
    const ctx = this.getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [880.0, 1108.73, 1318.51, 1760.0];
    notes.forEach((f, i) => {
      this.playSynthBellNote(ctx, f, now + i * 0.045, 0.46, 0.19);
    });
  }

  playTrickChime(combo = 1): void {
    if (!this.unlocked || this.muted || !this.sfxGate) return;
    const id = this.sfxGate.play();
    this.sfxGate.rate(Math.min(1.5, 1.04 + (combo - 1) * 0.1), id);
    this.sfxGate.volume(0.5, id);
  }

  playLandingChime(): void {
    if (!this.unlocked || this.muted || !this.sfxGate) return;
    const id = this.sfxGate.play();
    this.sfxGate.rate(0.82, id);
    this.sfxGate.volume(0.55, id);
  }

  playImpact(severity = 5): void {
    if (!this.unlocked || this.muted || !this.sfxTear) return;
    const id = this.sfxTear.play();
    this.sfxTear.rate(0.65, id);
    this.sfxTear.volume(Math.min(0.8, 0.35 + severity * 0.04), id);
  }

  playPanelTear(): void {
    if (this.unlocked && !this.muted) this.sfxTear?.play();
  }
}
