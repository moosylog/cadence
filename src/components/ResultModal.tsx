import { ArrowRight, Flame, GitBranch, RotateCcw, Zap } from 'lucide-react';
import type { TestResult } from '../types';
import type { CompiledBoard } from '../data/boards';
import { FINGER_LABELS, type KeyMappingResult } from '../data/layouts';
import { BIGRAM_META, getSlowestBigrams, summarizeBigramFlow } from '../utils/bigrams';
import { ResultChart } from './ResultChart';
import { KeyboardHeatmap } from './KeyboardHeatmap';

interface ResultModalProps {
  result: TestResult;
  board: CompiledBoard;
  keyMap: KeyMappingResult;
  palette: readonly string[];
  hasNextLesson: boolean;
  onRepeat: () => void;
  onNext: () => void;
  onNextLesson: () => void;
  onAdvanceWarmup: () => void;
  onPracticeWeak: () => void;
  onDrillBigrams: () => void;
}

export function ResultModal({
  result,
  board,
  keyMap,
  palette,
  hasNextLesson,
  onRepeat,
  onNext,
  onNextLesson,
  onAdvanceWarmup,
  onPracticeWeak,
  onDrillBigrams,
}: ResultModalProps) {
  const mistyped = result.wordReviews.filter((w) => !w.correct);
  const slowest = result.wordReviews
    .filter((w) => w.durationMs > 0)
    .slice()
    .sort((a, b) => b.durationMs - a.durationMs)
    .slice(0, 6);
  const flowSummary = summarizeBigramFlow(result.bigramStats || {});
  const awkwardBigrams = getSlowestBigrams(result.bigramStats || {}, 6);

  const hasThumbAlpha = (result.fingerStats[8]?.count || 0) > 0;
  const fingerOrder = hasThumbAlpha ? [0, 1, 2, 3, 8, 4, 5, 6, 7] : [0, 1, 2, 3, 4, 5, 6, 7];
  const leftKeys = [0, 1, 2, 3].reduce((s, f) => s + (result.fingerStats[f]?.count || 0), 0);
  const leftErrs = [0, 1, 2, 3].reduce((s, f) => s + (result.fingerStats[f]?.errors || 0), 0);
  const rightKeys = [4, 5, 6, 7].reduce((s, f) => s + (result.fingerStats[f]?.count || 0), 0);
  const rightErrs = [4, 5, 6, 7].reduce((s, f) => s + (result.fingerStats[f]?.errors || 0), 0);
  const totalHand = Math.max(1, leftKeys + rightKeys);
  const leftShare = Math.round((leftKeys / totalHand) * 100);
  const leftAcc = leftKeys ? Math.round(((leftKeys - leftErrs) / leftKeys) * 100) : 100;
  const rightAcc = rightKeys ? Math.round(((rightKeys - rightErrs) / rightKeys) * 100) : 100;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Test results"
    >
      <div
        className="modal-backdrop-anim absolute inset-0 bg-[var(--tt-scrim)] backdrop-blur-sm"
        onClick={onNext}
      />

      <div className="modal-card-anim tt-scroll relative z-10 w-full max-w-[920px] max-h-[90vh] overflow-y-auto rounded-2xl border border-[var(--tt-border-strong)] bg-[var(--tt-modal)] px-6 py-6 sm:px-8 sm:py-7 shadow-[0_24px_70px_var(--tt-shadow)] flex flex-col gap-6">
        {/* Daily Warm-up Banner */}
        {typeof result.warmupStage === 'number' && result.warmupStage > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[var(--tt-border)]">
            <div className="flex items-baseline gap-2.5">
              <span className="text-sm font-semibold text-[var(--tt-text)]">
                {result.warmupDoneToday
                  ? 'Daily warm-up complete'
                  : `Warm-up ${result.warmupStage} of ${result.warmupTotal || 3}`}
              </span>
              {result.warmupLabel && (
                <span className="text-xs text-[var(--tt-sub)] font-typing">
                  {result.warmupLabel}
                </span>
              )}
            </div>
            {result.warmupDoneToday && typeof result.baselineWpm === 'number' && result.baselineWpm > 0 && (
              <span
                className={`text-xs font-typing tabular-nums ${
                  result.wpm >= result.baselineWpm ? 'text-[var(--tt-ok)]' : 'text-[var(--tt-sub)]'
                }`}
              >
                {result.wpm >= result.baselineWpm
                  ? `+${result.wpm - result.baselineWpm}`
                  : `${result.wpm - result.baselineWpm}`}{' '}
                wpm vs 7d avg ({result.baselineWpm})
              </span>
            )}
          </div>
        )}

        {/* Lesson Banner when completing a learn stage */}
        {result.lessonTitle && typeof result.lessonStars === 'number' && (
          <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[var(--tt-border)]">
            <div className="flex items-baseline gap-2.5">
              <span className="text-base font-semibold tracking-tight text-[var(--tt-text)]">
                {result.lessonTitle}
              </span>
              {result.boardLabel && (
                <span className="text-xs text-[var(--tt-sub)] font-typing">
                  {result.boardLabel}
                </span>
              )}
            </div>
            <div
              className="text-lg tracking-wider text-[#d99b26]"
              aria-label={`${result.lessonStars} out of 3 stars`}
            >
              {'★'.repeat(result.lessonStars)}
              <span className="opacity-25">{'★'.repeat(3 - result.lessonStars)}</span>
            </div>
          </div>
        )}

        {/* Editorial Hero Metric Strip — single dominant WPM, hairline-divided secondaries */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-5 pb-5 border-b border-[var(--tt-border)]">
          <div className="flex items-baseline gap-3">
            <span className="text-5xl sm:text-6xl font-semibold leading-none tracking-[-0.03em] text-[var(--tt-main)] font-typing tabular-nums">
              {result.wpm}
            </span>
            <div className="flex flex-col gap-0.5">
              <span className="text-xs font-medium text-[var(--tt-sub)]">wpm</span>
              {result.pb ? (
                <span className="text-xs font-medium text-[var(--tt-main)]">Personal best</span>
              ) : result.prevBest > 0 ? (
                <span className="text-[11px] text-[var(--tt-sub)] font-typing tabular-nums">
                  best {Math.max(result.prevBest, result.practice ? 0 : result.wpm)}
                </span>
              ) : null}
            </div>
          </div>

          <div className="flex flex-wrap items-end gap-x-7 gap-y-3 sm:divide-x sm:divide-[var(--tt-border)]">
            <div className="flex flex-col gap-0.5">
              <span className="text-[11px] text-[var(--tt-sub)]">Accuracy</span>
              <span className="text-2xl font-medium leading-none text-[var(--tt-text)] font-typing tabular-nums">
                {result.acc}%
              </span>
              <span className="text-[11px] text-[var(--tt-sub)] font-typing tabular-nums">
                {result.correct}/{result.incorrect}/{result.extra}/{result.missed}
              </span>
            </div>

            <div className="sm:pl-7 flex flex-col gap-0.5">
              <span className="text-[11px] text-[var(--tt-sub)]">Streak</span>
              <div className="flex items-center gap-1.5">
                <Flame className="w-4 h-4 text-[#d99b26]" />
                <span className="text-2xl font-medium leading-none text-[var(--tt-text)] font-typing tabular-nums">
                  {result.bestCombo}
                </span>
              </div>
              <span className="text-[11px] text-[var(--tt-sub)] font-typing tabular-nums">
                {result.raw} raw · {result.consistency}% cons
              </span>
            </div>

            <div className="sm:pl-7 flex flex-col gap-0.5">
              <span className="text-[11px] text-[var(--tt-sub)]">Session</span>
              <span className="text-sm font-medium leading-snug text-[var(--tt-text)] font-typing">
                {result.modeLabel}
              </span>
              <span className="text-[11px] text-[var(--tt-sub)] font-typing tabular-nums">
                {result.time}s elapsed
                {result.boardLabel || result.layoutLabel
                  ? ` · ${[result.boardLabel, result.layoutLabel].filter(Boolean).join(' · ')}`
                  : ''}
              </span>
            </div>
          </div>
        </div>

        {result.quoteAuthor && (
          <p className="text-xs text-[var(--tt-sub)] -mt-3">
            Quote by <span className="text-[var(--tt-text)] font-medium">{result.quoteAuthor}</span>
          </p>
        )}

        {/* Speed Chart */}
        <ResultChart history={result.history} fallbackWpm={result.wpm} />

        {/* Finger Column Accuracy & Hand Balance */}
        {(leftKeys > 0 || rightKeys > 0) && (
          <div className="pt-5 border-t border-[var(--tt-border)] flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-medium text-[var(--tt-text)]">Finger accuracy</span>
              <span className="font-typing text-[11px] text-[var(--tt-sub)] tabular-nums">
                L {leftShare}% ({leftAcc}%) · R {100 - leftShare}% ({rightAcc}%)
              </span>
            </div>
            <div
              className={`grid grid-cols-4 gap-3 font-typing ${
                hasThumbAlpha ? 'sm:grid-cols-9' : 'sm:grid-cols-8'
              }`}
            >
              {fingerOrder.map((f) => {
                const st = result.fingerStats[f];
                const acc = st && st.count > 0 ? Math.round(((st.count - st.errors) / st.count) * 100) : null;
                const col = palette[f];
                return (
                  <div key={f} className="flex flex-col gap-1.5">
                    <div className="h-12 w-full rounded-md bg-[var(--tt-on)] flex items-end overflow-hidden">
                      {acc !== null && (
                        <div
                          className="w-full rounded-t-[4px] transition-all"
                          style={{
                            height: `${Math.max(10, acc)}%`,
                            backgroundColor: col,
                            opacity: acc < 85 ? 0.92 : 0.72,
                          }}
                        />
                      )}
                    </div>
                    <div className="flex items-center justify-between gap-1 text-[10px]">
                      <span
                        style={{ color: col }}
                        title={FINGER_LABELS[f]}
                        className="font-medium whitespace-nowrap truncate"
                      >
                        {FINGER_LABELS[f].replace('Left ', 'L ').replace('Right ', 'R ')}
                      </span>
                      <span className="text-[var(--tt-sub)] tabular-nums shrink-0">
                        {acc !== null ? `${acc}%` : '–'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Transition Flow & SFB Coach */}
        {flowSummary.total > 0 && (
          <div className="pt-5 border-t border-[var(--tt-border)] flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-medium text-[var(--tt-text)]">Transition flow</span>
              <span className="font-typing text-[11px] text-[var(--tt-sub)] tabular-nums">
                {flowSummary.total} bigrams
              </span>
            </div>

            <div className="flex h-2 w-full overflow-hidden rounded-full bg-[var(--tt-on)]">
              {flowSummary.groups.map(
                (g) =>
                  g.count > 0 && (
                    <div
                      key={g.key}
                      style={{
                        width: `${Math.max(2, g.pct)}%`,
                        backgroundColor: g.color,
                      }}
                      title={`${g.label}: ${g.pct}% (${g.count}) · ${g.avgMs}ms avg`}
                    />
                  ),
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-2 text-xs font-typing">
              {flowSummary.groups.map((g) => (
                <div key={g.key} className="flex items-center justify-between gap-2 py-1">
                  <span className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: g.color }}
                      aria-hidden="true"
                    />
                    <span className="text-[var(--tt-dim)] truncate">{g.label}</span>
                  </span>
                  <span className="tabular-nums text-[var(--tt-text)] shrink-0">
                    {g.pct}%
                    <span className="text-[var(--tt-sub)] text-[10.5px] ml-1.5">
                      {g.count ? `${g.avgMs}ms` : '–'}
                    </span>
                  </span>
                </div>
              ))}
            </div>

            {awkwardBigrams.length > 0 && (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 pt-2.5 border-t border-[var(--tt-border)] text-xs font-typing">
                <span className="text-[11px] text-[var(--tt-sub)] font-sans">Slowest pairs:</span>
                {awkwardBigrams.map((b) => {
                  const meta = b.kind !== 'none' ? BIGRAM_META[b.kind] : null;
                  const color = meta?.color || 'var(--tt-sub)';
                  return (
                    <span
                      key={b.pair}
                      className="inline-flex items-baseline gap-1.5 px-2 py-0.5 rounded-md bg-[var(--tt-on)]"
                    >
                      <span className="font-semibold text-[var(--tt-text)]">
                        {b.pair.toUpperCase()}
                      </span>
                      <span className="text-[var(--tt-sub)] tabular-nums text-[11px]">
                        {b.avgMs}ms
                      </span>
                      {meta && (
                        <span className="text-[10px] font-medium" style={{ color }}>
                          {meta.short}
                        </span>
                      )}
                      {b.errors > 0 && (
                        <span className="text-[10px] text-[var(--tt-error)] font-medium">
                          ×{b.errors}
                        </span>
                      )}
                    </span>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Heatmap */}
        <div className="pt-5 border-t border-[var(--tt-border)]">
          <KeyboardHeatmap
            keyStats={result.keyStats}
            board={board}
            keyMap={keyMap}
            title="Session heatmap"
          />
        </div>

        {/* Mistyped & Slowest Words Review */}
        {(mistyped.length > 0 || slowest.length > 0) && (
          <div className="pt-5 border-t border-[var(--tt-border)] grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-[var(--tt-text)]">Mistyped words</span>
                <span className="text-[var(--tt-sub)] tabular-nums">{mistyped.length}</span>
              </div>
              {mistyped.length === 0 ? (
                <p className="text-xs text-[var(--tt-sub)]">Clean run — zero missed words.</p>
              ) : (
                <div className="flex flex-wrap gap-x-4 gap-y-1.5 font-typing text-xs">
                  {mistyped.slice(0, 12).map((w) => (
                    <span key={w.index} className="inline-flex items-baseline gap-1.5">
                      <span className="text-[var(--tt-error)] line-through decoration-[var(--tt-error)]/60">
                        {w.typed || '(skip)'}
                      </span>
                      <span className="text-[var(--tt-sub)]">→</span>
                      <span className="text-[var(--tt-text)]">{w.expected}</span>
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-xs font-medium text-[var(--tt-text)]">Slowest words</span>
              {slowest.length === 0 ? (
                <p className="text-xs text-[var(--tt-sub)]">Not enough timing data yet.</p>
              ) : (
                <div className="flex flex-wrap gap-x-4 gap-y-1.5 font-typing text-xs">
                  {slowest.map((w) => (
                    <span key={w.index} className="inline-flex items-baseline gap-1.5">
                      <span className="text-[var(--tt-text)]">{w.expected}</span>
                      <span className="text-[var(--tt-sub)] tabular-nums">
                        {(w.durationMs / 1000).toFixed(2)}s
                      </span>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Calm Action Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[var(--tt-border)]">
          <span className="text-[11px] text-[var(--tt-sub)]">
            Press{' '}
            <kbd className="px-1.5 py-0.5 rounded border border-[var(--tt-border)] bg-[var(--tt-on)] text-[var(--tt-text)] font-typing">
              Enter
            </kbd>{' '}
            or{' '}
            <kbd className="px-1.5 py-0.5 rounded border border-[var(--tt-border)] bg-[var(--tt-on)] text-[var(--tt-text)] font-typing">
              Tab
            </kbd>{' '}
            to continue
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onDrillBigrams}
              className="h-9 px-3 rounded-lg hover:bg-[var(--tt-on)] text-[var(--tt-dim)] hover:text-[var(--tt-text)] text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <GitBranch className="w-3.5 h-3.5" />
              Drill bigrams
            </button>
            <button
              type="button"
              onClick={onPracticeWeak}
              className="h-9 px-3 rounded-lg hover:bg-[var(--tt-on)] text-[var(--tt-dim)] hover:text-[var(--tt-text)] text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Zap className="w-3.5 h-3.5" />
              Weak keys
            </button>
            <button
              type="button"
              onClick={onRepeat}
              className="h-9 px-3.5 rounded-lg bg-[var(--tt-on)] hover:bg-[var(--tt-on-2)] text-[var(--tt-text)] text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Repeat
            </button>
            {result.warmupStage === 1 || result.warmupStage === 2 ? (
              <button
                type="button"
                onClick={onAdvanceWarmup}
                className="h-9 px-4 rounded-lg bg-[var(--tt-main)] hover:opacity-90 text-white text-xs font-medium flex items-center gap-1.5 transition-opacity cursor-pointer whitespace-nowrap"
              >
                Next step ({result.warmupStage + 1}/3)
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : result.mode === 'learn' && hasNextLesson ? (
              <button
                type="button"
                onClick={onNextLesson}
                className="h-9 px-4 rounded-lg bg-[var(--tt-main)] hover:opacity-90 text-white text-xs font-medium flex items-center gap-1.5 transition-opacity cursor-pointer whitespace-nowrap"
              >
                Next lesson
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onNext}
                className="h-9 px-4 rounded-lg bg-[var(--tt-main)] hover:opacity-90 text-white text-xs font-medium flex items-center gap-1.5 transition-opacity cursor-pointer whitespace-nowrap"
              >
                {result.warmupDoneToday ? 'Done' : 'Next test'}
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
