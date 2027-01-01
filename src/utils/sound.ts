import type { SoundPack } from '../types';

export interface SoundMeta {
  /** Current error-free streak length for subtle rhythmic lift */
  combo?: number;
  /** True when the keystroke completed a smooth roll or alternation */
  isRoll?: boolean;
  /** 0..8 finger index (0/7 pinky slightly lighter; 8 thumb deeper) */
  finger?: number;
  /** True for backspace / delete word damped retreat tick */
  isBackspace?: boolean;
}

let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (Ctx) audioCtx = new Ctx();
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

/** Subtle organic pitch multiplier shaped by finger anatomy + micro human variation */
function fingerPitch(meta?: SoundMeta, isSpace?: boolean): number {
  const jitter = 0.97 + Math.random() * 0.06;
  if (isSpace || meta?.finger === 8) return 0.78 * jitter;
  if (meta?.finger === 0 || meta?.finger === 7) return 1.07 * jitter;
  if (meta?.finger === 1 || meta?.finger === 6) return 1.02 * jitter;
  return jitter;
}

/** Whisper-quiet harmonic sheen on clean rolls during an error-free flow streak */
function playRollSheen(ctx: AudioContext, combo: number) {
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  // Pentatonic interval climb so consecutive rolls sound calm & musical
  const scale = [523.25, 587.33, 659.25, 783.99, 880.0];
  const note = scale[Math.floor((combo / 2) % scale.length)];
  osc.type = 'sine';
  osc.frequency.setValueAtTime(note, t);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(0.018, t + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(t);
  osc.stop(t + 0.15);
}

/** Calm muted low wood tick for errors (never a harsh buzz) */
function playMutedError(ctx: AudioContext) {
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(165, t);
  osc.frequency.exponentialRampToValueAtTime(92, t + 0.065);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(0.14, t + 0.005);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.075);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(t);
  osc.stop(t + 0.08);
}

function playClick(ctx: AudioContext, err: boolean, isSpace: boolean, meta?: SoundMeta) {
  if (err) {
    playMutedError(ctx);
    return;
  }
  const pitch = fingerPitch(meta, isSpace);
  const dur = meta?.isBackspace ? 0.02 : isSpace ? 0.034 : 0.026;
  const len = Math.floor(dur * ctx.sampleRate);
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  const decay = meta?.isBackspace ? 3.4 : isSpace ? 2.1 : 2.6;
  for (let i = 0; i < len; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
  }
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = (meta?.isBackspace ? 1150 : 2100) * pitch;
  filter.Q.value = isSpace ? 0.55 : 0.78;
  const gain = ctx.createGain();
  gain.gain.value = meta?.isBackspace ? 0.24 : isSpace ? 0.42 : 0.36;
  src.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  src.start();
}

function playThock(ctx: AudioContext, err: boolean, isSpace: boolean, meta?: SoundMeta) {
  if (err) {
    playMutedError(ctx);
    return;
  }
  const t = ctx.currentTime;
  const pitch = fingerPitch(meta, isSpace);
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  const startFreq = (meta?.isBackspace ? 148 : 208) * pitch;
  osc.frequency.setValueAtTime(startFreq, t);
  osc.frequency.exponentialRampToValueAtTime(isSpace ? 46 : 56, t + 0.06);
  gain.gain.setValueAtTime(0.001, t);
  gain.gain.exponentialRampToValueAtTime(
    meta?.isBackspace ? 0.14 : isSpace ? 0.27 : 0.21,
    t + 0.006,
  );
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(t);
  osc.stop(t + 0.075);

  const len = Math.floor(0.018 * ctx.sampleRate);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) {
    d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2);
  }
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = (isSpace ? 680 : 1080) * pitch;
  const ng = ctx.createGain();
  ng.gain.value = meta?.isBackspace ? 0.09 : 0.15;
  src.connect(lp);
  lp.connect(ng);
  ng.connect(ctx.destination);
  src.start();
}

function playTypewriter(ctx: AudioContext, err: boolean, isSpace: boolean, meta?: SoundMeta) {
  if (err) {
    playMutedError(ctx);
    return;
  }
  const pitch = fingerPitch(meta, isSpace);
  const len = Math.floor((meta?.isBackspace ? 0.024 : 0.036) * ctx.sampleRate);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) {
    d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 1.9);
  }
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const hp = ctx.createBiquadFilter();
  hp.type = 'bandpass';
  hp.frequency.value = (meta?.isBackspace ? 1400 : 2950) * pitch;
  hp.Q.value = 1.35;
  const gain = ctx.createGain();
  gain.gain.value = meta?.isBackspace ? 0.18 : isSpace ? 0.25 : 0.32;
  src.connect(hp);
  hp.connect(gain);
  gain.connect(ctx.destination);
  src.start();

  if (isSpace) {
    const t = ctx.currentTime;
    const bell = ctx.createOscillator();
    bell.type = 'sine';
    bell.frequency.value = 1660;
    const bg = ctx.createGain();
    bg.gain.setValueAtTime(0.0001, t);
    bg.gain.exponentialRampToValueAtTime(0.028, t + 0.004);
    bg.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
    bell.connect(bg);
    bg.connect(ctx.destination);
    bell.start(t);
    bell.stop(t + 0.12);
  }
}

function playBeep(ctx: AudioContext, err: boolean, isSpace: boolean, meta?: SoundMeta) {
  if (err) {
    playMutedError(ctx);
    return;
  }
  const t = ctx.currentTime;
  const pitch = fingerPitch(meta, isSpace);
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.value = (meta?.isBackspace ? 420 : 620) * pitch;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(meta?.isBackspace ? 0.06 : 0.1, t + 0.005);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.055);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(t);
  osc.stop(t + 0.06);
}

export function playKeySound(
  pack: SoundPack,
  err: boolean,
  isSpace: boolean,
  meta?: SoundMeta,
): void {
  if (pack === 'off') return;
  const ctx = getCtx();
  if (!ctx) return;

  if (pack === 'click') playClick(ctx, err, isSpace, meta);
  else if (pack === 'thock') playThock(ctx, err, isSpace, meta);
  else if (pack === 'typewriter') playTypewriter(ctx, err, isSpace, meta);
  else if (pack === 'beep') playBeep(ctx, err, isSpace, meta);

  // Subtle musical lift when hitting a clean roll during an active streak
  if (!err && !isSpace && !meta?.isBackspace && meta?.isRoll && (meta?.combo ?? 0) >= 6) {
    playRollSheen(ctx, meta.combo!);
  }
}
