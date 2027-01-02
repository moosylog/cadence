import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  AccentId,
  CaretStyle,
  Difficulty,
  FingerStatsMap,
  FontSize,
  HalfSplayAngle,
  HistoryEntry,
  HistorySample,
  KeyStatsMap,
  PacerMode,
  QuoteLength,
  SoundPack,
  TestMode,
  TestResult,
  ThemeMode,
  TypingConfig,
  WordReviewItem,
} from './types';
import {
  ACCENTS,
  CODE_WORDS,
  DURATIONS,
  ENGLISH_WORDS,
  SOUND_PACKS,
  WORD_TARGETS,
} from './data/wordLists';
import { BOARD_LIST, type BoardId, compileBoard, COMPILED_BOARDS, type CompiledBoard } from './data/boards';
import {
  buildBoardKeyMap,
  type ColorHintMode,
  generateLessonWords,
  getFingerForChar,
  getFingerPalette,
  LAYOUT_OPTIONS,
  type LayoutId,
  lookupKeyForChar,
  PARSED_LAYOUTS,
  SPLIT_LESSONS,
  swapLayoutSlots,
} from './data/layouts';
import {
  clearLocalCache,
  clearStatsForScope,
  DEFAULT_CONFIG,
  filterHistoryByScope,
  getPb,
  getPbKey,
  loadBigramStats,
  loadConfig,
  loadCustomBoards,
  loadCustomText,
  loadHistory,
  loadKeyStats,
  loadLayoutOverrides,
  loadLessonStars,
  loadTheme,
  loadTodayWarmup,
  migrateLegacyStats,
  saveBigramStats,
  saveConfig,
  saveCustomBoards,
  saveCustomText,
  saveHistory,
  saveKeyStats,
  saveLayoutOverrides,
  saveLessonStar,
  saveTheme,
  saveTodayWarmup,
  setPb,
  type LayoutOverridesMap,
  type LessonStarsMap,
  type StatsScope,
} from './utils/storage';
import {
  clearCadenceDeepLink,
  convertAtlasBoard,
  type CustomBoardDef,
  fetchAtlasFromUrl,
  getDefaultVariantIndex,
  parseCadenceDeepLink,
} from './utils/atlas';
import {
  type BigramStatsMap,
  classifyBigramTransition,
  getLayoutSfbs,
  getSlowestBigrams,
} from './utils/bigrams';
import { playKeySound } from './utils/sound';
import {
  calcAcc,
  calcConsistency,
  calcWeeklyBaselineWpm,
  calcWpm,
  computeMissedChars,
  computeNetCorrect,
  generateWords,
  getTopWeakKeys,
  pickQuote,
  rand,
  selectAdaptiveDrillWords,
  splitPassage,
} from './utils/metrics';
import { Toolbar } from './components/Toolbar';
import { TypingStage } from './components/TypingStage';
import { SplitKeyboard, type FlashEvent } from './components/SplitKeyboard';
import { ResultModal } from './components/ResultModal';
import { StatsModal } from './components/StatsModal';
import { CommandPalette, type PaletteCommand } from './components/CommandPalette';
import { CustomTextModal } from './components/CustomTextModal';
import { AddBoardModal } from './components/AddBoardModal';

interface EngineRefState {
  config: TypingConfig;
  practice: boolean;
  practiceKind: 'weak' | 'bigrams';
  practicePool: string[];
  weakKeysDrilled: string[];
  words: string[];
  typed: string[];
  active: number;
  started: boolean;
  finished: boolean;
  startTime: number;
  lastSec: number;
  prevKeys: number;
  prevErrs: number;
  keys: number;
  errors: number;
  correct: number;
  extra: number;
  combo: number;
  bestCombo: number;
  history: HistorySample[];
  keyStats: KeyStatsMap;
  fingerStats: FingerStatsMap;
  bigramStats: BigramStatsMap;
  prevChar: string | undefined;
  lastKeyTime: number;
  wordStartAt: number;
  wordHadErr: boolean;
  wordReviews: WordReviewItem[];
  quoteAuthor?: string;
}

export default function App() {
  const [config, setConfig] = useState<TypingConfig>(() => {
    const cfg = loadConfig();
    migrateLegacyStats(cfg.boardId, cfg.layoutId);
    return cfg;
  });
  const [theme, setTheme] = useState<ThemeMode>(() => loadTheme());
  const [customText, setCustomText] = useState<string>(() => loadCustomText());
  const [historyData, setHistoryData] = useState<HistoryEntry[]>(() => loadHistory());
  const [statsRevision, setStatsRevision] = useState(0);
  const [customBoardDefs, setCustomBoardDefs] = useState<CustomBoardDef[]>(() => loadCustomBoards());
  const customBoards = useMemo<CompiledBoard[]>(
    () => customBoardDefs.map((def) => compileBoard(def)),
    [customBoardDefs],
  );
  const allBoardsMap = useMemo<Record<string, CompiledBoard>>(() => {
    const map: Record<string, CompiledBoard> = { ...COMPILED_BOARDS };
    for (const b of customBoards) map[b.id] = b;
    return map;
  }, [customBoards]);
  const allBoardsMapRef = useRef(allBoardsMap);
  allBoardsMapRef.current = allBoardsMap;

  const [lessonStars, setLessonStars] = useState<LessonStarsMap>(() => loadLessonStars());
  const [layoutOverrides, setLayoutOverrides] = useState<LayoutOverridesMap>(() => loadLayoutOverrides());
  const layoutOverridesRef = useRef(layoutOverrides);
  layoutOverridesRef.current = layoutOverrides;

  const [words, setWords] = useState<string[]>([]);
  const [typed, setTyped] = useState<string[]>(['']);
  const [active, setActive] = useState(0);
  const [quoteAuthor, setQuoteAuthor] = useState<string | undefined>(undefined);
  const [practice, setPractice] = useState(false);

  const [focused, setFocused] = useState(false);
  const [started, setStarted] = useState(false);
  const [finished, setFinished] = useState(false);
  const [typing, setTyping] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  const [toast, setToast] = useState('');
  const [srMsg, setSrMsg] = useState('');

  const [liveWpm, setLiveWpm] = useState(0);
  const [liveAcc, setLiveAcc] = useState(100);
  const [liveStat, setLiveStat] = useState(() =>
    config.mode === 'time' ? String(config.duration) : config.mode === 'zen' ? '0 words · 0s' : '0/1',
  );
  const [combo, setCombo] = useState(0);
  const [prevTypedChar, setPrevTypedChar] = useState<string | undefined>(undefined);
  const [lastFlash, setLastFlash] = useState<FlashEvent | null>(null);
  const [pct, setPct] = useState(0);
  const [pacerCharIndex, setPacerCharIndex] = useState(0);

  const [result, setResult] = useState<TestResult | null>(null);
  const [showStats, setShowStats] = useState(false);
  const [showMore, setShowMore] = useState(false);
  const [showPalette, setShowPalette] = useState(false);
  const [showCustomModal, setShowCustomModal] = useState(false);
  const [showAddBoard, setShowAddBoard] = useState(false);
  const [deepLinkPrefill, setDeepLinkPrefill] = useState<{
    url: string;
    corsFallback: { openUrl: string; boardId: string | null } | null;
    error: string | null;
  } | null>(null);
  const deepLinkHandledRef = useRef(false);
  const deepLinkFetchRef = useRef<Promise<Awaited<ReturnType<typeof fetchAtlasFromUrl>>> | null>(null);
  const [warmupStage, setWarmupStage] = useState<number>(0); // 0=off, 1=focus, 2=flow, 3=benchmark
  const [warmupDoneToday, setWarmupDoneToday] = useState<boolean>(() => Boolean(loadTodayWarmup()?.completed));
  const warmupStageRef = useRef<number>(0);
  useEffect(() => {
    warmupStageRef.current = warmupStage;
  }, [warmupStage]);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const tickRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const failTimerRef = useRef<number | null>(null);
  const flashTimerRef = useRef<number | null>(null);
  const mouseRef = useRef({ x: 0, y: 0 });
  const modalOpenRef = useRef(false);

  const activeBoard = useMemo(
    () => allBoardsMap[config.boardId] || COMPILED_BOARDS.glove80,
    [allBoardsMap, config.boardId],
  );
  const activeOverrides = layoutOverrides[config.layoutId];
  const hasCustomKeys = Boolean(activeOverrides && Object.keys(activeOverrides).length > 0);
  const keyMap = useMemo(
    () => buildBoardKeyMap(activeBoard, config.layoutId, activeOverrides),
    [activeBoard, config.layoutId, activeOverrides],
  );
  const palette = useMemo(
    () => getFingerPalette(theme, config.colorblind),
    [theme, config.colorblind],
  );
  const keyMapRef = useRef(keyMap);
  useEffect(() => {
    keyMapRef.current = keyMap;
  }, [keyMap]);

  const engineRef = useRef<EngineRefState>({
    config,
    practice: false,
    practiceKind: 'weak',
    practicePool: [],
    weakKeysDrilled: [],
    words: [],
    typed: [''],
    active: 0,
    started: false,
    finished: false,
    startTime: 0,
    lastSec: -1,
    prevKeys: 0,
    prevErrs: 0,
    keys: 0,
    errors: 0,
    correct: 0,
    extra: 0,
    combo: 0,
    bestCombo: 0,
    history: [],
    keyStats: {},
    fingerStats: {},
    bigramStats: {},
    prevChar: undefined,
    lastKeyTime: 0,
    wordStartAt: 0,
    wordHadErr: false,
    wordReviews: [],
    quoteAuthor: undefined,
  });

  useEffect(() => {
    engineRef.current.config = config;
    saveConfig(config);
  }, [config]);

  useEffect(() => {
    modalOpenRef.current = showStats || showPalette || showCustomModal || showAddBoard;
  }, [showStats, showPalette, showCustomModal, showAddBoard]);

  // Apply theme & accent variables on document root
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', theme === 'dark');
    saveTheme(theme);
  }, [theme]);

  useEffect(() => {
    const acc = ACCENTS.find((a) => a.id === config.accent) || ACCENTS[0];
    document.documentElement.style.setProperty('--tt-main', acc.color);
  }, [config.accent]);

  // Sync distraction-free typing class on body
  const setTypingMode = useCallback((val: boolean) => {
    setTyping(val);
    document.body.classList.toggle('is-typing', val);
  }, []);

  const stopTick = useCallback(() => {
    if (tickRef.current !== null) {
      window.clearInterval(tickRef.current);
      tickRef.current = null;
    }
  }, []);

  const showToast = useCallback((message: string, ms = 1700) => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(''), ms);
  }, []);

  const pbForCurrent = useMemo(() => {
    if (config.mode === 'zen' || practice) return 0;
    return getPb(
      getPbKey(config.mode, config.duration, config.wordTarget),
      config.boardId,
      config.layoutId,
    );
  }, [config.mode, config.duration, config.wordTarget, config.boardId, config.layoutId, practice, historyData, statsRevision]);

  const effectivePacerWpm = useMemo(() => {
    if (config.pacerMode === 'off') return 0;
    if (config.pacerMode === 'custom') return config.pacerWpm;
    return pbForCurrent;
  }, [config.pacerMode, config.pacerWpm, pbForCurrent]);

  const formatModeLabel = (cfg: TypingConfig, isPractice: boolean): string => {
    if (isPractice) {
      return engineRef.current.practiceKind === 'bigrams'
        ? 'practice bigrams'
        : 'practice weak keys';
    }
    if (cfg.mode === 'learn') {
      const lesson = SPLIT_LESSONS.find((l) => l.id === cfg.lessonId) || SPLIT_LESSONS[0];
      return `learn · ${lesson.title.replace(/^\d+\.\s*/, '').toLowerCase()}`;
    }
    if (cfg.mode === 'time') {
      return `time ${cfg.duration}${cfg.wordList === 'code' ? ' · code' : ''}`;
    }
    if (cfg.mode === 'words') {
      return `words ${cfg.wordTarget}${cfg.wordList === 'code' ? ' · code' : ''}`;
    }
    if (cfg.mode === 'quote') return `quote · ${cfg.quoteLength}`;
    if (cfg.mode === 'custom') return 'custom text';
    return 'zen mode';
  };

  const buildWordSet = useCallback(
    (cfg: TypingConfig, customOverride?: string): { words: string[]; author?: string } => {
      if (cfg.mode === 'learn') {
        const lesson = SPLIT_LESSONS.find((l) => l.id === cfg.lessonId) || SPLIT_LESSONS[0];
        return {
          words: generateLessonWords(
            lesson,
            cfg.layoutId,
            ENGLISH_WORDS,
            layoutOverridesRef.current[cfg.layoutId],
          ),
          author: undefined,
        };
      }
      if (cfg.mode === 'quote') {
        const q = pickQuote(cfg.quoteLength);
        return { words: splitPassage(q.text), author: q.author };
      }
      if (cfg.mode === 'custom') {
        const text = (customOverride ?? customText).trim();
        const parsed = splitPassage(text);
        return {
          words: parsed.length ? parsed : generateWords(25, cfg),
          author: undefined,
        };
      }
      if (cfg.mode === 'zen') {
        return { words: generateWords(60, cfg), author: undefined };
      }
      return {
        words: generateWords(cfg.mode === 'words' ? cfg.wordTarget : 60, cfg),
        author: undefined,
      };
    },
    [customText],
  );

  const triggerFlash = useCallback((charOrKey: string | undefined, isErr: boolean) => {
    const keyObj = lookupKeyForChar(keyMapRef.current, charOrKey);
    if (!keyObj) return;
    setLastFlash({ id: Date.now() + Math.random(), keyIdx: keyObj.idx, error: isErr });
    if (flashTimerRef.current) window.clearTimeout(flashTimerRef.current);
    flashTimerRef.current = window.setTimeout(() => {
      setLastFlash(null);
    }, 150);
  }, []);

  const resetRunState = useCallback(
    (nextWords: string[], cfg: TypingConfig, nextAuthor?: string, isPractice = false) => {
      stopTick();
      if (failTimerRef.current) {
        window.clearTimeout(failTimerRef.current);
        failTimerRef.current = null;
      }

      const en = engineRef.current;
      en.words = nextWords;
      en.typed = [''];
      en.active = 0;
      en.started = false;
      en.finished = false;
      en.startTime = 0;
      en.lastSec = -1;
      en.prevKeys = 0;
      en.prevErrs = 0;
      en.keys = 0;
      en.errors = 0;
      en.correct = 0;
      en.extra = 0;
      en.combo = 0;
      en.bestCombo = 0;
      en.history = [];
      en.keyStats = {};
      en.fingerStats = {};
      en.bigramStats = {};
      en.prevChar = undefined;
      en.lastKeyTime = 0;
      en.wordStartAt = 0;
      en.wordHadErr = false;
      en.wordReviews = [];
      en.quoteAuthor = nextAuthor;
      en.practice = isPractice;

      setWords(nextWords);
      setTyped(['']);
      setActive(0);
      setQuoteAuthor(nextAuthor);
      setPractice(isPractice);
      setStarted(false);
      setFinished(false);
      setResult(null);
      setLiveWpm(0);
      setLiveAcc(100);
      setCombo(0);
      setPrevTypedChar(undefined);
      setLastFlash(null);
      setPct(0);
      setPacerCharIndex(0);
      setTypingMode(false);
      setLiveStat(
        cfg.mode === 'time'
          ? String(cfg.duration)
          : cfg.mode === 'zen'
            ? '0 words · 0s'
            : `0/${Math.max(1, nextWords.length)}`,
      );
    },
    [setTypingMode, stopTick],
  );

  const restartTest = useCallback(
    (cfgOverride?: TypingConfig, customOverride?: string) => {
      const cfg = cfgOverride ?? engineRef.current.config;
      const { words: nextWords, author } = buildWordSet(cfg, customOverride);
      engineRef.current.practicePool = [];
      engineRef.current.weakKeysDrilled = [];
      resetRunState(nextWords, cfg, author, false);
    },
    [buildWordSet, resetRunState],
  );

  const repeatCurrentText = useCallback(() => {
    const en = engineRef.current;
    resetRunState(en.words.slice(), en.config, en.quoteAuthor, en.practice);
    setFocused(true);
    inputRef.current?.focus({ preventScroll: true });
  }, [resetRunState]);

  const finishTest = useCallback(() => {
    const en = engineRef.current;
    if (en.finished) return;
    en.finished = true;
    en.started = false;
    stopTick();
    setTypingMode(false);
    setFinished(true);
    setStarted(false);

    const rawElapsed = en.startTime > 0 ? (Date.now() - en.startTime) / 1000 : 1;
    const elapsed =
      en.config.mode === 'time'
        ? Math.min(Math.max(rawElapsed, 0.5), en.config.duration)
        : Math.max(rawElapsed, 0.5);

    // Record active word if partially typed
    const activeTyped = en.typed[en.active] || '';
    const activeExpected = en.words[en.active] || '';
    if (activeTyped.length > 0 && en.wordReviews.length === en.active) {
      en.wordReviews.push({
        index: en.active,
        expected: activeExpected,
        typed: activeTyped,
        durationMs: en.wordStartAt > 0 ? Date.now() - en.wordStartAt : 0,
        hadError: en.wordHadErr,
        correct: activeTyped === activeExpected,
      });
    }

    const net = computeNetCorrect(en.words, en.typed, en.active);
    const wpm = calcWpm(net, elapsed);
    const raw = calcWpm(en.keys, elapsed);
    const acc = calcAcc(en.correct, en.errors);
    const consistency = calcConsistency(en.history);
    const missed = computeMissedChars(en.words, en.typed, en.active);

    const pbKey = getPbKey(en.config.mode, en.config.duration, en.config.wordTarget);
    const canSavePb = !en.practice && en.config.mode !== 'zen' && en.config.mode !== 'learn';
    const prevBest = canSavePb ? getPb(pbKey, en.config.boardId, en.config.layoutId) : 0;
    const isPb = canSavePb && wpm > prevBest && prevBest > 0;
    if (canSavePb && wpm > prevBest) {
      setPb(pbKey, wpm, en.config.boardId, en.config.layoutId);
    }

    let lessonStarsEarned: number | undefined;
    let lessonTitle: string | undefined;
    if (en.config.mode === 'learn' && !en.practice) {
      const lesson = SPLIT_LESSONS.find((l) => l.id === en.config.lessonId) || SPLIT_LESSONS[0];
      lessonTitle = lesson.title;
      lessonStarsEarned = acc >= 96 && wpm >= lesson.targetWpm ? 3 : acc >= 92 ? 2 : 1;
      const updated = saveLessonStar(en.config.boardId, en.config.layoutId, lesson.id, lessonStarsEarned);
      setLessonStars({ ...updated });
    }

    const curWarmup = warmupStageRef.current;
    const prevHistory = loadHistory();
    const scopedPrevHistory = filterHistoryByScope(
      prevHistory,
      'setup',
      en.config.boardId,
      en.config.layoutId,
    );
    const baselineWpm = calcWeeklyBaselineWpm(scopedPrevHistory);
    let completedWarmupNow = false;
    if (curWarmup === 3) {
      saveTodayWarmup(wpm, acc);
      setWarmupDoneToday(true);
      completedWarmupNow = true;
    }

    const warmupMeta =
      curWarmup > 0
        ? {
            warmupStage: curWarmup,
            warmupTotal: 3,
            warmupLabel:
              curWarmup === 1
                ? 'Focus drill'
                : curWarmup === 2
                  ? 'Rhythm & flow'
                  : '30s benchmark',
            warmupDoneToday: completedWarmupNow,
            baselineWpm,
          }
        : {};

    const label =
      curWarmup > 0
        ? `warm-up ${curWarmup}/3 · ${warmupMeta.warmupLabel?.toLowerCase()}`
        : formatModeLabel(en.config, en.practice);
    const nextResult: TestResult = {
      wpm,
      acc,
      raw,
      consistency,
      correct: en.correct,
      incorrect: Math.max(0, en.errors - en.extra),
      extra: en.extra,
      missed,
      time: Math.max(1, Math.round(elapsed)),
      mode: en.config.mode,
      modeLabel: label,
      pb: isPb,
      prevBest,
      history: en.history.slice(),
      keyStats: { ...en.keyStats },
      fingerStats: { ...en.fingerStats },
      bigramStats: { ...en.bigramStats },
      wordReviews: en.wordReviews.slice(),
      quoteAuthor: en.quoteAuthor,
      practice: en.practice,
      weakKeysDrilled: en.weakKeysDrilled.length ? en.weakKeysDrilled.slice() : undefined,
      bestCombo: en.bestCombo,
      lessonId: en.config.mode === 'learn' ? en.config.lessonId : undefined,
      lessonStars: lessonStarsEarned,
      lessonTitle,
      boardLabel: allBoardsMapRef.current[en.config.boardId]?.shortLabel,
      layoutLabel: PARSED_LAYOUTS[en.config.layoutId]?.label,
      ...warmupMeta,
    };

    const nextHistory: HistoryEntry[] = [
      {
        wpm,
        acc,
        raw,
        consistency,
        date: Date.now(),
        label,
        mode: en.config.mode,
        boardId: en.config.boardId,
        layoutId: en.config.layoutId,
      },
      ...loadHistory(),
    ].slice(0, 500);
    saveHistory(nextHistory);
    setHistoryData(nextHistory);

    const mergedKs = { ...loadKeyStats(en.config.boardId, en.config.layoutId) };
    for (const k of Object.keys(en.keyStats)) {
      const cur = mergedKs[k] || { count: 0, errors: 0 };
      mergedKs[k] = {
        count: cur.count + en.keyStats[k].count,
        errors: cur.errors + en.keyStats[k].errors,
      };
    }
    saveKeyStats(mergedKs, en.config.boardId, en.config.layoutId);

    const mergedBg = { ...loadBigramStats(en.config.boardId, en.config.layoutId) };
    for (const pair of Object.keys(en.bigramStats)) {
      const inc = en.bigramStats[pair];
      const cur = mergedBg[pair] || { count: 0, errors: 0, totalMs: 0, kind: inc.kind };
      mergedBg[pair] = {
        count: cur.count + inc.count,
        errors: cur.errors + inc.errors,
        totalMs: cur.totalMs + inc.totalMs,
        kind: inc.kind,
      };
    }
    saveBigramStats(mergedBg, en.config.boardId, en.config.layoutId);
    setStatsRevision((r) => r + 1);

    setSrMsg(`Test complete. ${wpm} words per minute, ${acc}% accuracy.`);
    setResult(nextResult);
  }, [setTypingMode, stopTick]);

  const onTick = useCallback(() => {
    const en = engineRef.current;
    if (!en.started || en.finished) return;
    const elapsed = (Date.now() - en.startTime) / 1000;
    const sec = Math.floor(elapsed);

    if (sec !== en.lastSec && sec > 0) {
      const dt = sec - Math.max(en.lastSec, 0);
      en.lastSec = sec;
      const wpm = calcWpm(computeNetCorrect(en.words, en.typed, en.active), elapsed);
      const raw = calcWpm(en.keys, elapsed);
      const acc = calcAcc(en.correct, en.errors);
      const inst = Math.round(((en.keys - en.prevKeys) * 12) / dt);
      const errDelta = en.errors - en.prevErrs;
      en.history.push({ t: sec, wpm, raw, inst, err: en.errors, errDelta });
      en.prevKeys = en.keys;
      en.prevErrs = en.errors;
      setLiveWpm(wpm);
      setLiveAcc(acc);
    }

    // Update ghost pacer position smoothly
    const paceTarget =
      en.config.pacerMode === 'custom'
        ? en.config.pacerWpm
        : en.config.pacerMode === 'pb' && !en.practice && en.config.mode !== 'zen'
          ? getPb(
              getPbKey(en.config.mode, en.config.duration, en.config.wordTarget),
              en.config.boardId,
              en.config.layoutId,
            )
          : 0;
    if (paceTarget > 0) {
      setPacerCharIndex((paceTarget * 5 * elapsed) / 60);
    }

    if (en.config.mode === 'time') {
      const rem = Math.max(0, en.config.duration - elapsed);
      setPct((elapsed / en.config.duration) * 100);
      setLiveStat(String(Math.ceil(rem)));
      if (rem <= 0) finishTest();
    } else if (en.config.mode === 'zen') {
      setLiveStat(`${en.active} words · ${sec}s`);
    } else {
      setPct((en.active / Math.max(1, en.words.length)) * 100);
      setLiveStat(`${en.active}/${Math.max(1, en.words.length)}`);
    }
  }, [finishTest]);

  const ensureStarted = useCallback(() => {
    const en = engineRef.current;
    if (!en.started) {
      en.started = true;
      en.startTime = Date.now();
      en.wordStartAt = en.startTime;
      setStarted(true);
      tickRef.current = window.setInterval(onTick, 90);
    }
  }, [onTick]);

  const failRun = useCallback(
    (reason: string) => {
      stopTick();
      setTypingMode(false);
      engineRef.current.finished = true;
      setFinished(true);
      showToast(`Failed — ${reason}`, 1100);
      failTimerRef.current = window.setTimeout(() => {
        restartTest();
      }, 950);
    },
    [restartTest, setTypingMode, showToast, stopTick],
  );

  const recordKeyStat = (expectedChar: string | undefined, isErr: boolean) => {
    if (!expectedChar) return;
    const en = engineRef.current;
    const fIdx = getFingerForChar(keyMapRef.current, expectedChar);
    if (fIdx >= 0 && fIdx <= 8) {
      const fCur = en.fingerStats[fIdx] || { count: 0, errors: 0 };
      fCur.count++;
      if (isErr) fCur.errors++;
      en.fingerStats[fIdx] = fCur;
    }
    const ch = expectedChar.toLowerCase();
    if (ch < 'a' || ch > 'z') return;
    const cur = en.keyStats[ch] || { count: 0, errors: 0 };
    cur.count++;
    if (isErr) cur.errors++;
    en.keyStats[ch] = cur;
  };

  const handleChar = useCallback(
    (k: string) => {
      const en = engineRef.current;
      if (en.finished) return;
      if (
        en.started &&
        en.config.mode === 'time' &&
        Date.now() - en.startTime >= en.config.duration * 1000
      ) {
        finishTest();
        return;
      }

      setFocused(true);
      setShowMore(false);
      ensureStarted();
      if (!document.body.classList.contains('is-typing')) {
        setTypingMode(true);
      }

      const curTyped = en.typed[en.active] || '';
      const curWord = en.words[en.active] || '';
      if (curTyped.length >= curWord.length + 10) return;

      const expected = curWord[curTyped.length];
      const bad = k !== expected;

      en.keys++;
      if (bad) {
        en.errors++;
        en.wordHadErr = true;
        en.combo = 0;
        if (expected === undefined) en.extra++;
      } else if (expected !== undefined) {
        en.correct++;
        en.combo++;
        if (en.combo > en.bestCombo) en.bestCombo = en.combo;
      }
      setCombo(en.combo);

      const now = Date.now();
      if (en.prevChar && expected && en.lastKeyTime > 0) {
        const dt = now - en.lastKeyTime;
        if (dt > 0 && dt <= 2500) {
          const cls = classifyBigramTransition(keyMapRef.current, en.prevChar, expected);
          if (cls && cls.kind !== 'none') {
            const curBg = en.bigramStats[cls.pair] || {
              count: 0,
              errors: 0,
              totalMs: 0,
              kind: cls.kind,
            };
            curBg.count++;
            if (bad) curBg.errors++;
            curBg.totalMs += dt;
            curBg.kind = cls.kind;
            en.bigramStats[cls.pair] = curBg;
          }
        }
      }
      if (expected !== undefined) {
        en.prevChar = expected;
        en.lastKeyTime = now;
        setPrevTypedChar(expected);
      } else {
        en.prevChar = undefined;
        en.lastKeyTime = 0;
        setPrevTypedChar(undefined);
      }

      const keyFinger = expected ? getFingerForChar(keyMapRef.current, expected) : -1;
      const lastCls =
        expected && en.prevChar
          ? classifyBigramTransition(keyMapRef.current, en.prevChar, expected)
          : null;
      const isCleanRoll = lastCls?.kind === 'roll-in' || lastCls?.kind === 'roll-out';

      recordKeyStat(expected, bad);
      triggerFlash(k, bad);
      playKeySound(en.config.soundPack, bad, false, {
        finger: keyFinger >= 0 ? keyFinger : undefined,
        combo: en.combo,
        isRoll: isCleanRoll,
      });

      if (en.config.difficulty === 'master' && bad) {
        failRun('wrong key');
        return;
      }

      const nextTypedWord = curTyped + k;
      en.typed[en.active] = nextTypedWord;
      setTyped(en.typed.slice());

      if (
        en.config.mode !== 'time' &&
        en.config.mode !== 'zen' &&
        en.active === en.words.length - 1 &&
        nextTypedWord === curWord
      ) {
        finishTest();
      }
    },
    [ensureStarted, failRun, finishTest, setTypingMode, triggerFlash],
  );

  const handleSpace = useCallback(() => {
    const en = engineRef.current;
    if (!en.started || en.finished) return;
    if (
      en.config.mode === 'time' &&
      Date.now() - en.startTime >= en.config.duration * 1000
    ) {
      finishTest();
      return;
    }

    const curTyped = en.typed[en.active] || '';
    if (!curTyped.length) return;
    const curWord = en.words[en.active] || '';

    if (en.config.difficulty === 'expert' && curTyped !== curWord) {
      failRun('wrong word');
      return;
    }

    en.wordReviews.push({
      index: en.active,
      expected: curWord,
      typed: curTyped,
      durationMs: en.wordStartAt > 0 ? Date.now() - en.wordStartAt : 0,
      hadError: en.wordHadErr,
      correct: curTyped === curWord,
    });

    en.keys++;
    en.correct++;
    en.combo++;
    if (en.combo > en.bestCombo) en.bestCombo = en.combo;
    setCombo(en.combo);
    triggerFlash(' ', false);
    playKeySound(en.config.soundPack, false, true, { finger: 8, combo: en.combo });

    en.active++;
    en.wordStartAt = Date.now();
    en.wordHadErr = false;
    en.prevChar = undefined;
    en.lastKeyTime = 0;
    setPrevTypedChar(undefined);
    if (en.typed[en.active] === undefined) en.typed[en.active] = '';

    if (
      (en.config.mode === 'time' || en.config.mode === 'zen') &&
      en.active > en.words.length - 14
    ) {
      const more = en.practice && en.practicePool.length
        ? Array.from({ length: 40 }, () => rand(en.practicePool))
        : generateWords(40, en.config);
      en.words = en.words.concat(more);
      setWords(en.words.slice());
    }

    if (en.config.mode !== 'time' && en.config.mode !== 'zen' && en.active >= en.words.length) {
      setActive(en.active);
      setTyped(en.typed.slice());
      finishTest();
      return;
    }

    setActive(en.active);
    setTyped(en.typed.slice());
    if (en.config.mode === 'zen') {
      const sec = Math.floor((Date.now() - en.startTime) / 1000);
      setLiveStat(`${en.active} words · ${sec}s`);
    } else if (en.config.mode !== 'time') {
      setPct((en.active / Math.max(1, en.words.length)) * 100);
      setLiveStat(`${en.active}/${Math.max(1, en.words.length)}`);
    }
  }, [failRun, finishTest]);

  const handleBackspace = useCallback((deleteWord: boolean) => {
    const en = engineRef.current;
    if (en.finished) return;
    playKeySound(en.config.soundPack, false, false, { isBackspace: true });
    const curTyped = en.typed[en.active] || '';

    en.prevChar = undefined;
    en.lastKeyTime = 0;
    setPrevTypedChar(undefined);
    if (deleteWord) {
      if (curTyped.length > 0) {
        en.typed[en.active] = '';
      } else if (en.active > 0) {
        en.active--;
        en.typed[en.active] = '';
        en.wordReviews.pop();
        setActive(en.active);
      }
      setTyped(en.typed.slice());
      return;
    }

    if (curTyped.length > 0) {
      en.typed[en.active] = curTyped.slice(0, -1);
      setTyped(en.typed.slice());
    } else if (en.active > 0) {
      en.active--;
      en.wordReviews.pop();
      setActive(en.active);
      setTyped(en.typed.slice());
    }
  }, []);

  const startWeakPractice = useCallback(() => {
    const en = engineRef.current;
    const weak = getTopWeakKeys(
      loadKeyStats(en.config.boardId, en.config.layoutId),
      5,
    ).map((x) => x.key);
    if (weak.length === 0) {
      showToast('Type a bit more on this setup first to find weak keys', 2200);
      return;
    }
    const source = config.wordList === 'code' ? CODE_WORDS : ENGLISH_WORDS;
    const targetCount = config.mode === 'words' ? config.wordTarget : 50;
    const drillWords = selectAdaptiveDrillWords(source, weak, [], targetCount);

    setWarmupStage(0);
    setShowStats(false);
    setShowMore(false);
    engineRef.current.practiceKind = 'weak';
    engineRef.current.practicePool = drillWords;
    engineRef.current.weakKeysDrilled = weak;
    resetRunState(drillWords, engineRef.current.config, undefined, true);
    setFocused(true);
    inputRef.current?.focus({ preventScroll: true });
    showToast(`Adaptive drill · ${weak.join(' ')}`, 1900);
  }, [config.mode, config.wordList, config.wordTarget, resetRunState, showToast]);

  const startBigramDrill = useCallback(() => {
    const en = engineRef.current;
    const stored = getSlowestBigrams(
      loadBigramStats(en.config.boardId, en.config.layoutId),
      6,
    ).map((x) => x.pair);
    const pairs =
      stored.length >= 2
        ? stored
        : getLayoutSfbs(keyMapRef.current).slice(0, 8);
    if (pairs.length === 0) {
      showToast('No SFB or awkward bigrams found for this layout', 1900);
      return;
    }
    const source = config.wordList === 'code' ? CODE_WORDS : ENGLISH_WORDS;
    const targetCount = config.mode === 'words' ? config.wordTarget : 40;
    const drillWords = selectAdaptiveDrillWords(source, [], pairs, targetCount);

    setWarmupStage(0);
    setShowStats(false);
    setShowMore(false);
    engineRef.current.practiceKind = 'bigrams';
    engineRef.current.practicePool = drillWords;
    engineRef.current.weakKeysDrilled = pairs.slice(0, 5);
    resetRunState(drillWords, engineRef.current.config, undefined, true);
    setFocused(true);
    inputRef.current?.focus({ preventScroll: true });
    showToast(
      `Drilling transitions · ${pairs
        .slice(0, 5)
        .map((p) => p.toUpperCase())
        .join(' ')}`,
      2200,
    );
  }, [config.mode, config.wordList, config.wordTarget, resetRunState, showToast]);

  const runWarmupStage = useCallback(
    (stage: number) => {
      setShowStats(false);
      setShowMore(false);
      setShowPalette(false);
      setWarmupStage(stage);
      warmupStageRef.current = stage;

      if (stage === 1) {
        const curCfg = engineRef.current.config;
        const weak = getTopWeakKeys(
          loadKeyStats(curCfg.boardId, curCfg.layoutId),
          5,
        ).map((x) => x.key);
        const slow = getSlowestBigrams(
          loadBigramStats(curCfg.boardId, curCfg.layoutId),
          5,
        ).map((x) => x.pair);
        const pairs = slow.length >= 2 ? slow : getLayoutSfbs(keyMapRef.current).slice(0, 6);
        const drillWords = selectAdaptiveDrillWords(ENGLISH_WORDS, weak, pairs, 20);
        const stageCfg: TypingConfig = { ...engineRef.current.config, mode: 'words', wordTarget: 20, wordList: 'english' };
        engineRef.current.config = stageCfg;
        engineRef.current.practiceKind = weak.length ? 'weak' : 'bigrams';
        engineRef.current.practicePool = drillWords;
        engineRef.current.weakKeysDrilled = weak.length ? weak : pairs.slice(0, 4);
        resetRunState(drillWords, stageCfg, undefined, true);
        showToast('Warm-up 1/3 · Focus on weak keys & transitions', 2200);
      } else if (stage === 2) {
        const q = pickQuote('medium');
        const stageCfg: TypingConfig = { ...engineRef.current.config, mode: 'quote', quoteLength: 'medium', wordList: 'english' };
        engineRef.current.config = stageCfg;
        resetRunState(splitPassage(q.text), stageCfg, q.author, false);
        showToast('Warm-up 2/3 · Smooth rhythm & clean accuracy', 2200);
      } else if (stage === 3) {
        const stageCfg: TypingConfig = { ...engineRef.current.config, mode: 'time', duration: 30, wordList: 'english', punctuation: false, numbers: false };
        engineRef.current.config = stageCfg;
        resetRunState(generateWords(60, stageCfg), stageCfg, undefined, false);
        showToast('Warm-up 3/3 · 30s benchmark', 2200);
      }
      setFocused(true);
      inputRef.current?.focus({ preventScroll: true });
    },
    [resetRunState, showToast],
  );

  const startDailyWarmup = useCallback(() => runWarmupStage(1), [runWarmupStage]);
  const advanceWarmup = useCallback(() => {
    const cur = warmupStageRef.current;
    if (cur === 1 || cur === 2) {
      runWarmupStage(cur + 1);
    } else {
      setWarmupStage(0);
      warmupStageRef.current = 0;
      restartTest();
    }
  }, [restartTest, runWarmupStage]);

  // Initial mount run
  useEffect(() => {
    restartTest(config);
    return () => {
      stopTick();
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      if (failTimerRef.current) window.clearTimeout(failTimerRef.current);
      if (flashTimerRef.current) window.clearTimeout(flashTimerRef.current);
      document.body.classList.remove('is-typing');
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Global keyboard handler
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.getModifierState) {
        setCapsLock(e.getModifierState('CapsLock'));
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        if (!showStats && !showCustomModal && !showAddBoard) {
          e.preventDefault();
          setShowPalette((prev) => !prev);
          setShowMore(false);
          setTypingMode(false);
        }
        return;
      }

      if (modalOpenRef.current) {
        if (e.key === 'Escape' && showStats) {
          setShowStats(false);
        }
        return;
      }

      if (showMore && e.key === 'Escape') {
        setShowMore(false);
        return;
      }

      if (e.key === 'Tab' || e.key === 'Escape') {
        e.preventDefault();
        restartTest();
        setFocused(true);
        return;
      }

      if (engineRef.current.finished && result && e.key === 'Enter') {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag !== 'BUTTON') {
          e.preventDefault();
          restartTest();
          setFocused(true);
        }
        return;
      }

      if (engineRef.current.config.mode === 'zen' && e.shiftKey && e.key === 'Enter' && engineRef.current.started) {
        e.preventDefault();
        finishTest();
        return;
      }

      if (engineRef.current.finished) return;

      if (e.key === 'Backspace') {
        e.preventDefault();
        handleBackspace(e.ctrlKey || e.altKey || e.metaKey);
        return;
      }

      if (e.ctrlKey || e.metaKey || e.altKey) return;

      if (e.key === ' ') {
        e.preventDefault();
        handleSpace();
        return;
      }

      if (e.key.length === 1) {
        e.preventDefault();
        handleChar(e.key);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.getModifierState) setCapsLock(e.getModifierState('CapsLock'));
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [
    advanceWarmup,
    finishTest,
    handleBackspace,
    handleChar,
    handleSpace,
    restartTest,
    result,
    setTypingMode,
    showCustomModal,
    showAddBoard,
    showMore,
    showStats,
  ]);

  // Reveal UI when mouse moves during typing; unfocus on window blur
  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      const dist =
        Math.abs(e.clientX - mouseRef.current.x) + Math.abs(e.clientY - mouseRef.current.y);
      if (dist > 8 && document.body.classList.contains('is-typing')) {
        setTypingMode(false);
      }
      mouseRef.current = { x: e.clientX, y: e.clientY };
    };
    const onBlur = () => {
      setTypingMode(false);
      if (!modalOpenRef.current) setFocused(false);
    };
    const onVis = () => {
      if (document.hidden) onBlur();
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('blur', onBlur);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [setTypingMode]);

  const updateConfig = useCallback(
    (patch: Partial<TypingConfig>, shouldRestart: boolean) => {
      const next: TypingConfig = { ...engineRef.current.config, ...patch };
      engineRef.current.config = next;
      setConfig(next);
      if (shouldRestart) {
        setWarmupStage(0);
        warmupStageRef.current = 0;
        restartTest(next);
      }
    },
    [restartTest],
  );

  const handleCycleSound = () => {
    const idx = SOUND_PACKS.indexOf(config.soundPack);
    const nextPack = SOUND_PACKS[(idx + 1) % SOUND_PACKS.length];
    updateConfig({ soundPack: nextPack }, false);
    if (nextPack !== 'off') playKeySound(nextPack, false, false);
  };

  const handleClearStats = useCallback(
    (scope: StatsScope) => {
      const en = engineRef.current;
      const remaining = clearStatsForScope(scope, en.config.boardId, en.config.layoutId);
      setHistoryData(remaining);
      setStatsRevision((r) => r + 1);
      const msg =
        scope === 'all'
          ? 'All stats cleared'
          : scope === 'layout'
            ? `Cleared ${PARSED_LAYOUTS[en.config.layoutId]?.label || en.config.layoutId} stats`
            : `Cleared ${allBoardsMapRef.current[en.config.boardId]?.shortLabel || en.config.boardId} · ${PARSED_LAYOUTS[en.config.layoutId]?.label || en.config.layoutId} stats`;
      showToast(msg, 1800);
    },
    [showToast],
  );

  const handleClearLocalCache = useCallback(() => {
    clearLocalCache();
    setHistoryData([]);
    setStatsRevision((r) => r + 1);
    setLessonStars({});
    setCustomBoardDefs([]);
    layoutOverridesRef.current = {};
    setLayoutOverrides({});
    const defaultPassage = loadCustomText();
    setCustomText(defaultPassage);
    engineRef.current.config = DEFAULT_CONFIG;
    setConfig(DEFAULT_CONFIG);
    setShowMore(false);
    setShowStats(false);
    setShowAddBoard(false);
    restartTest(DEFAULT_CONFIG, defaultPassage);
    showToast('Local cache cleared', 1800);
  }, [restartTest, showToast]);

  const handleAddCustomBoard = useCallback(
    (def: CustomBoardDef) => {
      setCustomBoardDefs((prev) => {
        const idx = prev.findIndex((b) => b.id === def.id);
        const next = idx >= 0 ? prev.map((b, i) => (i === idx ? def : b)) : [...prev, def];
        saveCustomBoards(next);
        return next;
      });
      updateConfig({ boardId: def.id }, false);
      showToast(`Added ${def.shortLabel}`, 1800);
    },
    [showToast, updateConfig],
  );

  const handleRemoveCustomBoard = useCallback(
    (boardId: string) => {
      let removedName = '';
      setCustomBoardDefs((prev) => {
        const target = prev.find((b) => b.id === boardId);
        removedName = target?.shortLabel || boardId;
        const next = prev.filter((b) => b.id !== boardId);
        saveCustomBoards(next);
        return next;
      });
      if (engineRef.current.config.boardId === boardId) {
        updateConfig({ boardId: DEFAULT_CONFIG.boardId }, false);
      }
      showToast(`Removed ${removedName}`, 1600);
    },
    [showToast, updateConfig],
  );

  const handleRenameCustomBoard = useCallback(
    (boardId: string, newLabel: string) => {
      const trimmed = newLabel.trim();
      if (!trimmed) return;
      setCustomBoardDefs((prev) => {
        const next = prev.map((b) =>
          b.id === boardId ? { ...b, label: trimmed, shortLabel: trimmed } : b,
        );
        saveCustomBoards(next);
        return next;
      });
      showToast(`Renamed to ${trimmed}`, 1600);
    },
    [showToast],
  );

  // Two-way deep link support: ?atlas=<id|url> or #add=<id> / #atlas=<id>
  useEffect(() => {
    if (deepLinkHandledRef.current) return;
    const link = parseCadenceDeepLink(window.location);
    if (!link) return;

    const targetLower = link.boardId.toLowerCase();
    const saved = customBoardDefs.find(
      (b) =>
        b.sourceId.toLowerCase() === targetLower ||
        b.id.toLowerCase() === `atlas:${targetLower}`,
    );
    if (saved) {
      deepLinkHandledRef.current = true;
      updateConfig({ boardId: saved.id }, false);
      showToast(`Switched to ${saved.shortLabel}`, 1900);
      clearCadenceDeepLink();
      return;
    }

    const builtIn = COMPILED_BOARDS[targetLower];
    if (builtIn) {
      deepLinkHandledRef.current = true;
      updateConfig({ boardId: builtIn.id }, false);
      showToast(`Switched to ${builtIn.shortLabel}`, 1900);
      clearCadenceDeepLink();
      return;
    }

    let cancelled = false;
    if (!deepLinkFetchRef.current) {
      deepLinkFetchRef.current = fetchAtlasFromUrl(link.normalizedUrl);
    }
    void deepLinkFetchRef.current.then((res) => {
      if (cancelled || deepLinkHandledRef.current) return;
      deepLinkHandledRef.current = true;
      if (res.ok) {
        const match =
          res.boards.find((b) => (b.id || '').toLowerCase() === targetLower) ||
          (res.boards.length === 1 ? res.boards[0] : undefined);
        if (match) {
          const converted = convertAtlasBoard(match, getDefaultVariantIndex(match), link.atlasOpenUrl);
          if (!('error' in converted)) {
            handleAddCustomBoard(converted.def);
            showToast(`Imported ${converted.def.shortLabel} from Atlas`, 2200);
            clearCadenceDeepLink();
            return;
          }
        }
      }
      setDeepLinkPrefill({
        url: link.atlasOpenUrl,
        corsFallback: !res.ok && res.kind === 'cors'
          ? { openUrl: res.atlasOpenUrl, boardId: res.boardId || link.boardId }
          : null,
        error: !res.ok ? res.message : `Could not auto-import "${link.boardId}" — paste its JSON below.`,
      });
      setShowMore(false);
      setTypingMode(false);
      setShowAddBoard(true);
      clearCadenceDeepLink();
    });

    return () => {
      cancelled = true;
    };
  }, [customBoardDefs, handleAddCustomBoard, setTypingMode, showToast, updateConfig]);

  const handleSaveCustomText = (text: string) => {
    saveCustomText(text);
    setCustomText(text);
    setShowCustomModal(false);
    const nextCfg: TypingConfig = { ...config, mode: 'custom' };
    setConfig(nextCfg);
    engineRef.current.config = nextCfg;
    restartTest(nextCfg, text);
    setFocused(true);
    inputRef.current?.focus({ preventScroll: true });
  };

  const handleSwapSlots = useCallback(
    (fromSlot: string, toSlot: string) => {
      const lid = engineRef.current.config.layoutId;
      const curOv = layoutOverridesRef.current[lid];
      const { nextOverrides, tokenA, tokenB } = swapLayoutSlots(lid, curOv, fromSlot, toSlot);
      const nextAll: LayoutOverridesMap = { ...layoutOverridesRef.current };
      if (Object.keys(nextOverrides).length === 0) {
        delete nextAll[lid];
      } else {
        nextAll[lid] = nextOverrides;
      }
      layoutOverridesRef.current = nextAll;
      setLayoutOverrides(nextAll);
      saveLayoutOverrides(nextAll);

      const disp = (tok: string) => (tok === '_' ? 'empty' : tok.toUpperCase());
      showToast(`Swapped ${disp(tokenA)} ↔ ${disp(tokenB)}`, 1500);
    },
    [showToast],
  );

  const handleResetLayoutKeys = useCallback(() => {
    const lid = engineRef.current.config.layoutId;
    const nextAll: LayoutOverridesMap = { ...layoutOverridesRef.current };
    delete nextAll[lid];
    layoutOverridesRef.current = nextAll;
    setLayoutOverrides(nextAll);
    saveLayoutOverrides(nextAll);
    showToast('Reset layout keys to default', 1500);
  }, [showToast]);

  const handleMobileInput = (inputType: string, data: string | null) => {
    if (finished || modalOpenRef.current) return;
    if (inputType === 'deleteContentBackward') {
      handleBackspace(false);
    } else if (data) {
      for (const ch of data) {
        if (ch === ' ') handleSpace();
        else handleChar(ch);
      }
    }
  };

  const commands: PaletteCommand[] = useMemo(
    () => [
      ...[...BOARD_LIST, ...customBoards].map((b) => ({
        group: 'board',
        label: b.label,
        active: config.boardId === b.id,
        run: () => updateConfig({ boardId: b.id }, false),
      })),
      {
        group: 'board',
        label: 'add custom board from atlas…',
        run: () => setShowAddBoard(true),
      },
      ...LAYOUT_OPTIONS.map((l) => ({
        group: 'layout',
        label: l.optionLabel,
        active: config.layoutId === l.id,
        run: () => updateConfig({ layoutId: l.id }, config.mode === 'learn'),
      })),
      ...(['all', 'word', 'next', 'off'] as ColorHintMode[]).map((ch) => ({
        group: 'colors',
        label: `column hints: ${ch}`,
        active: config.colorHint === ch,
        run: () => updateConfig({ colorHint: ch }, false),
      })),
      ...(['learn', 'time', 'words', 'quote', 'custom', 'zen'] as TestMode[]).map((m) => ({
        group: 'mode',
        label: m,
        active: !practice && config.mode === m,
        run: () => updateConfig({ mode: m }, true),
      })),
      ...SPLIT_LESSONS.map((l) => ({
        group: 'lesson',
        label: l.title,
        active: config.mode === 'learn' && config.lessonId === l.id,
        run: () => updateConfig({ mode: 'learn', lessonId: l.id }, true),
      })),
      ...DURATIONS.map((d) => ({
        group: 'time',
        label: `${d} seconds`,
        active: config.mode === 'time' && config.duration === d,
        run: () => updateConfig({ mode: 'time', duration: d }, true),
      })),
      ...WORD_TARGETS.map((n) => ({
        group: 'words',
        label: `${n} words`,
        active: config.mode === 'words' && config.wordTarget === n,
        run: () => updateConfig({ mode: 'words', wordTarget: n }, true),
      })),
      ...(['all', 'short', 'medium', 'long'] as QuoteLength[]).map((len) => ({
        group: 'quote',
        label: `${len} quote`,
        active: config.mode === 'quote' && config.quoteLength === len,
        run: () => updateConfig({ mode: 'quote', quoteLength: len }, true),
      })),
      {
        group: 'dictionary',
        label: 'english words',
        active: config.wordList === 'english',
        run: () => updateConfig({ wordList: 'english' }, true),
      },
      {
        group: 'dictionary',
        label: 'code keywords',
        active: config.wordList === 'code',
        run: () => updateConfig({ wordList: 'code' }, true),
      },
      {
        group: 'extras',
        label: 'punctuation',
        active: config.punctuation,
        run: () => updateConfig({ punctuation: !config.punctuation }, true),
      },
      {
        group: 'extras',
        label: 'numbers',
        active: config.numbers,
        run: () => updateConfig({ numbers: !config.numbers }, true),
      },
      ...(['normal', 'expert', 'master'] as Difficulty[]).map((d) => ({
        group: 'difficulty',
        label: d,
        active: config.difficulty === d,
        run: () => updateConfig({ difficulty: d }, true),
      })),
      ...SOUND_PACKS.map((sp) => ({
        group: 'sound',
        label: sp,
        active: config.soundPack === sp,
        run: () => {
          updateConfig({ soundPack: sp }, false);
          if (sp !== 'off') playKeySound(sp, false, false);
        },
      })),
      ...(['underline', 'line', 'block'] as CaretStyle[]).map((cs) => ({
        group: 'caret',
        label: cs,
        active: config.caretStyle === cs,
        run: () => updateConfig({ caretStyle: cs }, false),
      })),
      ...ACCENTS.map((a) => ({
        group: 'accent',
        label: a.label.toLowerCase(),
        active: config.accent === a.id,
        run: () => updateConfig({ accent: a.id }, false),
      })),
      ...(['off', 'pb', 'custom'] as PacerMode[]).map((pm) => ({
        group: 'pacer',
        label: pm === 'off' ? 'off' : pm === 'pb' ? 'personal best' : `custom (${config.pacerWpm} wpm)`,
        active: config.pacerMode === pm,
        run: () => updateConfig({ pacerMode: pm }, false),
      })),
      {
        group: 'app',
        label: config.showKeyboard ? 'hide visual keyboard' : 'show visual keyboard',
        active: config.showKeyboard,
        run: () => updateConfig({ showKeyboard: !config.showKeyboard }, false),
      },
      {
        group: 'app',
        label: config.showArcs ? 'hide transition flow arcs' : 'show transition flow arcs',
        active: config.showArcs,
        run: () => updateConfig({ showArcs: !config.showArcs }, false),
      },
      {
        group: 'app',
        label: config.showHands ? 'hide hands overlay' : 'show hands overlay',
        active: config.showHands,
        run: () => updateConfig({ showHands: !config.showHands }, false),
      },
      ...([0, 10, 15] as HalfSplayAngle[]).map((deg) => ({
        group: 'app',
        label: `half splay: ${deg}°`,
        active: config.halfSplay === deg,
        run: () => updateConfig({ halfSplay: deg }, false),
      })),
      ...(hasCustomKeys
        ? [
            {
              group: 'app',
              label: 'reset custom key swaps',
              run: handleResetLayoutKeys,
            },
          ]
        : []),
      {
        group: 'app',
        label: config.colorblind
          ? 'distinct left/right finger colors'
          : 'primary mirrored finger colors (colorblind)',
        active: config.colorblind,
        run: () => updateConfig({ colorblind: !config.colorblind }, false),
      },
      {
        group: 'app',
        label: config.liveStats ? 'hide live stats' : 'show live stats',
        active: config.liveStats,
        run: () => updateConfig({ liveStats: !config.liveStats }, false),
      },
      {
        group: 'app',
        label: theme === 'dark' ? 'switch to light theme' : 'switch to dark theme',
        run: () => setTheme((t) => (t === 'dark' ? 'light' : 'dark')),
      },
      { group: 'app', label: 'edit custom passage', run: () => setShowCustomModal(true) },
      { group: 'app', label: 'start daily warm-up (3 steps)', run: startDailyWarmup },
      { group: 'app', label: 'drill slow bigrams / SFBs', run: startBigramDrill },
      { group: 'app', label: 'practice weak keys', run: startWeakPractice },
      { group: 'app', label: 'open stats & progress', run: () => setShowStats(true) },
      { group: 'app', label: 'clear local cache', run: handleClearLocalCache },
      { group: 'app', label: 'restart test', run: () => restartTest() },
    ],
    [
      config,
      customBoards,
      handleClearLocalCache,
      handleResetLayoutKeys,
      hasCustomKeys,
      practice,
      restartTest,
      startBigramDrill,
      startDailyWarmup,
      startWeakPractice,
      theme,
      updateConfig,
    ],
  );

  // Determine exact next character to highlight on the visual split keyboard
  const curWordStr = words[active] || '';
  const curTypedStr = typed[active] || '';
  const nextCharForBoard =
    finished || !words.length
      ? undefined
      : curTypedStr.length < curWordStr.length
        ? curWordStr[curTypedStr.length]
        : ' ';

  const lessonHighlightChars = useMemo(() => {
    if (config.mode !== 'learn' || practice) return undefined;
    const lesson = SPLIT_LESSONS.find((l) => l.id === config.lessonId);
    return lesson ? new Set(lesson.getChars(config.layoutId, activeOverrides)) : undefined;
  }, [config.mode, config.lessonId, config.layoutId, activeOverrides, practice]);

  const activeLessonIdx = SPLIT_LESSONS.findIndex((l) => l.id === config.lessonId);
  const hasNextLesson = config.mode === 'learn' && activeLessonIdx >= 0 && activeLessonIdx < SPLIT_LESSONS.length - 1;

  const handleNextLesson = () => {
    if (!hasNextLesson) {
      restartTest();
      return;
    }
    const nextLesson = SPLIT_LESSONS[activeLessonIdx + 1];
    updateConfig({ mode: 'learn', lessonId: nextLesson.id }, true);
    setFocused(true);
    inputRef.current?.focus({ preventScroll: true });
  };

  return (
    <div className="tt-ambient min-h-dvh w-full flex flex-col items-center justify-center px-4 py-5 sm:px-7 sm:py-7">
      <div className="sr-only" role="status" aria-live="polite">
        {srMsg}
      </div>

      <main className="w-full max-w-[1140px] flex flex-col gap-3.5 sm:gap-4">
        <Toolbar
          config={config}
          boardShortLabel={activeBoard.shortLabel}
          customBoards={customBoards}
          theme={theme}
          practice={practice}
          showMore={showMore}
          pbForCurrent={pbForCurrent}
          lessonStars={lessonStars}
          warmupStage={warmupStage}
          warmupDoneToday={warmupDoneToday}
          onStartWarmup={startDailyWarmup}
          onToggleMore={() => setShowMore((v) => !v)}
          onCloseMore={() => setShowMore(false)}
          onSetMode={(mode) => updateConfig({ mode }, true)}
          onSetLesson={(lessonId) => updateConfig({ mode: 'learn', lessonId }, true)}
          onSetBoard={(boardId: BoardId) => updateConfig({ boardId }, false)}
          onSetLayout={(layoutId: LayoutId) =>
            updateConfig({ layoutId }, config.mode === 'learn')
          }
          onSetColorHint={(colorHint: ColorHintMode) => updateConfig({ colorHint }, false)}
          onToggleKeyboard={() => updateConfig({ showKeyboard: !config.showKeyboard }, false)}
          onToggleArcs={() => updateConfig({ showArcs: !config.showArcs }, false)}
          onToggleHands={() => updateConfig({ showHands: !config.showHands }, false)}
          onSetHalfSplay={(halfSplay: HalfSplayAngle) => updateConfig({ halfSplay }, false)}
          onToggleColorblind={() => updateConfig({ colorblind: !config.colorblind }, false)}
          onSetDuration={(duration) => updateConfig({ duration }, true)}
          onSetWordTarget={(wordTarget) => updateConfig({ wordTarget }, true)}
          onSetQuoteLength={(quoteLength) => updateConfig({ quoteLength }, true)}
          onToggleExtra={(key) =>
            updateConfig({ [key]: !config[key] } as Partial<TypingConfig>, true)
          }
          onToggleCode={() =>
            updateConfig({ wordList: config.wordList === 'code' ? 'english' : 'code' }, true)
          }
          onSetDifficulty={(difficulty) => updateConfig({ difficulty }, true)}
          onSetLiveStats={(liveStats) => updateConfig({ liveStats }, false)}
          onSetSound={(soundPack: SoundPack) => {
            updateConfig({ soundPack }, false);
            if (soundPack !== 'off') playKeySound(soundPack, false, false);
          }}
          onCycleSound={handleCycleSound}
          onSetCaret={(caretStyle: CaretStyle) => updateConfig({ caretStyle }, false)}
          onSetFontSize={(fontSize: FontSize) => updateConfig({ fontSize }, false)}
          onSetAccent={(accent: AccentId) => updateConfig({ accent }, false)}
          onSetPacerMode={(pacerMode: PacerMode) => updateConfig({ pacerMode }, false)}
          onSetPacerWpm={(pacerWpm: number) => updateConfig({ pacerWpm }, false)}
          onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
          onOpenStats={() => {
            setShowMore(false);
            setTypingMode(false);
            setShowStats(true);
          }}
          onOpenPalette={() => {
            setShowMore(false);
            setTypingMode(false);
            setShowPalette(true);
          }}
          onOpenCustomText={() => {
            setShowMore(false);
            setTypingMode(false);
            setShowCustomModal(true);
          }}
          onOpenAddBoard={() => {
            setShowMore(false);
            setTypingMode(false);
            setShowAddBoard(true);
          }}
          onNewWeakSet={startWeakPractice}
          onClearCache={handleClearLocalCache}
        />

        <TypingStage
          mode={config.mode}
          words={words}
          typed={typed}
          active={active}
          focused={focused}
          started={started}
          finished={finished}
          typing={typing}
          capsLock={capsLock}
          toast={toast}
          liveStats={config.liveStats}
          liveWpm={liveWpm}
          liveAcc={liveAcc}
          liveStat={liveStat}
          combo={combo}
          pct={pct}
          caretStyle={config.caretStyle}
          fontSize={config.fontSize}
          quoteAuthor={quoteAuthor}
          practice={practice}
          warmupStage={warmupStage}
          pacerActive={effectivePacerWpm > 0}
          pacerWpm={effectivePacerWpm}
          pacerCharIndex={pacerCharIndex}
          colorHint={config.colorHint}
          keyMap={keyMap}
          palette={palette}
          onFocus={() => {
            setFocused(true);
            inputRef.current?.focus({ preventScroll: true });
          }}
          onRestart={() => {
            restartTest();
            setFocused(true);
            inputRef.current?.focus({ preventScroll: true });
          }}
          onFinishZen={finishTest}
          onMobileInput={handleMobileInput}
          inputRef={inputRef}
        />

        {config.showKeyboard && (
          <SplitKeyboard
            board={activeBoard}
            keyMap={keyMap}
            palette={palette}
            mirroredPrimary={config.colorblind}
            prevChar={prevTypedChar}
            nextChar={nextCharForBoard}
            lastFlash={lastFlash}
            highlightChars={lessonHighlightChars}
            showArcs={config.showArcs}
            onToggleArcs={() => updateConfig({ showArcs: !config.showArcs }, false)}
            showHands={config.showHands}
            onToggleHands={() => updateConfig({ showHands: !config.showHands }, false)}
            halfSplay={config.halfSplay}
            onCycleSplay={() => {
              const next: HalfSplayAngle =
                config.halfSplay === 0 ? 10 : config.halfSplay === 10 ? 15 : 0;
              updateConfig({ halfSplay: next }, false);
            }}
            theme={theme}
            onSwapSlots={handleSwapSlots}
            hasCustomKeys={hasCustomKeys}
            onResetKeys={handleResetLayoutKeys}
          />
        )}

        {/* Whisper-quiet Shortcut Hints */}
        <footer className="hide-while-typing flex items-center justify-center pt-0.5 text-[11px] text-[var(--tt-sub)] font-typing">
          <span className="hidden sm:inline-flex items-center gap-2">
            <span>
              <kbd className="px-1.5 py-0.5 rounded border border-[var(--tt-border)] bg-[var(--tt-on)] text-[var(--tt-dim)] text-[10.5px]">
                tab
              </kbd>{' '}
              restart
            </span>
            <span className="opacity-35" aria-hidden="true">·</span>
            <span>
              <kbd className="px-1.5 py-0.5 rounded border border-[var(--tt-border)] bg-[var(--tt-on)] text-[var(--tt-dim)] text-[10.5px]">
                ctrl+bksp
              </kbd>{' '}
              delete word
            </span>
            <span className="opacity-35" aria-hidden="true">·</span>
            <span>
              <kbd className="px-1.5 py-0.5 rounded border border-[var(--tt-border)] bg-[var(--tt-on)] text-[var(--tt-dim)] text-[10.5px]">
                ⌘k
              </kbd>{' '}
              commands
            </span>
            {config.showKeyboard && (
              <>
                <span className="opacity-35" aria-hidden="true">·</span>
                <span>drag any key to swap</span>
              </>
            )}
          </span>
        </footer>
      </main>

      {finished && result && (
        <ResultModal
          result={result}
          board={activeBoard}
          keyMap={keyMap}
          palette={palette}
          hasNextLesson={hasNextLesson}
          onRepeat={repeatCurrentText}
          onNextLesson={handleNextLesson}
          onNext={() => {
            setWarmupStage(0);
            warmupStageRef.current = 0;
            restartTest();
            setFocused(true);
            inputRef.current?.focus({ preventScroll: true });
          }}
          onAdvanceWarmup={advanceWarmup}
          onPracticeWeak={startWeakPractice}
          onDrillBigrams={startBigramDrill}
        />
      )}

      {showStats && (
        <StatsModal
          history={historyData}
          statsRevision={statsRevision}
          board={activeBoard}
          boardsMap={allBoardsMap}
          layoutId={config.layoutId}
          layoutLabel={PARSED_LAYOUTS[config.layoutId]?.label || config.layoutId}
          keyMap={keyMap}
          onClose={() => setShowStats(false)}
          onPracticeWeak={startWeakPractice}
          onClearScope={handleClearStats}
        />
      )}

      {showPalette && (
        <CommandPalette
          commands={commands}
          onClose={() => setShowPalette(false)}
        />
      )}

      {showCustomModal && (
        <CustomTextModal
          initialText={customText}
          onSave={handleSaveCustomText}
          onClose={() => setShowCustomModal(false)}
        />
      )}

      {showAddBoard && (
        <AddBoardModal
          customBoards={customBoards}
          customBoardDefs={customBoardDefs}
          activeBoardId={config.boardId}
          palette={palette}
          initialAtlasUrl={deepLinkPrefill?.url}
          initialCorsFallback={deepLinkPrefill?.corsFallback}
          initialError={deepLinkPrefill?.error}
          onAddBoard={handleAddCustomBoard}
          onSelectBoard={(boardId) => updateConfig({ boardId }, false)}
          onRenameBoard={handleRenameCustomBoard}
          onRemoveBoard={handleRemoveCustomBoard}
          onClose={() => {
            setShowAddBoard(false);
            setDeepLinkPrefill(null);
          }}
        />
      )}
    </div>
  );
}
