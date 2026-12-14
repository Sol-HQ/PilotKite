/**
 * Background music for flight: two procedural 138 BPM trance loops,
 * the bundled mountain-breeze ambience, or a track chosen from this device.
 * Playback uses the same Web Audio context as the kite sounds and waits
 * for the first click or key before it starts.
 */

import { Howler } from 'howler';

export type MusicMode = 'off' | 'ambient' | 'trance' | 'custom';
export type TranceTrackId = 'lift' | 'glide';

export interface MusicSettings {
  mode: MusicMode;
  track: TranceTrackId;
  volume: number;
  fileName: string;
}

export const DEFAULT_MUSIC_SETTINGS: MusicSettings = {
  mode: 'trance',
  track: 'lift',
  volume: 0.62,
  fileName: '',
};

const BPM = 138;
const AMBIENT_URL = 'assets/audio/bgm_mountain_breeze.mp3';

export function sanitizeMusicSettings(raw: Partial<MusicSettings> | null | undefined): MusicSettings {
  const mode: MusicMode =
    raw?.mode === 'off' || raw?.mode === 'ambient' || raw?.mode === 'trance' || raw?.mode === 'custom'
      ? raw.mode
      : DEFAULT_MUSIC_SETTINGS.mode;
  const track: TranceTrackId = raw?.track === 'glide' ? 'glide' : 'lift';
  const volume = Number.isFinite(raw?.volume) ? Math.min(1, Math.max(0, raw?.volume as number)) : DEFAULT_MUSIC_SETTINGS.volume;
  const fileName = typeof raw?.fileName === 'string' ? raw.fileName.slice(0, 180) : '';
  return { mode, track, volume, fileName };
}

function midiToHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

interface TranceChord {
  start: number;
  end: number;
  tones: number[];
  bass: number;
}

function tranceChords(track: TranceTrackId, beat: number): TranceChord[] {
  const pair = beat * 8;
  const sets =
    track === 'lift'
      ? [
          { tones: [57, 60, 64], bass: 45 },
          { tones: [53, 57, 60], bass: 41 },
          { tones: [60, 64, 67], bass: 48 },
          { tones: [55, 59, 62], bass: 43 },
        ]
      : [
          { tones: [50, 53, 57], bass: 38 },
          { tones: [46, 50, 53], bass: 34 },
          { tones: [53, 57, 60], bass: 41 },
          { tones: [48, 52, 55], bass: 36 },
        ];
  return sets.map((chord, index) => ({
    start: index * pair,
    end: (index + 1) * pair,
    tones: chord.tones,
    bass: chord.bass,
  }));
}

function chordAt(chords: TranceChord[], time: number): TranceChord {
  return chords.find((chord) => time >= chord.start && time < chord.end) ?? chords[chords.length - 1];
}

function fadeBufferEdges(buffer: AudioBuffer, seconds: number): void {
  const fade = Math.min(buffer.length / 2, Math.floor(seconds * buffer.sampleRate));
  for (let channel = 0; channel < buffer.numberOfChannels; channel += 1) {
    const data = buffer.getChannelData(channel);
    for (let i = 0; i < fade; i += 1) {
      const gain = i / fade;
      data[i] *= gain;
      data[data.length - 1 - i] *= gain;
    }
  }
}

async function renderTrance(track: TranceTrackId, sampleRate: number): Promise<AudioBuffer> {
  const beat = 60 / BPM;
  const duration = beat * 32;
  const length = Math.ceil(duration * sampleRate);
  const ctx = new OfflineAudioContext(2, length, sampleRate);
  const master = ctx.createGain();
  master.gain.value = 0.9;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -16;
  comp.knee.value = 10;
  comp.ratio.value = 2.4;
  comp.attack.value = 0.012;
  comp.release.value = 0.22;
  master.connect(comp);
  comp.connect(ctx.destination);

  const side = ctx.createGain();
  for (let beatIndex = 0; beatIndex < 32; beatIndex += 1) {
    const at = beatIndex * beat;
    side.gain.setValueAtTime(0.2, at);
    side.gain.linearRampToValueAtTime(1, at + beat * 0.58);
  }
  side.connect(master);

  const delay = ctx.createDelay(1.5);
  delay.delayTime.value = beat * 0.75;
  const feedback = ctx.createGain();
  feedback.gain.value = track === 'lift' ? 0.32 : 0.22;
  const delaySend = ctx.createGain();
  delaySend.gain.value = track === 'lift' ? 0.28 : 0.18;
  delay.connect(feedback);
  feedback.connect(delay);
  delay.connect(delaySend);
  delaySend.connect(master);

  const chords = tranceChords(track, beat);
  const padPeak = track === 'lift' ? 1600 : 980;

  for (const chord of chords) {
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = 0.65;
    filter.frequency.setValueAtTime(track === 'lift' ? 480 : 320, chord.start);
    filter.frequency.linearRampToValueAtTime(padPeak, chord.end - 0.2);
    const padGain = ctx.createGain();
    padGain.gain.setValueAtTime(0.0001, chord.start);
    padGain.gain.linearRampToValueAtTime(0.22, chord.start + 0.7);
    padGain.gain.setValueAtTime(0.22, Math.max(chord.start + 0.7, chord.end - 0.65));
    padGain.gain.linearRampToValueAtTime(0.0001, chord.end);
    filter.connect(padGain);
    padGain.connect(master);

    for (const tone of chord.tones) {
      for (const detune of [-7, 5]) {
        const osc = ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.value = midiToHz(tone);
        osc.detune.value = detune;
        const voice = ctx.createGain();
        voice.gain.value = 0.16;
        osc.connect(voice);
        voice.connect(filter);
        osc.start(chord.start);
        osc.stop(chord.end);
      }
    }

    const noteLen = beat * 0.46;
    for (let at = chord.start + beat * 0.5; at < chord.end - 0.05; at += beat) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = midiToHz(chord.bass);
      const harmonic = ctx.createOscillator();
      harmonic.type = 'triangle';
      harmonic.frequency.value = midiToHz(chord.bass) * 2;
      const noteGain = ctx.createGain();
      noteGain.gain.setValueAtTime(0.0001, at);
      noteGain.gain.linearRampToValueAtTime(0.62, at + 0.03);
      noteGain.gain.linearRampToValueAtTime(0.0001, at + noteLen);
      const harmGain = ctx.createGain();
      harmGain.gain.value = 0.18;
      osc.connect(noteGain);
      harmonic.connect(harmGain);
      harmGain.connect(noteGain);
      noteGain.connect(side);
      osc.start(at);
      harmonic.start(at);
      osc.stop(at + noteLen);
      harmonic.stop(at + noteLen);
    }
  }

  const pattern = track === 'lift' ? [0, 2, 1, 2, 0, 2, 0, 1] : [0, 1, 2, 1, 2, 0, 1, 2];
  const step = track === 'lift' ? beat / 4 : beat / 2;
  const steps = Math.floor(duration / step);
  for (let index = 0; index < steps; index += 1) {
    const at = index * step;
    const chord = chordAt(chords, at);
    const degree = pattern[index % pattern.length];
    const jump = track === 'lift' && index % 8 === 6 ? 12 : 0;
    const tone = (degree < chord.tones.length ? chord.tones[degree] : chord.tones[0]) + jump;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = midiToHz(tone + 12);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = track === 'lift' ? 2400 : 1400;
    const noteGain = ctx.createGain();
    const pluck = track === 'lift' ? 0.11 : 0.18;
    noteGain.gain.setValueAtTime(0.0001, at);
    noteGain.gain.linearRampToValueAtTime(pluck, at + 0.012);
    noteGain.gain.exponentialRampToValueAtTime(0.0001, at + (track === 'lift' ? 0.16 : 0.32));
    osc.connect(filter);
    filter.connect(noteGain);
    noteGain.connect(master);
    noteGain.connect(delay);
    osc.start(at);
    osc.stop(at + (track === 'lift' ? 0.18 : 0.34));
  }

  for (let beatIndex = 0; beatIndex < 32; beatIndex += 1) {
    const at = beatIndex * beat;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(148, at);
    osc.frequency.exponentialRampToValueAtTime(48, at + 0.09);
    const noteGain = ctx.createGain();
    noteGain.gain.setValueAtTime(0.34, at);
    noteGain.gain.exponentialRampToValueAtTime(0.0001, at + 0.16);
    osc.connect(noteGain);
    noteGain.connect(master);
    osc.start(at);
    osc.stop(at + 0.18);
  }

  const hatLen = Math.floor(sampleRate * 0.04);
  const hatBuffer = ctx.createBuffer(1, hatLen, sampleRate);
  const hatData = hatBuffer.getChannelData(0);
  for (let i = 0; i < hatLen; i += 1) hatData[i] = Math.random() * 2 - 1;
  const hatEvery = track === 'lift' ? beat / 2 : beat;
  for (let at = hatEvery; at < duration - 0.05; at += hatEvery) {
    const src = ctx.createBufferSource();
    src.buffer = hatBuffer;
    const highpass = ctx.createBiquadFilter();
    highpass.type = 'highpass';
    highpass.frequency.value = 7000;
    const noteGain = ctx.createGain();
    noteGain.gain.setValueAtTime(0.045, at);
    noteGain.gain.exponentialRampToValueAtTime(0.0001, at + 0.04);
    src.connect(highpass);
    highpass.connect(noteGain);
    noteGain.connect(master);
    src.start(at);
    src.stop(at + 0.045);
  }

  const rendered = await ctx.startRendering();
  fadeBufferEdges(rendered, 0.02);
  return rendered;
}

function howlerContext(): AudioContext {
  const existing = Howler.ctx as AudioContext | null;
  if (existing) return existing;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) throw new Error('Web Audio is not available');
  return new Ctx();
}

function outputNode(ctx: AudioContext): AudioNode {
  const master = (Howler as unknown as { masterGain?: GainNode | null }).masterGain;
  return master ?? ctx.destination;
}

export class MusicEngine {
  private settings: MusicSettings = { ...DEFAULT_MUSIC_SETTINGS };
  private unlocked = false;
  private muted = false;
  private gamePaused = false;
  private generation = 0;
  private playingKey = '';
  private customToken = 0;
  private customBuffer: AudioBuffer | null = null;
  private ambient: AudioBuffer | null = null;
  private trance = new Map<TranceTrackId, AudioBuffer>();
  private gain: GainNode | null = null;
  private source: AudioBufferSourceNode | null = null;

  prepare(settings: MusicSettings): void {
    this.settings = sanitizeMusicSettings(settings);
  }

  getSettings(): MusicSettings {
    return { ...this.settings };
  }

  isTrackActive(): boolean {
    return !this.muted && this.settings.mode !== 'off';
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    this.rampGain();
  }

  setGamePaused(paused: boolean): void {
    if (this.gamePaused === paused) return;
    this.gamePaused = paused;
    this.rampGain();
  }

  setChoice(settings: MusicSettings): void {
    this.settings = sanitizeMusicSettings(settings);
    if (this.unlocked) void this.apply();
    else this.rampGain();
  }

  unlock(): void {
    if (this.unlocked) {
      void this.apply();
      return;
    }
    this.unlocked = true;
    try {
      const ctx = howlerContext();
      if (ctx.state === 'suspended') void ctx.resume();
    } catch {
      return;
    }
    void this.apply();
  }

  async loadCustomFile(file: File): Promise<boolean> {
    const allowed = /\.(mp3|wav|ogg)$/i.test(file.name) || /^audio\/(mpeg|wav|wave|ogg|x-wav)/i.test(file.type);
    if (!allowed) return false;
    try {
      const ctx = howlerContext();
      if (ctx.state === 'suspended') await ctx.resume();
      const copy = (await file.arrayBuffer()).slice(0);
      this.customBuffer = await ctx.decodeAudioData(copy);
      this.customToken += 1;
      this.settings = sanitizeMusicSettings({ ...this.settings, mode: 'custom', fileName: file.name });
      this.unlocked = true;
      await this.apply();
      return true;
    } catch {
      return false;
    }
  }

  private targetGain(): number {
    if (this.muted || this.gamePaused || this.settings.mode === 'off') return 0;
    return this.settings.volume * 0.78;
  }

  private ensureGain(ctx: AudioContext): GainNode {
    if (!this.gain) {
      this.gain = ctx.createGain();
      this.gain.gain.value = 0.0001;
      this.gain.connect(outputNode(ctx));
    }
    return this.gain;
  }

  private rampGain(): void {
    if (!this.gain) return;
    const ctx = howlerContext();
    const now = ctx.currentTime;
    const current = this.gain.gain.value;
    this.gain.gain.cancelScheduledValues(now);
    this.gain.gain.setValueAtTime(current, now);
    this.gain.gain.linearRampToValueAtTime(Math.max(0.0001, this.targetGain()), now + 0.08);
  }

  private stopSource(): void {
    const src = this.source;
    this.source = null;
    if (!src) return;
    try {
      src.stop();
    } catch {
      // The source may already have ended.
    }
    try {
      src.disconnect();
    } catch {
      // Already disconnected.
    }
  }

  private startBuffer(buffer: AudioBuffer, key: string): void {
    const ctx = howlerContext();
    const gain = this.ensureGain(ctx);
    this.stopSource();
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    src.connect(gain);
    const now = ctx.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(Math.max(0.0001, this.targetGain()), now + 0.18);
    src.start();
    this.source = src;
    this.playingKey = key;
  }

  private async apply(): Promise<void> {
    const generation = ++this.generation;
    const settings = this.settings;
    if (!this.unlocked || settings.mode === 'off') {
      this.playingKey = '';
      if (this.gain) this.rampGain();
      window.setTimeout(() => {
        if (generation === this.generation) this.stopSource();
      }, 120);
      return;
    }

    const key =
      settings.mode === 'trance'
        ? `trance:${settings.track}`
        : settings.mode === 'custom'
          ? `custom:${this.customToken}`
          : 'ambient';
    if (key === this.playingKey && this.source) {
      this.rampGain();
      return;
    }

    try {
      const ctx = howlerContext();
      if (ctx.state === 'suspended') await ctx.resume();
      if (generation !== this.generation) return;
      let buffer: AudioBuffer | null = null;
      if (settings.mode === 'trance') buffer = await this.tranceBuffer(ctx, settings.track);
      else if (settings.mode === 'ambient') buffer = await this.loadAmbient(ctx);
      else buffer = this.customBuffer;
      if (generation !== this.generation) return;
      if (!buffer) {
        this.playingKey = '';
        this.stopSource();
        return;
      }
      this.startBuffer(buffer, key);
    } catch (error) {
      this.playingKey = '';
      console.warn('Music could not start', error);
    }
  }

  private async tranceBuffer(ctx: AudioContext, track: TranceTrackId): Promise<AudioBuffer> {
    const cached = this.trance.get(track);
    if (cached && cached.sampleRate === ctx.sampleRate) return cached;
    const rendered = await renderTrance(track, ctx.sampleRate);
    this.trance.set(track, rendered);
    return rendered;
  }

  private async loadAmbient(ctx: AudioContext): Promise<AudioBuffer> {
    if (this.ambient && this.ambient.sampleRate === ctx.sampleRate) return this.ambient;
    const response = await fetch(AMBIENT_URL);
    if (!response.ok) throw new Error('Ambient track missing');
    const copy = (await response.arrayBuffer()).slice(0);
    this.ambient = await ctx.decodeAudioData(copy);
    return this.ambient;
  }
}
