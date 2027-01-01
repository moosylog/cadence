import type { BoardKey } from '../data/boards';
import { type KeyMappingResult, lookupKeyForChar } from '../data/layouts';

export type BigramKind = 'alt' | 'roll-in' | 'roll-out' | 'sfb' | 'scissor' | 'repeat' | 'none';

export interface BigramClassification {
  kind: BigramKind;
  label: string;
  color: string;
  dashed: boolean;
  prevKey: BoardKey;
  nextKey: BoardKey;
  pair: string;
}

export interface BigramStat {
  count: number;
  errors: number;
  totalMs: number;
  kind: BigramKind;
}

export type BigramStatsMap = Record<string, BigramStat>;

export const BIGRAM_META: Record<
  Exclude<BigramKind, 'none'>,
  { label: string; short: string; color: string; dashed: boolean }
> = {
  alt: { label: 'Alternation', short: 'Alt', color: '#38bdf8', dashed: false },
  'roll-in': { label: 'Inward roll', short: 'Roll in', color: '#22c55e', dashed: false },
  'roll-out': { label: 'Outward roll', short: 'Roll out', color: '#2dd4bf', dashed: false },
  scissor: { label: 'Scissor jump', short: 'Scissor', color: '#f59e0b', dashed: true },
  sfb: { label: 'Same-finger (SFB)', short: 'SFB', color: '#ef4444', dashed: true },
  repeat: { label: 'Repeat key', short: 'Repeat', color: '#a1a1aa', dashed: false },
};

/** Compute physical key center in board coordinate units, accounting for rotation */
export function getKeyCenter(k: BoardKey): { x: number; y: number } {
  const cx = k.x + k.w / 2;
  const cy = k.y + k.h / 2;
  if (!k.r) return { x: cx, y: cy };
  const rad = (k.r * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const dx = cx - k.rx;
  const dy = cy - k.ry;
  return {
    x: k.rx + dx * cos - dy * sin,
    y: k.ry + dx * sin + dy * cos,
  };
}

/** Classify the physical ergonomic transition from prevChar -> nextChar on the active split board */
export function classifyBigramTransition(
  keyMap: KeyMappingResult,
  prevChar: string | undefined,
  nextChar: string | undefined,
): BigramClassification | null {
  if (!prevChar || !nextChar) return null;
  if (prevChar === ' ' || nextChar === ' ') return null;

  const prevKey = lookupKeyForChar(keyMap, prevChar);
  const nextKey = lookupKeyForChar(keyMap, nextChar);
  if (!prevKey || !nextKey) return null;

  const pair = `${prevChar.toLowerCase()}${nextChar.toLowerCase()}`;

  let kind: Exclude<BigramKind, 'none'>;
  if (prevKey.idx === nextKey.idx) {
    kind = 'repeat';
  } else if (prevKey.hand !== nextKey.hand) {
    kind = 'alt';
  } else if (prevKey.finger === nextKey.finger) {
    kind = 'sfb';
  } else {
    const rowDiff =
      prevKey.alphaRow >= 0 && nextKey.alphaRow >= 0
        ? Math.abs(prevKey.alphaRow - nextKey.alphaRow)
        : 0;
    const fingerDiff = Math.abs(prevKey.finger - nextKey.finger);
    if (fingerDiff === 1 && rowDiff >= 2) {
      kind = 'scissor';
    } else {
      // Inward roll moves toward the inner index (L: finger inc 0->3; R: finger dec 7->4)
      const isInward =
        prevKey.hand === 'L'
          ? nextKey.finger > prevKey.finger
          : nextKey.finger < prevKey.finger;
      kind = isInward ? 'roll-in' : 'roll-out';
    }
  }

  const meta = BIGRAM_META[kind];
  return {
    kind,
    label: meta.label,
    color: meta.color,
    dashed: meta.dashed,
    prevKey,
    nextKey,
    pair,
  };
}

/** Return top slowest or most error-prone bigrams from a stats map */
export function getSlowestBigrams(
  stats: BigramStatsMap,
  limit = 6,
): { pair: string; avgMs: number; count: number; errors: number; kind: BigramKind }[] {
  return Object.entries(stats)
    .filter(([pair, s]) => /^[a-z]{2}$/.test(pair) && s.count >= 1 && s.totalMs > 0)
    .map(([pair, s]) => ({
      pair,
      avgMs: Math.round(s.totalMs / s.count),
      count: s.count,
      errors: s.errors,
      kind: s.kind,
    }))
    .sort((a, b) => {
      // Prioritize SFBs and scissors with errors or slow speed
      const aPenalty = (a.kind === 'sfb' ? 85 : a.kind === 'scissor' ? 45 : 0) + a.errors * 60;
      const bPenalty = (b.kind === 'sfb' ? 85 : b.kind === 'scissor' ? 45 : 0) + b.errors * 60;
      return b.avgMs + bPenalty - (a.avgMs + aPenalty);
    })
    .slice(0, limit);
}

/** Find common SFBs inherent to the current alpha layout (used when no history exists yet) */
export function getLayoutSfbs(keyMap: KeyMappingResult): string[] {
  const letters = 'etaoinshrdlcumwfgypbvkjxqz'.split('');
  const sfbs: string[] = [];
  for (let i = 0; i < letters.length; i++) {
    for (let j = 0; j < letters.length; j++) {
      if (i === j) continue;
      const cls = classifyBigramTransition(keyMap, letters[i], letters[j]);
      if (cls?.kind === 'sfb') {
        sfbs.push(`${letters[i]}${letters[j]}`);
      }
    }
  }
  return sfbs;
}

/** Summarize counts & avg speed per transition category */
export function summarizeBigramFlow(stats: BigramStatsMap): {
  total: number;
  groups: { key: 'alt' | 'roll' | 'scissor' | 'sfb'; label: string; color: string; count: number; pct: number; avgMs: number }[];
} {
  const acc = {
    alt: { count: 0, totalMs: 0 },
    roll: { count: 0, totalMs: 0 },
    scissor: { count: 0, totalMs: 0 },
    sfb: { count: 0, totalMs: 0 },
  };
  let total = 0;
  for (const s of Object.values(stats)) {
    if (s.kind === 'alt') {
      acc.alt.count += s.count;
      acc.alt.totalMs += s.totalMs;
      total += s.count;
    } else if (s.kind === 'roll-in' || s.kind === 'roll-out') {
      acc.roll.count += s.count;
      acc.roll.totalMs += s.totalMs;
      total += s.count;
    } else if (s.kind === 'scissor') {
      acc.scissor.count += s.count;
      acc.scissor.totalMs += s.totalMs;
      total += s.count;
    } else if (s.kind === 'sfb') {
      acc.sfb.count += s.count;
      acc.sfb.totalMs += s.totalMs;
      total += s.count;
    }
  }
  const safeTotal = Math.max(1, total);
  return {
    total,
    groups: [
      { key: 'alt', label: 'Alternation', color: BIGRAM_META.alt.color, count: acc.alt.count, pct: Math.round((acc.alt.count / safeTotal) * 100), avgMs: acc.alt.count ? Math.round(acc.alt.totalMs / acc.alt.count) : 0 },
      { key: 'roll', label: 'Rolls', color: BIGRAM_META['roll-in'].color, count: acc.roll.count, pct: Math.round((acc.roll.count / safeTotal) * 100), avgMs: acc.roll.count ? Math.round(acc.roll.totalMs / acc.roll.count) : 0 },
      { key: 'scissor', label: 'Scissors', color: BIGRAM_META.scissor.color, count: acc.scissor.count, pct: Math.round((acc.scissor.count / safeTotal) * 100), avgMs: acc.scissor.count ? Math.round(acc.scissor.totalMs / acc.scissor.count) : 0 },
      { key: 'sfb', label: 'SFBs', color: BIGRAM_META.sfb.color, count: acc.sfb.count, pct: Math.round((acc.sfb.count / safeTotal) * 100), avgMs: acc.sfb.count ? Math.round(acc.sfb.totalMs / acc.sfb.count) : 0 },
    ],
  };
}
