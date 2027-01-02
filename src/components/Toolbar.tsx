import { useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  Check,
  ChevronDown,
  Code2,
  Command,
  Keyboard,
  Moon,
  MoreHorizontal,
  PenLine,
  Sun,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  AccentId,
  CaretStyle,
  Difficulty,
  FontSize,
  HalfSplayAngle,
  PacerMode,
  QuoteLength,
  SoundPack,
  TestMode,
  ThemeMode,
  TypingConfig,
} from '../types';
import { ACCENTS, DURATIONS, SOUND_PACKS, WORD_TARGETS } from '../data/wordLists';
import { BOARD_LIST, type BoardId, type CompiledBoard } from '../data/boards';
import {
  type ColorHintMode,
  LAYOUT_OPTIONS,
  type LayoutId,
  SPLIT_LESSONS,
} from '../data/layouts';
import type { LessonStarsMap } from '../utils/storage';

interface ToolbarProps {
  config: TypingConfig;
  boardShortLabel: string;
  customBoards: CompiledBoard[];
  theme: ThemeMode;
  practice: boolean;
  showMore: boolean;
  pbForCurrent: number;
  lessonStars: LessonStarsMap;
  warmupStage: number;
  warmupDoneToday: boolean;
  onStartWarmup: () => void;
  onToggleMore: () => void;
  onCloseMore: () => void;
  onSetMode: (mode: TestMode) => void;
  onSetLesson: (lessonId: string) => void;
  onSetBoard: (boardId: BoardId) => void;
  onSetLayout: (layoutId: LayoutId) => void;
  onSetColorHint: (hint: ColorHintMode) => void;
  onToggleKeyboard: () => void;
  onToggleArcs: () => void;
  onToggleHands: () => void;
  onSetHalfSplay: (angle: HalfSplayAngle) => void;
  onToggleColorblind: () => void;
  onSetDuration: (d: number) => void;
  onSetWordTarget: (n: number) => void;
  onSetQuoteLength: (len: QuoteLength) => void;
  onToggleExtra: (key: 'punctuation' | 'numbers') => void;
  onToggleCode: () => void;
  onSetDifficulty: (d: Difficulty) => void;
  onSetLiveStats: (v: boolean) => void;
  onSetSound: (pack: SoundPack) => void;
  onCycleSound: () => void;
  onSetCaret: (style: CaretStyle) => void;
  onSetFontSize: (size: FontSize) => void;
  onSetAccent: (accent: AccentId) => void;
  onSetPacerMode: (mode: PacerMode) => void;
  onSetPacerWpm: (wpm: number) => void;
  onToggleTheme: () => void;
  onOpenStats: () => void;
  onOpenPalette: () => void;
  onOpenCustomText: () => void;
  onOpenAddBoard: () => void;
  onNewWeakSet: () => void;
  onClearCache: () => void;
}

const MODE_OPTIONS: { id: TestMode; label: string }[] = [
  { id: 'learn', label: 'Learn' },
  { id: 'time', label: 'Time' },
  { id: 'words', label: 'Words' },
  { id: 'quote', label: 'Quote' },
  { id: 'custom', label: 'Custom' },
  { id: 'zen', label: 'Zen' },
];

const QUOTE_LENGTHS: QuoteLength[] = ['all', 'short', 'medium', 'long'];
const COLOR_HINTS: { id: ColorHintMode; label: string }[] = [
  { id: 'all', label: 'all' },
  { id: 'word', label: 'word' },
  { id: 'next', label: 'next' },
  { id: 'off', label: 'off' },
];
const DIFFICULTIES: { id: Difficulty; label: string; tip: string }[] = [
  { id: 'normal', label: 'normal', tip: 'Standard typing rules' },
  { id: 'expert', label: 'expert', tip: 'Fail on a wrong word' },
  { id: 'master', label: 'master', tip: 'Fail on a wrong key' },
];
const CARET_STYLES: CaretStyle[] = ['underline', 'line', 'block'];
const FONT_SIZES: { id: FontSize; label: string }[] = [
  { id: 'sm', label: 'S' },
  { id: 'md', label: 'M' },
  { id: 'lg', label: 'L' },
];

export function Toolbar(props: ToolbarProps) {
  const {
    config,
    boardShortLabel,
    customBoards,
    theme,
    practice,
    showMore,
    pbForCurrent,
    lessonStars,
    warmupStage,
    warmupDoneToday,
  } = props;
  const wrapRef = useRef<HTMLDivElement>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => {
    if (!showMore) {
      setConfirmClear(false);
      return;
    }
    const onClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        props.onCloseMore();
      }
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [showMore, props.onCloseMore]);

  const tabCls = (active: boolean) =>
    `relative h-8 px-2 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
      active
        ? 'text-[var(--tt-text)]'
        : 'text-[var(--tt-sub)] hover:text-[var(--tt-text)]'
    }`;

  const chipCls = (active: boolean) =>
    `h-6 px-2 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
      active
        ? 'text-[var(--tt-main)] bg-[var(--tt-on-2)]'
        : 'text-[var(--tt-sub)] hover:text-[var(--tt-text)] hover:bg-[var(--tt-on)]'
    }`;

  const panelSegCls = (active: boolean) =>
    `flex-1 h-8 px-2 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
      active
        ? 'bg-[var(--tt-sel)] text-[var(--tt-text)]'
        : 'bg-[var(--tt-on)] text-[var(--tt-sub)] hover:text-[var(--tt-text)] hover:bg-[var(--tt-on-2)]'
    }`;

  const iconBtnCls =
    'w-8 h-8 rounded-lg flex items-center justify-center text-[var(--tt-sub)] hover:text-[var(--tt-text)] hover:bg-[var(--tt-on)] transition-colors cursor-pointer shrink-0';

  const supportsExtras = config.mode === 'time' || config.mode === 'words';
  const activeLesson = SPLIT_LESSONS.find((l) => l.id === config.lessonId) || SPLIT_LESSONS[0];

  return (
    <div
      ref={wrapRef}
      className="hide-while-typing relative flex flex-col gap-2.5 px-0.5"
    >
      {/* Unified Serene Header: Wordmark + Context + Utility Icons */}
      <header className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5 min-w-0">
          <svg
            width="18"
            height="18"
            viewBox="0 0 18 18"
            fill="none"
            aria-hidden="true"
            className="shrink-0 text-[var(--tt-main)]"
          >
            <rect
              x="2.2"
              y="4.2"
              width="5.2"
              height="9.6"
              rx="1.8"
              transform="rotate(-11 4.8 9)"
              stroke="currentColor"
              strokeWidth="1.65"
            />
            <rect
              x="10.6"
              y="4.2"
              width="5.2"
              height="9.6"
              rx="1.8"
              transform="rotate(11 13.2 9)"
              fill="currentColor"
              fillOpacity="0.22"
              stroke="currentColor"
              strokeWidth="1.65"
            />
          </svg>
          <h1 className="text-[17px] font-semibold tracking-[-0.025em] text-[var(--tt-text)] whitespace-nowrap">
            cadence
          </h1>
          <span className="hidden sm:inline text-xs text-[var(--tt-sub)] font-typing whitespace-nowrap truncate">
            {boardShortLabel.toLowerCase()}
            {!practice && config.wordList === 'code' ? ' · code' : ''}
            {pbForCurrent > 0 ? ` · best ${pbForCurrent}` : ''}
          </span>
        </div>

        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={props.onStartWarmup}
            title="Start 3-step daily warm-up: weak keys, smooth quote flow, and 30s benchmark"
            aria-pressed={warmupStage > 0}
            className={`h-8 px-2.5 mr-1 rounded-lg text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              warmupStage > 0
                ? 'bg-[var(--tt-main)]/15 text-[var(--tt-main)]'
                : 'text-[var(--tt-dim)] hover:text-[var(--tt-text)] hover:bg-[var(--tt-on)]'
            }`}
          >
            {warmupDoneToday && warmupStage === 0 ? (
              <Check className="w-3.5 h-3.5 text-[var(--tt-ok)]" strokeWidth={2.2} />
            ) : (
              <span
                className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                  warmupStage > 0 ? 'bg-[var(--tt-main)]' : 'bg-[var(--tt-main)]/75'
                }`}
                aria-hidden="true"
              />
            )}
            <span>{warmupStage > 0 ? `Warm-up ${warmupStage}/3` : 'Warm-up'}</span>
          </button>
          <button
            type="button"
            onClick={props.onToggleKeyboard}
            title={config.showKeyboard ? 'Hide keyboard preview' : 'Show keyboard preview'}
            aria-label={config.showKeyboard ? 'Hide keyboard preview' : 'Show keyboard preview'}
            aria-pressed={config.showKeyboard}
            className={`${iconBtnCls} ${config.showKeyboard ? 'text-[var(--tt-main)]' : ''}`}
          >
            <Keyboard className="w-[17px] h-[17px]" strokeWidth={1.75} />
          </button>
          <button
            type="button"
            onClick={props.onCycleSound}
            title={`Sound: ${config.soundPack}`}
            aria-label={`Sound: ${config.soundPack}. Click to cycle.`}
            className={iconBtnCls}
          >
            {config.soundPack === 'off' ? (
              <VolumeX className="w-[17px] h-[17px]" strokeWidth={1.75} />
            ) : (
              <Volume2 className="w-[17px] h-[17px]" strokeWidth={1.75} />
            )}
          </button>
          <button
            type="button"
            onClick={props.onToggleTheme}
            title={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            className={iconBtnCls}
          >
            {theme === 'dark' ? (
              <Sun className="w-[17px] h-[17px]" strokeWidth={1.75} />
            ) : (
              <Moon className="w-[17px] h-[17px]" strokeWidth={1.75} />
            )}
          </button>
          <button
            type="button"
            onClick={props.onOpenPalette}
            title="Commands (Ctrl/Cmd + K)"
            aria-label="Open command palette"
            className={iconBtnCls}
          >
            <Command className="w-[17px] h-[17px]" strokeWidth={1.75} />
          </button>
          <button
            type="button"
            onClick={props.onOpenStats}
            title="Stats & progress"
            aria-label="Open stats"
            className={iconBtnCls}
          >
            <BarChart3 className="w-[17px] h-[17px]" strokeWidth={1.75} />
          </button>
          <button
            type="button"
            onClick={props.onToggleMore}
            title="Preferences"
            aria-label="More settings"
            aria-expanded={showMore}
            className={`${iconBtnCls} ${showMore ? 'bg-[var(--tt-on-2)] text-[var(--tt-text)]' : ''}`}
          >
            <MoreHorizontal className="w-[17px] h-[17px]" strokeWidth={1.75} />
          </button>
        </div>
      </header>

      {/* Whisper-quiet Primary Control Rail */}
      <nav
        aria-label="Practice configuration"
        className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2 border-b border-[var(--tt-border)] pb-1.5"
      >
        {/* Left: Mode Underline Tabs + Sub-mode + Extras */}
        <div className="flex flex-wrap items-center gap-x-1 gap-y-1">
          <div className="flex items-center gap-1">
            {MODE_OPTIONS.map((m) => {
              const isActive = !practice && config.mode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => props.onSetMode(m.id)}
                  className={tabCls(isActive)}
                >
                  {m.label}
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-1.5 -bottom-[7px] h-[2px] rounded-full bg-[var(--tt-main)]"
                    />
                  )}
                </button>
              );
            })}
          </div>

          <span className="hidden sm:block h-3.5 w-px bg-[var(--tt-border)] mx-2" aria-hidden="true" />

          <div className="flex items-center gap-0.5 flex-wrap font-typing">
            {practice ? (
              <button
                type="button"
                onClick={props.onNewWeakSet}
                className="h-6 px-2.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 bg-[var(--tt-on-2)] text-[var(--tt-main)] hover:bg-[var(--tt-sel)] transition-colors cursor-pointer"
              >
                New weak set
              </button>
            ) : config.mode === 'time' ? (
              DURATIONS.map((d) => (
                <button
                  key={d}
                  type="button"
                  aria-pressed={config.duration === d}
                  onClick={() => props.onSetDuration(d)}
                  className={chipCls(config.duration === d)}
                >
                  {d}s
                </button>
              ))
            ) : config.mode === 'words' ? (
              WORD_TARGETS.map((n) => (
                <button
                  key={n}
                  type="button"
                  aria-pressed={config.wordTarget === n}
                  onClick={() => props.onSetWordTarget(n)}
                  className={chipCls(config.wordTarget === n)}
                >
                  {n}
                </button>
              ))
            ) : config.mode === 'quote' ? (
              QUOTE_LENGTHS.map((len) => (
                <button
                  key={len}
                  type="button"
                  aria-pressed={config.quoteLength === len}
                  onClick={() => props.onSetQuoteLength(len)}
                  className={chipCls(config.quoteLength === len)}
                >
                  {len}
                </button>
              ))
            ) : config.mode === 'custom' ? (
              <button
                type="button"
                onClick={props.onOpenCustomText}
                className="h-6 px-2.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 flex items-center gap-1.5 text-[var(--tt-main)] bg-[var(--tt-on)] hover:bg-[var(--tt-on-2)] transition-colors cursor-pointer font-sans"
              >
                <PenLine className="w-3 h-3" />
                Edit passage
              </button>
            ) : config.mode === 'zen' ? (
              <span className="px-1.5 text-xs text-[var(--tt-sub)] whitespace-nowrap font-sans">
                Open flow
              </span>
            ) : null}

            {supportsExtras && !practice && (
              <>
                <span className="h-3 w-px bg-[var(--tt-border)] mx-1.5" aria-hidden="true" />
                <button
                  type="button"
                  title="Include punctuation"
                  aria-label="Toggle punctuation"
                  aria-pressed={config.punctuation}
                  disabled={config.wordList === 'code'}
                  onClick={() => props.onToggleExtra('punctuation')}
                  className={`${chipCls(config.punctuation && config.wordList !== 'code')} ${
                    config.wordList === 'code' ? 'opacity-30 cursor-not-allowed' : ''
                  }`}
                >
                  @
                </button>
                <button
                  type="button"
                  title="Include numbers"
                  aria-label="Toggle numbers"
                  aria-pressed={config.numbers}
                  disabled={config.wordList === 'code'}
                  onClick={() => props.onToggleExtra('numbers')}
                  className={`${chipCls(config.numbers && config.wordList !== 'code')} ${
                    config.wordList === 'code' ? 'opacity-30 cursor-not-allowed' : ''
                  }`}
                >
                  #
                </button>
                <button
                  type="button"
                  title="Switch to code keywords"
                  aria-label="Toggle code dictionary"
                  aria-pressed={config.wordList === 'code'}
                  onClick={props.onToggleCode}
                  className={`${chipCls(config.wordList === 'code')} flex items-center gap-1`}
                >
                  <Code2 className="w-3 h-3" />
                  <span className="hidden md:inline font-sans">code</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Right: Quiet Borderless Hardware & Color Controls */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
          <div className="relative flex items-center">
            <label htmlFor="board-select" className="sr-only">
              Split keyboard model
            </label>
            <select
              id="board-select"
              value={config.boardId}
              onChange={(e) => {
                if (e.target.value === '__add_atlas__') {
                  props.onOpenAddBoard();
                  return;
                }
                props.onSetBoard(e.target.value as BoardId);
              }}
              className="appearance-none h-7 pl-2 pr-6 rounded-md bg-transparent text-xs font-medium text-[var(--tt-dim)] hover:text-[var(--tt-text)] hover:bg-[var(--tt-on)] transition-colors cursor-pointer"
            >
              <optgroup label="Built-in" className="bg-[var(--tt-modal)] text-[var(--tt-sub)]">
                {BOARD_LIST.map((b) => (
                  <option key={b.id} value={b.id} className="bg-[var(--tt-modal)] text-[var(--tt-text)]">
                    {b.label} ({b.keyCount})
                  </option>
                ))}
              </optgroup>
              {customBoards.length > 0 && (
                <optgroup label="Custom" className="bg-[var(--tt-modal)] text-[var(--tt-sub)]">
                  {customBoards.map((b) => (
                    <option key={b.id} value={b.id} className="bg-[var(--tt-modal)] text-[var(--tt-text)]">
                      {b.label} ({b.keyCount})
                    </option>
                  ))}
                </optgroup>
              )}
              <option value="__add_atlas__" className="bg-[var(--tt-modal)] text-[var(--tt-main)]">
                More keyboards…
              </option>
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-1.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[var(--tt-sub)]"
              aria-hidden="true"
            />
          </div>

          <span className="h-3.5 w-px bg-[var(--tt-border)]" aria-hidden="true" />

          <div className="relative flex items-center">
            <label htmlFor="layout-select" className="sr-only">
              Alpha key layout
            </label>
            <select
              id="layout-select"
              value={config.layoutId}
              onChange={(e) => props.onSetLayout(e.target.value as LayoutId)}
              className="appearance-none h-7 pl-2 pr-6 rounded-md bg-transparent text-xs font-medium text-[var(--tt-dim)] hover:text-[var(--tt-text)] hover:bg-[var(--tt-on)] transition-colors cursor-pointer"
            >
              {LAYOUT_OPTIONS.map((l) => (
                <option key={l.id} value={l.id} className="bg-[var(--tt-modal)] text-[var(--tt-text)]">
                  {l.optionLabel}
                </option>
              ))}
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-1.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[var(--tt-sub)]"
              aria-hidden="true"
            />
          </div>

          <span className="hidden md:block h-3.5 w-px bg-[var(--tt-border)]" aria-hidden="true" />

          <div className="flex items-center gap-0.5 font-typing" role="group" aria-label="Word color hints">
            {COLOR_HINTS.map((ch) => (
              <button
                key={ch.id}
                type="button"
                aria-pressed={config.colorHint === ch.id}
                onClick={() => props.onSetColorHint(ch.id)}
                className={chipCls(config.colorHint === ch.id)}
              >
                {ch.label}
              </button>
            ))}
            <button
              type="button"
              title="Mirror the same primary color per finger on both hands (colorblind-friendly)"
              aria-pressed={config.colorblind}
              onClick={props.onToggleColorblind}
              className={`${chipCls(config.colorblind)} ml-0.5`}
            >
              L=R
            </button>
          </div>
        </div>
      </nav>

      {/* Calm Editorial Learn Lesson Strip */}
      {config.mode === 'learn' && !practice && (
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5">
          <div className="flex items-center gap-1 overflow-x-auto tt-words-scroll min-w-0">
            {SPLIT_LESSONS.map((lesson) => {
              const stars = lessonStars[`${config.boardId}:${config.layoutId}:${lesson.id}`] || 0;
              const isActive = config.lessonId === lesson.id;
              return (
                <button
                  key={lesson.id}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => props.onSetLesson(lesson.id)}
                  className={`px-2.5 py-1 rounded-md text-xs whitespace-nowrap shrink-0 flex items-center gap-1.5 transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[var(--tt-on-2)] text-[var(--tt-text)] font-medium'
                      : 'text-[var(--tt-sub)] hover:text-[var(--tt-text)] hover:bg-[var(--tt-on)]'
                  }`}
                >
                  <span>{lesson.title}</span>
                  {stars > 0 && (
                    <span
                      className="text-[10px] tracking-tight text-[#d99b26]"
                      aria-label={`${stars} out of 3 stars`}
                    >
                      {'★'.repeat(stars)}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          <span className="hidden lg:inline text-xs text-[var(--tt-sub)] whitespace-nowrap shrink-0">
            {activeLesson.subtitle}
          </span>
        </div>
      )}

      {/* Calm Preferences Popover */}
      {showMore && (
        <div
          role="dialog"
          aria-label="Preferences"
          className="popover-anim absolute right-0 top-[2.65rem] z-40 w-[min(22rem,calc(100vw-2rem))] rounded-2xl border border-[var(--tt-border-strong)] bg-[var(--tt-modal)] p-5 shadow-[0_20px_60px_var(--tt-shadow)] flex flex-col gap-5 font-sans"
        >
          <div className="flex flex-col gap-2">
            <span className="text-xs font-medium text-[var(--tt-dim)]">Difficulty</span>
            <div className="flex gap-1.5 font-typing">
              {DIFFICULTIES.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  title={d.tip}
                  aria-pressed={config.difficulty === d.id}
                  onClick={() => props.onSetDifficulty(d.id)}
                  className={panelSegCls(config.difficulty === d.id)}
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-2 pt-4 border-t border-[var(--tt-border)]">
            <span className="text-xs font-medium text-[var(--tt-dim)]">Board & hands</span>
            <div className="grid grid-cols-2 gap-1.5 font-typing">
              <button
                type="button"
                title="Same primary color per finger on left & right hands"
                aria-pressed={config.colorblind}
                onClick={props.onToggleColorblind}
                className={panelSegCls(config.colorblind)}
              >
                {config.colorblind ? 'L=R colors: on' : 'L=R colors: off'}
              </button>
              <button
                type="button"
                aria-pressed={config.showKeyboard}
                onClick={props.onToggleKeyboard}
                className={panelSegCls(config.showKeyboard)}
              >
                {config.showKeyboard ? 'board: on' : 'board: off'}
              </button>
              <button
                type="button"
                title="Show live bigram transition arcs (SFB, scissor, roll, alternation)"
                aria-pressed={config.showArcs}
                onClick={props.onToggleArcs}
                className={panelSegCls(config.showArcs)}
              >
                {config.showArcs ? 'flow arcs: on' : 'flow arcs: off'}
              </button>
              <button
                type="button"
                title="Show translucent hands overlay"
                aria-pressed={config.showHands}
                onClick={props.onToggleHands}
                className={panelSegCls(config.showHands)}
              >
                {config.showHands ? 'hands: on' : 'hands: off'}
              </button>
            </div>
            <div className="flex items-center gap-3 pt-1">
              <span className="text-xs text-[var(--tt-sub)] whitespace-nowrap">Half splay</span>
              <div className="flex flex-1 gap-1.5 font-typing">
                {([0, 10, 15] as HalfSplayAngle[]).map((deg) => (
                  <button
                    key={deg}
                    type="button"
                    aria-pressed={config.halfSplay === deg}
                    onClick={() => props.onSetHalfSplay(deg)}
                    className={panelSegCls(config.halfSplay === deg)}
                  >
                    {deg}°
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-2 pt-4 border-t border-[var(--tt-border)]">
            <span className="text-xs font-medium text-[var(--tt-dim)]">Stage & caret</span>
            <div className="flex gap-1.5 font-typing">
              <button
                type="button"
                aria-pressed={config.liveStats}
                onClick={() => props.onSetLiveStats(!config.liveStats)}
                className={panelSegCls(config.liveStats)}
              >
                {config.liveStats ? 'stats: on' : 'stats: off'}
              </button>
              {CARET_STYLES.map((st) => (
                <button
                  key={st}
                  type="button"
                  title={`${st} caret`}
                  aria-label={`${st} caret`}
                  aria-pressed={config.caretStyle === st}
                  onClick={() => props.onSetCaret(st)}
                  className={panelSegCls(config.caretStyle === st)}
                >
                  {st === 'underline' ? '_' : st === 'line' ? '|' : '█'}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-2 pt-4 border-t border-[var(--tt-border)]">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[var(--tt-dim)]">Ghost pacer</span>
              {config.pacerMode !== 'off' && (
                <span className="text-xs text-[var(--tt-main)] font-typing tabular-nums">
                  {config.pacerMode === 'pb'
                    ? pbForCurrent > 0
                      ? `${pbForCurrent} wpm`
                      : 'set a PB first'
                    : `${config.pacerWpm} wpm`}
                </span>
              )}
            </div>
            <div className="flex gap-1.5 font-typing">
              {(['off', 'pb', 'custom'] as PacerMode[]).map((pm) => (
                <button
                  key={pm}
                  type="button"
                  aria-pressed={config.pacerMode === pm}
                  onClick={() => props.onSetPacerMode(pm)}
                  className={panelSegCls(config.pacerMode === pm)}
                >
                  {pm}
                </button>
              ))}
            </div>
            {config.pacerMode === 'custom' && (
              <div className="flex items-center gap-3 pt-1.5">
                <input
                  type="range"
                  min={25}
                  max={180}
                  step={5}
                  value={config.pacerWpm}
                  aria-label="Custom ghost pacer WPM"
                  onChange={(e) => props.onSetPacerWpm(Number(e.target.value))}
                  className="tt-range flex-1"
                />
                <span className="text-xs font-typing tabular-nums w-9 text-right text-[var(--tt-dim)]">
                  {config.pacerWpm}
                </span>
              </div>
            )}
          </div>

          <div className="flex flex-col gap-2 pt-4 border-t border-[var(--tt-border)]">
            <span className="text-xs font-medium text-[var(--tt-dim)]">Sound</span>
            <div className="grid grid-cols-3 gap-1.5 font-typing">
              {SOUND_PACKS.map((sp) => (
                <button
                  key={sp}
                  type="button"
                  aria-pressed={config.soundPack === sp}
                  onClick={() => props.onSetSound(sp)}
                  className={panelSegCls(config.soundPack === sp)}
                >
                  {sp}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between gap-4 pt-4 border-t border-[var(--tt-border)]">
            <div className="flex flex-col gap-2">
              <span className="text-xs font-medium text-[var(--tt-dim)]">Accent</span>
              <div className="flex items-center gap-2">
                {ACCENTS.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    title={a.label}
                    aria-label={`${a.label} accent`}
                    aria-pressed={config.accent === a.id}
                    onClick={() => props.onSetAccent(a.id)}
                    style={{ backgroundColor: a.color }}
                    className={`w-5 h-5 rounded-full transition-transform cursor-pointer ${
                      config.accent === a.id
                        ? 'scale-115 ring-2 ring-offset-2 ring-offset-[var(--tt-modal)] ring-[var(--tt-text)]'
                        : 'opacity-70 hover:opacity-100'
                    }`}
                  />
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-xs font-medium text-[var(--tt-dim)]">Text size</span>
              <div className="flex gap-1 font-typing">
                {FONT_SIZES.map((fs) => (
                  <button
                    key={fs.id}
                    type="button"
                    aria-pressed={config.fontSize === fs.id}
                    onClick={() => props.onSetFontSize(fs.id)}
                    className={`w-8 h-7 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                      config.fontSize === fs.id
                        ? 'bg-[var(--tt-sel)] text-[var(--tt-text)]'
                        : 'bg-[var(--tt-on)] text-[var(--tt-sub)] hover:text-[var(--tt-text)]'
                    }`}
                  >
                    {fs.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-[var(--tt-border)] flex items-center justify-between gap-2">
            <span className="text-xs text-[var(--tt-sub)]">Stored locally on device</span>
            <button
              type="button"
              onClick={() => {
                if (!confirmClear) {
                  setConfirmClear(true);
                  return;
                }
                setConfirmClear(false);
                props.onClearCache();
              }}
              className={`h-7 px-2.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                confirmClear
                  ? 'bg-[var(--tt-error)] text-white hover:opacity-90'
                  : 'bg-[var(--tt-on)] text-[var(--tt-sub)] hover:text-[var(--tt-error)] hover:bg-[var(--tt-on-2)]'
              }`}
            >
              <Trash2 className="w-3.5 h-3.5" />
              {confirmClear ? 'Confirm clear?' : 'Clear cache'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
