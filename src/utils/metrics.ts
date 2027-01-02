import type { HistoryEntry, HistorySample, KeyStatsMap, TypingConfig } from '../types';
import { CODE_WORDS, ENGLISH_WORDS, QUOTES } from '../data/wordLists';

export function rand<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function shuffle<T>(arr: readonly T[]): T[] {
  const copy = arr.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function decorateWord(word: string, punctuation: boolean, numbers: boolean): string {
  if (numbers && Math.random() < 0.18) {
    return String(Math.floor(Math.random() * 9999));
  }
  if (punctuation && Math.random() < 0.3) {
    const open = ['(', '"', "'"];
    const close: Record<string, string> = { '(': ')', '"': '"', "'": "'" };
    if (Math.random() < 0.45) {
      const ch = rand(open);
      return ch + word + close[ch];
    }
    return word + rand(['.', ',', ';', '!', '?', ':']);
  }
  return word;
}

export function generateWords(
  count: number,
  cfg: Pick<TypingConfig, 'wordList' | 'punctuation' | 'numbers'>,
  customPool?: string[],
): string[] {
  const basePool = customPool?.length
    ? customPool
    : cfg.wordList === 'code'
      ? CODE_WORDS
      : ENGLISH_WORDS;

  const out: string[] = [];
  let prev = '';
  for (let i = 0; i < count; i++) {
    let w = rand(basePool);
    if (basePool.length > 1) {
      let guard = 0;
      while (w === prev && guard < 8) {
        w = rand(basePool);
        guard++;
      }
    }
    prev = w;
    out.push(
      cfg.wordList === 'code' || customPool?.length
        ? w
        : decorateWord(w, cfg.punctuation, cfg.numbers),
    );
  }
  if (cfg.punctuation && cfg.wordList !== 'code' && !customPool?.length && out.length > 0) {
    out[0] = out[0].replace(/[a-z]/, (c) => c.toUpperCase());
  }
  return out;
}

export function pickQuote(length: TypingConfig['quoteLength']) {
  const filtered =
    length === 'all' ? QUOTES : QUOTES.filter((q) => q.length === length);
  return rand(filtered.length ? filtered : QUOTES);
}

export function splitPassage(text: string): string[] {
  return text
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

export function computeNetCorrect(
  words: string[],
  typed: string[],
  active: number,
): number {
  let n = 0;
  for (let i = 0; i <= active; i++) {
    const t = typed[i] || '';
    const w = words[i] || '';
    if (i < active) {
      if (t === w) n += w.length + 1;
    } else {
      for (let c = 0; c < t.length; c++) {
        if (t[c] === w[c]) n++;
      }
    }
  }
  return n;
}

export function computeMissedChars(
  words: string[],
  typed: string[],
  active: number,
): number {
  let n = 0;
  for (let i = 0; i < active; i++) {
    const t = typed[i] || '';
    const w = words[i] || '';
    if (t.length < w.length) n += w.length - t.length;
  }
  return n;
}

export function calcWpm(chars: number, elapsedSec: number): number {
  if (elapsedSec <= 0) return 0;
  return Math.round(chars / 5 / (elapsedSec / 60));
}

export function calcAcc(correct: number, errors: number): number {
  const total = correct + errors;
  return total > 0 ? Math.round((correct / total) * 100) : 100;
}

export function calcConsistency(history: HistorySample[]): number {
  const vals = history.map((d) => d.inst).filter((v) => v > 0);
  if (vals.length <= 1) return vals.length === 1 ? 100 : 0;
  const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
  if (mean <= 0) return 0;
  const variance = vals.reduce((a, b) => a + (b - mean) ** 2, 0) / vals.length;
  return Math.max(0, Math.round(100 * (1 - Math.sqrt(variance) / mean)));
}

export function getTopWeakKeys(keyStats: KeyStatsMap, limit = 5): { key: string; rate: number; count: number; errors: number }[] {
  return Object.entries(keyStats)
    .map(([key, stat]) => ({
      key,
      count: stat.count,
      errors: stat.errors,
      rate: stat.count > 0 ? stat.errors / stat.count : 0,
    }))
    .filter((x) => x.count >= 4 && x.rate > 0)
    .sort((a, b) => b.rate - a.rate || b.errors - a.errors)
    .slice(0, limit);
}

export function calcDayStreak(history: HistoryEntry[]): number {
  const days = new Set(history.map((r) => new Date(r.date).toDateString()));
  let streak = 0;
  const d = new Date();
  if (!days.has(d.toDateString())) {
    d.setDate(d.getDate() - 1);
  }
  while (days.has(d.toDateString())) {
    streak++;
    d.setDate(d.getDate() - 1);
  }
  return streak;
}

/** Average WPM over the last 7 days (excluding the current run just pushed) */
export function calcWeeklyBaselineWpm(history: HistoryEntry[]): number {
  const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const recent = history.filter((r) => r.date >= weekAgo && r.wpm > 0);
  if (recent.length === 0) return 0;
  return Math.round(recent.reduce((sum, r) => sum + r.wpm, 0) / recent.length);
}

/**
 * Pick real words weighted by how strongly they train the user's
 * weakest keys and slowest/SFB/scissor bigrams, avoiding back-to-back repeats.
 */
export function selectAdaptiveDrillWords(
  source: string[],
  weakKeys: string[],
  targetBigrams: string[],
  count: number,
): string[] {
  const weakSet = new Set(weakKeys.map((k) => k.toLowerCase()));
  const bgList = targetBigrams.map((b) => b.toLowerCase()).filter((b) => b.length === 2);

  const scored: { word: string; score: number }[] = [];
  for (const word of source) {
    const lower = word.toLowerCase();
    let score = 0;
    for (const bg of bgList) {
      if (lower.includes(bg)) score += 3.5;
    }
    for (const ch of lower) {
      if (weakSet.has(ch)) score += 1.25;
    }
    if (score > 0) {
      scored.push({ word, score });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  const topPool =
    scored.length >= 12
      ? scored.slice(0, Math.min(140, scored.length)).map((s) => s.word)
      : scored.length > 0
        ? scored.map((s) => s.word)
        : source;

  const out: string[] = [];
  let prev = '';
  for (let i = 0; i < count; i++) {
    let pick = rand(topPool);
    if (topPool.length > 1) {
      let guard = 0;
      while (pick === prev && guard < 8) {
        pick = rand(topPool);
        guard++;
      }
    }
    prev = pick;
    out.push(pick);
  }
  return out;
}

export function formatWhen(ts: number): string {
  return new Date(ts).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function downloadFile(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function historyToCsv(entries: HistoryEntry[]): string {
  const header = 'date,board,layout,mode,wpm,raw_wpm,accuracy,consistency';
  const rows = entries.map((r) => {
    const dt = new Date(r.date).toISOString();
    const board = `"${(r.boardId || '').replace(/"/g, '""')}"`;
    const layout = `"${(r.layoutId || '').replace(/"/g, '""')}"`;
    const label = `"${(r.label || '').replace(/"/g, '""')}"`;
    return `${dt},${board},${layout},${label},${r.wpm},${r.raw},${r.acc},${r.consistency}`;
  });
  return [header, ...rows].join('\n');
}
