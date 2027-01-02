import type { HistoryEntry, KeyStatsMap, TestMode, ThemeMode, TypingConfig } from '../types';
import { ACCENTS, DURATIONS, SOUND_PACKS, WORD_TARGETS } from '../data/wordLists';
import { type BoardId, COMPILED_BOARDS } from '../data/boards';
import { type ColorHintMode, type LayoutId, normalizeLayoutId, SPLIT_LESSONS } from '../data/layouts';
import type { CustomBoardDef } from './atlas';
import type { BigramStatsMap } from './bigrams';

const mem: Record<string, string> = {};

export const ls = {
  getItem(key: string): string | null {
    try {
      return window.localStorage.getItem(key);
    } catch {
      return key in mem ? mem[key] : null;
    }
  },
  setItem(key: string, value: string): void {
    try {
      window.localStorage.setItem(key, value);
    } catch {
      mem[key] = String(value);
    }
  },
  removeItem(key: string): void {
    try {
      window.localStorage.removeItem(key);
    } catch {
      delete mem[key];
    }
  },
  keys(): string[] {
    try {
      return Object.keys(window.localStorage);
    } catch {
      return Object.keys(mem);
    }
  },
};

function readJSON<T>(key: string, fallback: T): T {
  try {
    const raw = ls.getItem(key);
    if (!raw) return fallback;
    return (JSON.parse(raw) as T) ?? fallback;
  } catch {
    return fallback;
  }
}

export const DEFAULT_CONFIG: TypingConfig = {
  mode: 'learn',
  duration: 30,
  wordTarget: 25,
  wordList: 'english',
  quoteLength: 'all',
  punctuation: false,
  numbers: false,
  difficulty: 'normal',
  liveStats: true,
  soundPack: 'click',
  caretStyle: 'underline',
  fontSize: 'md',
  accent: 'sage',
  pacerMode: 'off',
  pacerWpm: 75,
  boardId: 'glove80',
  layoutId: 'qwerty',
  colorHint: 'all',
  showKeyboard: true,
  showArcs: true,
  showHands: true,
  halfSplay: 0,
  colorblind: false,
  lessonId: SPLIT_LESSONS[0].id,
};

export function loadConfig(): TypingConfig {
  const c = readJSON<Partial<TypingConfig & { live?: boolean }>>('tt-cfg', {});
  const rawSound = ls.getItem('tt-sound');
  let soundPack: TypingConfig['soundPack'] = DEFAULT_CONFIG.soundPack;
  if (c.soundPack && SOUND_PACKS.includes(c.soundPack)) {
    soundPack = c.soundPack;
  } else if (rawSound !== null) {
    const idx = Number(rawSound);
    if (idx === 0) soundPack = 'off';
    else if (idx === 1) soundPack = 'click';
    else if (idx === 2) soundPack = 'beep';
  }

  const validModes: TestMode[] = ['learn', 'time', 'words', 'quote', 'custom', 'zen'];
  const validHints: ColorHintMode[] = ['all', 'word', 'next', 'off'];
  const accentIds = ACCENTS.map((a) => a.id);

  const migratedBrand = ls.getItem('tt-brand-v2') === '1';
  let resolvedAccent: TypingConfig['accent'] =
    c.accent && accentIds.includes(c.accent) ? c.accent : 'sage';
  if (!migratedBrand) {
    ls.setItem('tt-brand-v2', '1');
    if (resolvedAccent === 'ember') resolvedAccent = 'sage';
  }

  const customBoardIds = new Set(loadCustomBoards().map((b) => b.id));
  return {
    mode: c.mode && validModes.includes(c.mode) ? c.mode : DEFAULT_CONFIG.mode,
    duration: DURATIONS.includes(c.duration as (typeof DURATIONS)[number])
      ? (c.duration as number)
      : DEFAULT_CONFIG.duration,
    wordTarget: WORD_TARGETS.includes(c.wordTarget as (typeof WORD_TARGETS)[number])
      ? (c.wordTarget as number)
      : DEFAULT_CONFIG.wordTarget,
    wordList: c.wordList === 'code' ? 'code' : 'english',
    quoteLength:
      c.quoteLength && ['all', 'short', 'medium', 'long'].includes(c.quoteLength)
        ? c.quoteLength
        : 'all',
    punctuation: c.punctuation === true,
    numbers: c.numbers === true,
    difficulty:
      c.difficulty && ['normal', 'expert', 'master'].includes(c.difficulty)
        ? c.difficulty
        : 'normal',
    liveStats: typeof c.liveStats === 'boolean' ? c.liveStats : c.live === true,
    soundPack,
    caretStyle:
      c.caretStyle && ['underline', 'line', 'block'].includes(c.caretStyle)
        ? c.caretStyle
        : 'underline',
    fontSize: c.fontSize && ['sm', 'md', 'lg'].includes(c.fontSize) ? c.fontSize : 'md',
    accent: resolvedAccent,
    pacerMode: c.pacerMode && ['off', 'pb', 'custom'].includes(c.pacerMode) ? c.pacerMode : 'off',
    pacerWpm: typeof c.pacerWpm === 'number' && c.pacerWpm >= 20 && c.pacerWpm <= 220 ? Math.round(c.pacerWpm) : 75,
    boardId:
      c.boardId && (c.boardId in COMPILED_BOARDS || customBoardIds.has(c.boardId))
        ? c.boardId
        : DEFAULT_CONFIG.boardId,
    layoutId: normalizeLayoutId(c.layoutId),
    colorHint: c.colorHint && validHints.includes(c.colorHint) ? c.colorHint : DEFAULT_CONFIG.colorHint,
    showKeyboard: typeof c.showKeyboard === 'boolean' ? c.showKeyboard : true,
    showArcs: typeof c.showArcs === 'boolean' ? c.showArcs : true,
    showHands: typeof c.showHands === 'boolean' ? c.showHands : DEFAULT_CONFIG.showHands,
    halfSplay: c.halfSplay === 10 || c.halfSplay === 15 ? c.halfSplay : 0,
    colorblind: c.colorblind === true,
    lessonId:
      c.lessonId && SPLIT_LESSONS.some((l) => l.id === c.lessonId)
        ? c.lessonId
        : SPLIT_LESSONS[0].id,
  };
}

export function saveConfig(cfg: TypingConfig): void {
  ls.setItem(
    'tt-cfg',
    JSON.stringify({
      ...cfg,
      live: cfg.liveStats,
    }),
  );
  ls.setItem(
    'tt-sound',
    cfg.soundPack === 'off' ? '0' : cfg.soundPack === 'beep' ? '2' : '1',
  );
}

export function loadTheme(): ThemeMode {
  const saved = ls.getItem('tt-theme');
  if (saved === 'dark' || saved === 'light') return saved;
  if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: light)').matches) {
    return 'light';
  }
  return 'dark';
}

export function saveTheme(theme: ThemeMode): void {
  ls.setItem('tt-theme', theme);
}

export type StatsScope = 'setup' | 'layout' | 'all';

type ScopedKeyStatsStore = Record<string, KeyStatsMap>;
type ScopedBigramStatsStore = Record<string, BigramStatsMap>;
type ScopedPbStore = Record<string, Record<string, number>>;

export function getStatsScopeKey(boardId: BoardId, layoutId: LayoutId): string {
  return `${boardId}:${layoutId}`;
}

export function loadHistory(): HistoryEntry[] {
  return readJSON<HistoryEntry[]>('tt-history', []);
}

export function saveHistory(entries: HistoryEntry[]): void {
  ls.setItem('tt-history', JSON.stringify(entries.slice(0, 500)));
}

export function filterHistoryByScope(
  entries: HistoryEntry[],
  scope: StatsScope,
  boardId: BoardId,
  layoutId: LayoutId,
): HistoryEntry[] {
  if (scope === 'all') return entries;
  if (scope === 'layout') return entries.filter((e) => e.layoutId === layoutId);
  return entries.filter((e) => e.boardId === boardId && e.layoutId === layoutId);
}

/** One-time lossless migration from legacy global stats into board+layout scoped buckets */
export function migrateLegacyStats(defaultBoardId: BoardId, defaultLayoutId: LayoutId): void {
  if (ls.getItem('tt-stats-migrated-v1') === '1') return;
  const scopeKey = getStatsScopeKey(defaultBoardId, defaultLayoutId);

  const legacyHistory = readJSON<HistoryEntry[]>('tt-history', []);
  if (legacyHistory.length > 0) {
    let changed = false;
    const stamped = legacyHistory.map((entry) => {
      if (entry.boardId && entry.layoutId) return entry;
      changed = true;
      return {
        ...entry,
        boardId: entry.boardId ?? defaultBoardId,
        layoutId: entry.layoutId ?? defaultLayoutId,
      };
    });
    if (changed) saveHistory(stamped);
  }

  const legacyKs = readJSON<KeyStatsMap>('tt-keystats', {});
  const ksStore = readJSON<ScopedKeyStatsStore>('tt-keystats-v2', {});
  if (Object.keys(legacyKs).length > 0 && !ksStore[scopeKey]) {
    ksStore[scopeKey] = legacyKs;
    ls.setItem('tt-keystats-v2', JSON.stringify(ksStore));
  }

  const legacyBg = readJSON<BigramStatsMap>('tt-bigrams', {});
  const bgStore = readJSON<ScopedBigramStatsStore>('tt-bigrams-v2', {});
  if (Object.keys(legacyBg).length > 0 && !bgStore[scopeKey]) {
    bgStore[scopeKey] = legacyBg;
    ls.setItem('tt-bigrams-v2', JSON.stringify(bgStore));
  }

  const pbStore = readJSON<ScopedPbStore>('tt-pb-v2', {});
  const legacyPbKeys = ls.keys().filter((k) => k.startsWith('tt-pb-') && k !== 'tt-pb-v2');
  if (legacyPbKeys.length > 0) {
    const bucket = pbStore[scopeKey] ? { ...pbStore[scopeKey] } : {};
    let touched = false;
    for (const k of legacyPbKeys) {
      const val = Number(ls.getItem(k) || 0) || 0;
      if (val > 0 && val > (bucket[k] || 0)) {
        bucket[k] = val;
        touched = true;
      }
    }
    if (touched) {
      pbStore[scopeKey] = bucket;
      ls.setItem('tt-pb-v2', JSON.stringify(pbStore));
    }
  }

  ls.setItem('tt-stats-migrated-v1', '1');
}

function mergeKeyStatsMaps(maps: KeyStatsMap[]): KeyStatsMap {
  const out: KeyStatsMap = {};
  for (const m of maps) {
    for (const [ch, st] of Object.entries(m)) {
      const cur = out[ch] || { count: 0, errors: 0 };
      out[ch] = { count: cur.count + st.count, errors: cur.errors + st.errors };
    }
  }
  return out;
}

export function loadKeyStats(boardId?: BoardId, layoutId?: LayoutId): KeyStatsMap {
  if (!boardId || !layoutId) return readJSON<KeyStatsMap>('tt-keystats', {});
  const store = readJSON<ScopedKeyStatsStore>('tt-keystats-v2', {});
  return store[getStatsScopeKey(boardId, layoutId)] || {};
}

export function loadAggregatedKeyStats(
  scope: StatsScope,
  boardId: BoardId,
  layoutId: LayoutId,
): KeyStatsMap {
  const store = readJSON<ScopedKeyStatsStore>('tt-keystats-v2', {});
  if (scope === 'setup') return store[getStatsScopeKey(boardId, layoutId)] || {};
  const matched = Object.entries(store)
    .filter(([key]) => (scope === 'all' ? true : key.endsWith(`:${layoutId}`)))
    .map(([, val]) => val);
  return mergeKeyStatsMaps(matched);
}

export function saveKeyStats(stats: KeyStatsMap, boardId?: BoardId, layoutId?: LayoutId): void {
  if (!boardId || !layoutId) {
    ls.setItem('tt-keystats', JSON.stringify(stats));
    return;
  }
  const store = readJSON<ScopedKeyStatsStore>('tt-keystats-v2', {});
  store[getStatsScopeKey(boardId, layoutId)] = stats;
  ls.setItem('tt-keystats-v2', JSON.stringify(store));
}

export function getPbKey(mode: TestMode, duration: number, wordTarget: number): string {
  if (mode === 'time') return `tt-pb-time-${duration}`;
  if (mode === 'words') return `tt-pb-words-${wordTarget}`;
  return `tt-pb-${mode}`;
}

export function getPb(key: string, boardId?: BoardId, layoutId?: LayoutId): number {
  if (!boardId || !layoutId) return Number(ls.getItem(key) || 0) || 0;
  const store = readJSON<ScopedPbStore>('tt-pb-v2', {});
  return store[getStatsScopeKey(boardId, layoutId)]?.[key] || 0;
}

export function getAggregatedPb(
  scope: StatsScope,
  boardId: BoardId,
  layoutId: LayoutId,
  key: string,
): number {
  const store = readJSON<ScopedPbStore>('tt-pb-v2', {});
  if (scope === 'setup') return store[getStatsScopeKey(boardId, layoutId)]?.[key] || 0;
  let best = 0;
  for (const [scopeKey, bucket] of Object.entries(store)) {
    if (scope === 'layout' && !scopeKey.endsWith(`:${layoutId}`)) continue;
    const val = bucket[key] || 0;
    if (val > best) best = val;
  }
  return best;
}

export function setPb(key: string, wpm: number, boardId?: BoardId, layoutId?: LayoutId): void {
  if (!boardId || !layoutId) {
    ls.setItem(key, String(wpm));
    return;
  }
  const store = readJSON<ScopedPbStore>('tt-pb-v2', {});
  const scopeKey = getStatsScopeKey(boardId, layoutId);
  const bucket = store[scopeKey] ? { ...store[scopeKey] } : {};
  bucket[key] = wpm;
  store[scopeKey] = bucket;
  ls.setItem('tt-pb-v2', JSON.stringify(store));
}

export function clearStatsForScope(
  scope: StatsScope,
  boardId: BoardId,
  layoutId: LayoutId,
): HistoryEntry[] {
  if (scope === 'all') {
    clearAllStats();
    return [];
  }

  const matchesScope = (entry: HistoryEntry) =>
    scope === 'layout'
      ? entry.layoutId === layoutId
      : entry.boardId === boardId && entry.layoutId === layoutId;
  const keyMatchesScope = (scopeKey: string) =>
    scope === 'layout'
      ? scopeKey.endsWith(`:${layoutId}`)
      : scopeKey === getStatsScopeKey(boardId, layoutId);

  const remainingHistory = loadHistory().filter((e) => !matchesScope(e));
  saveHistory(remainingHistory);

  const ksStore = readJSON<ScopedKeyStatsStore>('tt-keystats-v2', {});
  for (const k of Object.keys(ksStore)) {
    if (keyMatchesScope(k)) delete ksStore[k];
  }
  ls.setItem('tt-keystats-v2', JSON.stringify(ksStore));

  const bgStore = readJSON<ScopedBigramStatsStore>('tt-bigrams-v2', {});
  for (const k of Object.keys(bgStore)) {
    if (keyMatchesScope(k)) delete bgStore[k];
  }
  ls.setItem('tt-bigrams-v2', JSON.stringify(bgStore));

  const pbStore = readJSON<ScopedPbStore>('tt-pb-v2', {});
  for (const k of Object.keys(pbStore)) {
    if (keyMatchesScope(k)) delete pbStore[k];
  }
  ls.setItem('tt-pb-v2', JSON.stringify(pbStore));

  return remainingHistory;
}

export function clearAllStats(): void {
  ls.removeItem('tt-history');
  ls.removeItem('tt-keystats');
  ls.removeItem('tt-keystats-v2');
  ls.removeItem('tt-bigrams');
  ls.removeItem('tt-bigrams-v2');
  ls.removeItem('tt-pb-v2');
  ls.keys()
    .filter((k) => k.startsWith('tt-pb-'))
    .forEach((k) => ls.removeItem(k));
  // Mark migrated so removed legacy keys never resurrect
  ls.setItem('tt-stats-migrated-v1', '1');
}

export function clearLocalCache(): void {
  ls.keys()
    .filter((k) => k.startsWith('tt-'))
    .forEach((k) => ls.removeItem(k));
}

export function loadCustomText(): string {
  return (
    ls.getItem('tt-custom-text') ||
    'The quick brown fox jumps over the lazy dog. Pack my box with five dozen liquor jugs. Sphinx of black quartz, judge my vow.'
  );
}

export function saveCustomText(text: string): void {
  ls.setItem('tt-custom-text', text);
}

export type LessonStarsMap = Record<string, number>;

export function loadLessonStars(): LessonStarsMap {
  return readJSON<LessonStarsMap>('tt-lesson-stars', {});
}

export function saveLessonStar(boardId: BoardId, layoutId: LayoutId, lessonId: string, stars: number): LessonStarsMap {
  const cur = loadLessonStars();
  const key = `${boardId}:${layoutId}:${lessonId}`;
  if ((cur[key] || 0) < stars) {
    cur[key] = stars;
    ls.setItem('tt-lesson-stars', JSON.stringify(cur));
  }
  return cur;
}

export function loadBigramStats(boardId?: BoardId, layoutId?: LayoutId): BigramStatsMap {
  if (!boardId || !layoutId) return readJSON<BigramStatsMap>('tt-bigrams', {});
  const store = readJSON<ScopedBigramStatsStore>('tt-bigrams-v2', {});
  return store[getStatsScopeKey(boardId, layoutId)] || {};
}

export function saveBigramStats(stats: BigramStatsMap, boardId?: BoardId, layoutId?: LayoutId): void {
  if (!boardId || !layoutId) {
    ls.setItem('tt-bigrams', JSON.stringify(stats));
    return;
  }
  const store = readJSON<ScopedBigramStatsStore>('tt-bigrams-v2', {});
  store[getStatsScopeKey(boardId, layoutId)] = stats;
  ls.setItem('tt-bigrams-v2', JSON.stringify(store));
}

export type LayoutOverridesMap = Record<string, Record<string, string>>;

export function loadLayoutOverrides(): LayoutOverridesMap {
  return readJSON<LayoutOverridesMap>('tt-layout-overrides', {});
}

export function saveLayoutOverrides(map: LayoutOverridesMap): void {
  ls.setItem('tt-layout-overrides', JSON.stringify(map));
}

export interface WarmupRecord {
  date: string;
  completed: boolean;
  wpm: number;
  acc: number;
}

export function getTodayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function loadTodayWarmup(): WarmupRecord | null {
  const rec = readJSON<WarmupRecord | null>('tt-warmup', null);
  if (!rec || rec.date !== getTodayKey()) return null;
  return rec;
}

export function saveTodayWarmup(wpm: number, acc: number): WarmupRecord {
  const rec: WarmupRecord = { date: getTodayKey(), completed: true, wpm, acc };
  ls.setItem('tt-warmup', JSON.stringify(rec));
  return rec;
}

export function loadCustomBoards(): CustomBoardDef[] {
  const raw = readJSON<unknown>('tt-custom-boards', []);
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (b): b is CustomBoardDef =>
      Boolean(b) &&
      typeof b === 'object' &&
      typeof (b as CustomBoardDef).id === 'string' &&
      typeof (b as CustomBoardDef).label === 'string' &&
      Array.isArray((b as CustomBoardDef).keys) &&
      (b as CustomBoardDef).keys.length >= 10,
  );
}

export function saveCustomBoards(boards: CustomBoardDef[]): void {
  ls.setItem('tt-custom-boards', JSON.stringify(boards));
}
