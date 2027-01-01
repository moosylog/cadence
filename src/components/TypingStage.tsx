import { useEffect, useLayoutEffect, useRef } from 'react';
import { AlertTriangle, Check, Flame, RotateCcw } from 'lucide-react';
import type { CaretStyle, FontSize, TestMode } from '../types';
import {
  type ColorHintMode,
  getFingerForChar,
  type KeyMappingResult,
} from '../data/layouts';

interface TypingStageProps {
  mode: TestMode;
  words: string[];
  typed: string[];
  active: number;
  focused: boolean;
  started: boolean;
  finished: boolean;
  typing: boolean;
  capsLock: boolean;
  toast: string;
  liveStats: boolean;
  liveWpm: number;
  liveAcc: number;
  liveStat: string;
  combo: number;
  pct: number;
  caretStyle: CaretStyle;
  fontSize: FontSize;
  quoteAuthor?: string;
  practice: boolean;
  warmupStage?: number;
  pacerActive: boolean;
  pacerWpm: number;
  pacerCharIndex: number;
  colorHint: ColorHintMode;
  keyMap: KeyMappingResult;
  palette: readonly string[];
  onFocus: () => void;
  onRestart: () => void;
  onFinishZen: () => void;
  onMobileInput: (inputType: string, data: string | null) => void;
  inputRef: React.RefObject<HTMLInputElement | null>;
}

const FONT_SIZE_STYLES: Record<FontSize, { fs: string; lh: string }> = {
  sm: { fs: 'clamp(1.08rem, 0.85rem + 1vw, 1.48rem)', lh: '1.72' },
  md: { fs: 'clamp(1.26rem, 0.96rem + 1.4vw, 1.88rem)', lh: '1.66' },
  lg: { fs: 'clamp(1.45rem, 1.08rem + 1.75vw, 2.2rem)', lh: '1.58' },
};

export function TypingStage(props: TypingStageProps) {
  const {
    mode,
    words,
    typed,
    active,
    focused,
    started,
    finished,
    capsLock,
    toast,
    liveStats,
    liveWpm,
    liveAcc,
    liveStat,
    combo,
    pct,
    caretStyle,
    fontSize,
    quoteAuthor,
    practice,
    warmupStage = 0,
    pacerActive,
    pacerWpm,
    pacerCharIndex,
    colorHint,
    keyMap,
    palette,
  } = props;

  const wordsBoxRef = useRef<HTMLDivElement>(null);
  const caretRef = useRef<HTMLDivElement>(null);
  const pacerRef = useRef<HTMLDivElement>(null);
  const caretReadyRef = useRef(false);
  const idleTimerRef = useRef<number | null>(null);

  const fsCfg = FONT_SIZE_STYLES[fontSize];

  const curWordStr = words[active] || '';
  const curTypedStr = typed[active] || '';
  const nextExpectedChar = curTypedStr.length < curWordStr.length ? curWordStr[curTypedStr.length] : ' ';
  const activeCaretColor =
    colorHint !== 'off'
      ? palette[Math.max(0, getFingerForChar(keyMap, nextExpectedChar))] || 'var(--tt-main)'
      : 'var(--tt-main)';

  useLayoutEffect(() => {
    const box = wordsBoxRef.current;
    if (!box) return;
    const activeEl = box.querySelector<HTMLElement>('[data-active-word="true"]');
    if (activeEl) {
      box.scrollTop = Math.max(0, activeEl.offsetTop - activeEl.offsetHeight);
    }
  }, [active, words, fontSize]);

  const updateCarets = () => {
    const box = wordsBoxRef.current;
    const caret = caretRef.current;
    const pacer = pacerRef.current;
    if (!box || !caret) return;

    const show = focused && !finished && words.length > 0;
    if (!show) {
      caret.style.opacity = '0';
      caret.classList.remove('caret-idle');
      caretReadyRef.current = false;
      if (pacer) pacer.style.opacity = '0';
      return;
    }

    const boxRect = box.getBoundingClientRect();
    const activeEl = box.querySelector<HTMLElement>('[data-active-word="true"]');
    if (activeEl) {
      const curLetter = activeEl.querySelector<HTMLElement>('[data-cur="true"]');
      const letters = activeEl.querySelectorAll<HTMLElement>('[data-letter="true"]');
      const target = curLetter || letters[letters.length - 1];
      if (target) {
        const r = target.getBoundingClientRect();
        const x = (curLetter ? r.left : r.right) - boxRect.left;
        const y = r.top - boxRect.top + box.scrollTop;

        if (!caretReadyRef.current) {
          caret.style.transition = 'none';
        }

        if (caretStyle === 'underline') {
          caret.style.width = `${Math.max(r.width, 8)}px`;
          caret.style.height = '2.5px';
          caret.style.transform = `translate3d(${x}px, ${y + r.height - 6}px, 0)`;
          caret.style.backgroundColor = activeCaretColor;
          caret.style.opacity = '1';
        } else if (caretStyle === 'line') {
          caret.style.width = '2.5px';
          caret.style.height = `${Math.max(r.height - 10, 18)}px`;
          caret.style.transform = `translate3d(${curLetter ? x - 1 : x}px, ${y + 5}px, 0)`;
          caret.style.backgroundColor = activeCaretColor;
          caret.style.opacity = '1';
        } else {
          caret.style.width = `${Math.max(r.width, 10)}px`;
          caret.style.height = `${Math.max(r.height - 8, 18)}px`;
          caret.style.transform = `translate3d(${x}px, ${y + 4}px, 0)`;
          caret.style.backgroundColor = `color-mix(in srgb, ${activeCaretColor} 24%, transparent)`;
          caret.style.opacity = '1';
        }

        if (!caretReadyRef.current) {
          void caret.offsetWidth;
          caret.style.transition = '';
          caretReadyRef.current = true;
        }
      }
    }

    caret.classList.remove('caret-idle');
    if (idleTimerRef.current) window.clearTimeout(idleTimerRef.current);
    idleTimerRef.current = window.setTimeout(() => {
      caret.classList.add('caret-idle');
    }, 560);

    if (pacer) {
      if (!pacerActive || !started || finished || mode === 'zen') {
        pacer.style.opacity = '0';
      } else {
        let remaining = Math.max(0, Math.floor(pacerCharIndex));
        let pacerEl: HTMLElement | null = null;
        let atEnd = false;

        const wordEls = box.querySelectorAll<HTMLElement>('[data-word-idx]');
        for (let i = 0; i < wordEls.length; i++) {
          const wLen = words[i]?.length ?? 0;
          if (remaining < wLen) {
            const spans = wordEls[i].querySelectorAll<HTMLElement>('[data-orig="true"]');
            pacerEl = spans[remaining] || null;
            break;
          }
          if (remaining === wLen) {
            const spans = wordEls[i].querySelectorAll<HTMLElement>('[data-orig="true"]');
            pacerEl = spans[spans.length - 1] || null;
            atEnd = true;
            break;
          }
          remaining -= wLen + 1;
        }

        if (pacerEl) {
          const pr = pacerEl.getBoundingClientRect();
          const px = (atEnd ? pr.right : pr.left) - boxRect.left;
          const py = pr.top - boxRect.top + box.scrollTop;
          pacer.style.transform = `translate3d(${px}px, ${py + 6}px, 0)`;
          pacer.style.height = `${Math.max(pr.height - 12, 18)}px`;
          pacer.style.opacity = '0.45';
        } else {
          pacer.style.opacity = '0';
        }
      }
    }
  };

  useLayoutEffect(() => {
    updateCarets();
  });

  useEffect(() => {
    const onResize = () => updateCarets();
    window.addEventListener('resize', onResize);
    document.fonts?.ready.then(onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      if (idleTimerRef.current) window.clearTimeout(idleTimerRef.current);
    };
  });

  useEffect(() => {
    const el = props.inputRef.current;
    if (el) el.value = 'x';
  }, [active, typed, props.inputRef]);

  const clampedPct = Math.min(100, Math.max(0, pct));

  return (
    <section
      onClick={props.onFocus}
      className={`tt-surface relative flex flex-col justify-between gap-4 rounded-2xl px-6 py-5 sm:px-9 sm:py-6 min-h-[15.25rem] overflow-hidden cursor-text transition-[border-color] duration-200 ${
        focused && !finished ? 'border-[var(--tt-border-strong)]' : ''
      }`}
    >
      {/* Whisper-thin compositor-only progress hairline along top edge */}
      {mode !== 'zen' && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-[var(--tt-on)]"
        >
          <div
            className="h-full w-full origin-left bg-[var(--tt-main)] transition-transform duration-150 ease-out"
            style={{ transform: `scaleX(${clampedPct / 100})` }}
          />
        </div>
      )}

      <input
        ref={props.inputRef}
        type="text"
        aria-label="Typing input"
        autoComplete="off"
        autoCapitalize="off"
        autoCorrect="off"
        spellCheck={false}
        defaultValue="x"
        onInput={(e) => {
          const native = e.nativeEvent as InputEvent;
          props.onMobileInput(native.inputType || '', native.data ?? null);
          e.currentTarget.value = 'x';
        }}
        className="sr-only"
      />

      {/* Serene Minimal HUD */}
      <div className="dim-while-typing flex items-center justify-between gap-4 font-typing">
        <div className="flex items-baseline gap-5 sm:gap-6 min-w-0">
          {liveStats ? (
            <>
              <div className="flex items-baseline gap-1.5">
                <span className="text-xl sm:text-[22px] font-semibold leading-none text-[var(--tt-main)] tabular-nums min-w-[2ch]">
                  {liveWpm}
                </span>
                <span className="text-[11px] font-sans text-[var(--tt-sub)]">wpm</span>
              </div>
              <div className="flex items-baseline gap-1.5">
                <span className="text-xl sm:text-[22px] font-medium leading-none text-[var(--tt-text)] tabular-nums min-w-[3ch]">
                  {liveAcc}%
                </span>
                <span className="text-[11px] font-sans text-[var(--tt-sub)]">acc</span>
              </div>
              {combo >= 8 && (
                <div
                  className="hidden sm:flex items-center gap-1 text-xs font-medium tabular-nums"
                  style={{ color: combo >= 30 ? '#d99b26' : 'var(--tt-sub)' }}
                  title="Error-free keystroke streak"
                >
                  <Flame className="w-3.5 h-3.5" />
                  {combo}
                </div>
              )}
            </>
          ) : (
            <span className="text-xs font-sans text-[var(--tt-sub)]">Focus mode</span>
          )}
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {mode !== 'zen' ? (
            <span className="text-xs sm:text-sm text-[var(--tt-dim)] tabular-nums">
              {liveStat}
            </span>
          ) : (
            <span className="text-xs font-sans text-[var(--tt-sub)] tabular-nums">
              {started ? liveStat : 'Zen — press Shift+Enter when done'}
            </span>
          )}

          {pacerActive && mode !== 'zen' && (
            <span className="hidden sm:inline text-[11px] text-[var(--tt-sub)] tabular-nums">
              pace {pacerWpm}
            </span>
          )}

          {mode === 'zen' && started && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                props.onFinishZen();
              }}
              className="h-7 px-3 rounded-lg bg-[var(--tt-main)] text-white text-xs font-sans font-medium flex items-center gap-1.5 hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap"
            >
              <Check className="w-3.5 h-3.5" />
              Finish
            </button>
          )}

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              props.onRestart();
            }}
            title="Restart (Tab)"
            aria-label="Restart test"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--tt-sub)] hover:text-[var(--tt-text)] hover:bg-[var(--tt-on)] transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>
      </div>

      {/* Inline Toast / Caps Lock / Warm-up / Drill Hint */}
      {(toast || capsLock || warmupStage > 0 || practice) && (
        <div
          role="status"
          className="flex items-center justify-center gap-2 text-xs font-sans -my-1.5"
        >
          {toast ? (
            <span className="px-3 py-1 rounded-lg bg-[var(--tt-on-2)] border border-[var(--tt-border-strong)] text-[var(--tt-text)] font-medium">
              {toast}
            </span>
          ) : capsLock ? (
            <span className="flex items-center gap-1.5 text-[var(--tt-main)] font-medium">
              <AlertTriangle className="w-3.5 h-3.5" />
              Caps Lock is on
            </span>
          ) : warmupStage > 0 ? (
            <span className="text-[var(--tt-sub)] font-typing">
              Warm-up {warmupStage}/3 ·{' '}
              {warmupStage === 1
                ? 'focus drill'
                : warmupStage === 2
                  ? 'smooth flow'
                  : '30s benchmark'}
            </span>
          ) : practice ? (
            <span className="text-[var(--tt-sub)] font-typing">
              Targeted drill active
            </span>
          ) : null}
        </div>
      )}

      {/* Calm, High-Legibility Typing Canvas */}
      <div className="relative flex-1 flex items-center min-h-[7.75rem]">
        <div
          ref={wordsBoxRef}
          style={{
            fontSize: fsCfg.fs,
            lineHeight: fsCfg.lh,
            height: `calc(3 * ${fsCfg.lh}em + 8px)`,
          }}
          className={`tt-words-scroll relative w-full flex flex-wrap content-start gap-x-[0.58em] gap-y-0 overflow-hidden font-typing select-none transition-[filter,opacity] duration-200 ${
            focused ? 'blur-0 opacity-100' : 'blur-[2.5px] opacity-55'
          }`}
        >
          {/* Silky gliding caret */}
          <div
            ref={caretRef}
            aria-hidden="true"
            className="pointer-events-none absolute left-0 top-0 z-10 rounded-[2px]"
            style={{
              opacity: 0,
              boxShadow:
                caretStyle === 'block'
                  ? 'none'
                  : `0 0 6px color-mix(in srgb, ${activeCaretColor} 38%, transparent)`,
              transition:
                'transform 0.08s cubic-bezier(0.22, 1, 0.36, 1), width 0.08s ease, opacity 0.14s ease, background-color 0.12s ease',
            }}
          />

          {/* Subtle ghost pacer caret */}
          <div
            ref={pacerRef}
            aria-hidden="true"
            className="pointer-events-none absolute left-0 top-0 z-[5] w-[2px] rounded-full bg-[var(--tt-sub)]"
            style={{
              opacity: 0,
              transition: 'transform 0.14s linear, opacity 0.2s ease',
            }}
          />

          {words.map((word, wi) => {
            const t = typed[wi] || '';
            const isActive = wi === active;
            const isDone = wi < active;
            const isWrong = isDone && t !== word;

            return (
              <span
                key={`${wi}-${word}`}
                data-word-idx={wi}
                data-active-word={isActive ? 'true' : undefined}
                className={`inline-flex relative border-b ${
                  isWrong ? 'border-[var(--tt-error)]/75' : 'border-transparent'
                }`}
              >
                {word.split('').map((ch, ci) => {
                  const isTyped = ci < t.length;
                  const isCorrect = isTyped && t[ci] === ch;
                  const isCur = isActive && ci === t.length;
                  const fingerIdx = getFingerForChar(keyMap, ch);
                  const colColor = fingerIdx >= 0 ? palette[fingerIdx] : undefined;

                  const shouldColorUntyped =
                    !isTyped &&
                    colColor &&
                    (colorHint === 'all' ||
                      (colorHint === 'word' && isActive) ||
                      (colorHint === 'next' && isCur));

                  const isFutureInAllMode = colorHint === 'all' && !isActive && !isDone;

                  return (
                    <span
                      key={ci}
                      data-letter="true"
                      data-orig="true"
                      data-cur={isCur ? 'true' : undefined}
                      style={
                        shouldColorUntyped
                          ? {
                              color: colColor,
                              opacity: isCur ? 1 : isFutureInAllMode ? 0.5 : 0.88,
                            }
                          : undefined
                      }
                      className={`relative transition-colors duration-75 ${
                        isTyped
                          ? isCorrect
                            ? 'text-[var(--tt-text)]'
                            : 'rounded-[3px] bg-[var(--tt-error)]/16 text-[var(--tt-error)] underline decoration-[var(--tt-error)]/75 decoration-[1.5px] underline-offset-[5px]'
                          : shouldColorUntyped
                            ? ''
                            : 'text-[var(--tt-sub)]'
                      } ${isCur && !shouldColorUntyped ? 'text-[var(--tt-text)]' : ''}`}
                    >
                      {ch}
                    </span>
                  );
                })}
                {t.length > word.length &&
                  t
                    .slice(word.length)
                    .split('')
                    .map((extraCh, ei) => (
                      <span
                        key={`x-${ei}`}
                        data-letter="true"
                        className="rounded-[3px] bg-[var(--tt-error)]/14 text-[var(--tt-error)] line-through decoration-[var(--tt-error)]/65 opacity-80"
                      >
                        {extraCh}
                      </span>
                    ))}
              </span>
            );
          })}
        </div>

        {!focused && !finished && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <span className="text-sm font-medium text-[var(--tt-dim)] font-sans tracking-[-0.01em]">
              Press any key or tap to begin
            </span>
          </div>
        )}
      </div>

      {/* Quote Author / Zen Tip */}
      {((mode === 'quote' && quoteAuthor) || (started && mode === 'zen')) && (
        <div className="dim-while-typing flex items-center justify-between gap-4 text-xs text-[var(--tt-sub)]">
          <span>{mode === 'quote' && quoteAuthor ? `— ${quoteAuthor}` : ''}</span>
          {started && mode === 'zen' && (
            <span className="font-typing">Shift + Enter to finish</span>
          )}
        </div>
      )}
    </section>
  );
}
