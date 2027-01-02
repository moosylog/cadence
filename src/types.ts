import type { BoardId } from './data/boards';
import type { ColorHintMode, LayoutId } from './data/layouts';
import type { BigramStatsMap } from './utils/bigrams';

export type TestMode = 'learn' | 'time' | 'words' | 'quote' | 'custom' | 'zen';
export type Difficulty = 'normal' | 'expert' | 'master';
export type WordListId = 'english' | 'code';
export type QuoteLength = 'all' | 'short' | 'medium' | 'long';
export type SoundPack = 'off' | 'click' | 'thock' | 'typewriter' | 'beep';
export type CaretStyle = 'underline' | 'line' | 'block';
export type FontSize = 'sm' | 'md' | 'lg';
export type AccentId = 'ember' | 'ocean' | 'sage' | 'amber' | 'violet';
export type ThemeMode = 'dark' | 'light';
export type PacerMode = 'off' | 'pb' | 'custom';
export type HalfSplayAngle = 0 | 10 | 15;

export interface TypingConfig {
  mode: TestMode;
  duration: number;
  wordTarget: number;
  wordList: WordListId;
  quoteLength: QuoteLength;
  punctuation: boolean;
  numbers: boolean;
  difficulty: Difficulty;
  liveStats: boolean;
  soundPack: SoundPack;
  caretStyle: CaretStyle;
  fontSize: FontSize;
  accent: AccentId;
  pacerMode: PacerMode;
  pacerWpm: number;
  boardId: BoardId;
  layoutId: LayoutId;
  colorHint: ColorHintMode;
  showKeyboard: boolean;
  showArcs: boolean;
  showHands: boolean;
  halfSplay: HalfSplayAngle;
  colorblind: boolean;
  lessonId: string;
}

export interface FingerStat {
  count: number;
  errors: number;
}

export type FingerStatsMap = Record<number, FingerStat>;

export interface KeyStat {
  count: number;
  errors: number;
}

export type KeyStatsMap = Record<string, KeyStat>;

export interface HistorySample {
  t: number;
  wpm: number;
  raw: number;
  inst: number;
  err: number;
  errDelta: number;
}

export interface WordReviewItem {
  index: number;
  expected: string;
  typed: string;
  durationMs: number;
  hadError: boolean;
  correct: boolean;
}

export interface QuoteItem {
  id: string;
  text: string;
  author: string;
  length: 'short' | 'medium' | 'long';
}

export interface TestResult {
  wpm: number;
  acc: number;
  raw: number;
  consistency: number;
  correct: number;
  incorrect: number;
  extra: number;
  missed: number;
  time: number;
  mode: TestMode;
  modeLabel: string;
  pb: boolean;
  prevBest: number;
  history: HistorySample[];
  keyStats: KeyStatsMap;
  wordReviews: WordReviewItem[];
  quoteAuthor?: string;
  practice: boolean;
  weakKeysDrilled?: string[];
  bestCombo: number;
  fingerStats: FingerStatsMap;
  bigramStats: BigramStatsMap;
  lessonId?: string;
  lessonStars?: number;
  lessonTitle?: string;
  boardLabel?: string;
  layoutLabel?: string;
  warmupStage?: number;
  warmupTotal?: number;
  warmupLabel?: string;
  warmupDoneToday?: boolean;
  baselineWpm?: number;
}

export interface HistoryEntry {
  wpm: number;
  acc: number;
  raw: number;
  consistency: number;
  date: number;
  label: string;
  mode?: TestMode;
  boardId?: BoardId;
  layoutId?: LayoutId;
}

export interface CustomTextPreset {
  id: string;
  title: string;
  text: string;
}
