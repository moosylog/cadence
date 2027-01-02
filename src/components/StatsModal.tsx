import { useMemo, useState } from 'react';
import { Download, Trash2, X, Zap } from 'lucide-react';
import type { HistoryEntry, TestMode } from '../types';
import { COMPILED_BOARDS, type CompiledBoard } from '../data/boards';
import { type KeyMappingResult, type LayoutId, PARSED_LAYOUTS } from '../data/layouts';
import { DURATIONS, WORD_TARGETS } from '../data/wordLists';
import {
  filterHistoryByScope,
  getAggregatedPb,
  loadAggregatedKeyStats,
  type StatsScope,
} from '../utils/storage';
import {
  calcDayStreak,
  downloadFile,
  formatWhen,
  historyToCsv,
} from '../utils/metrics';
import { KeyboardHeatmap } from './KeyboardHeatmap';

interface StatsModalProps {
  history: HistoryEntry[];
  statsRevision: number;
  board: CompiledBoard;
  boardsMap?: Record<string, CompiledBoard>;
  layoutId: LayoutId;
  layoutLabel: string;
  keyMap: KeyMappingResult;
  onClose: () => void;
  onPracticeWeak: () => void;
  onClearScope: (scope: StatsScope) => void;
}

type HistoryFilter = 'all' | TestMode;

function inferMode(entry: HistoryEntry): TestMode {
  if (entry.mode) return entry.mode;
  const lbl = (entry.label || '').toLowerCase();
  if (lbl.includes('learn') || lbl.includes('practice')) return 'learn';
  if (lbl.includes('word')) return 'words';
  if (lbl.includes('quote')) return 'quote';
  if (lbl.includes('custom')) return 'custom';
  if (lbl.includes('zen')) return 'zen';
  return 'time';
}

export function StatsModal({
  history,
  statsRevision,
  board,
  boardsMap,
  layoutId,
  layoutLabel,
  keyMap,
  onClose,
  onPracticeWeak,
  onClearScope,
}: StatsModalProps) {
  const [scope, setScope] = useState<StatsScope>('setup');
  const [filter, setFilter] = useState<HistoryFilter>('all');
  const [confirmClear, setConfirmClear] = useState(false);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const scopedHistory = useMemo(
    () => filterHistoryByScope(history, scope, board.id, layoutId),
    [history, scope, board.id, layoutId],
  );

  const scopedKeyStats = useMemo(
    () => loadAggregatedKeyStats(scope, board.id, layoutId),
    [scope, board.id, layoutId, statsRevision],
  );

  const count = scopedHistory.length;
  const avgWpm = count ? Math.round(scopedHistory.reduce((s, r) => s + r.wpm, 0) / count) : 0;
  const avgAcc = count ? Math.round(scopedHistory.reduce((s, r) => s + r.acc, 0) / count) : 0;
  const bestWpm = count ? Math.max(...scopedHistory.map((r) => r.wpm)) : 0;
  // Daily practice streak stays global across setups
  const streak = calcDayStreak(history);

  const filtered = useMemo(
    () => (filter === 'all' ? scopedHistory : scopedHistory.filter((r) => inferMode(r) === filter)),
    [scopedHistory, filter],
  );

  const chartData = useMemo(() => filtered.slice(0, 16).reverse(), [filtered]);
  const maxBarWpm = Math.max(...chartData.map((d) => d.wpm), 40);
  const chartBest = chartData.length ? Math.max(...chartData.map((d) => d.wpm)) : 0;

  const pbCells = useMemo(
    () => [
      ...DURATIONS.map((d) => ({
        label: `${d}s`,
        value: getAggregatedPb(scope, board.id, layoutId, `tt-pb-time-${d}`),
      })),
      ...WORD_TARGETS.map((n) => ({
        label: `${n}w`,
        value: getAggregatedPb(scope, board.id, layoutId, `tt-pb-words-${n}`),
      })),
    ],
    [scope, board.id, layoutId, statsRevision],
  );

  const scopeSlug =
    scope === 'all'
      ? 'all'
      : scope === 'layout'
        ? layoutId.replace(/[^a-z0-9]+/gi, '-')
        : `${board.id}-${layoutId.replace(/[^a-z0-9]+/gi, '-')}`;

  const handleExportCsv = () => {
    downloadFile(`cadence-history-${scopeSlug}.csv`, historyToCsv(scopedHistory), 'text/csv;charset=utf-8');
  };

  const handleExportJson = () => {
    downloadFile(
      `cadence-backup-${scopeSlug}.json`,
      JSON.stringify(
        {
          exportedAt: new Date().toISOString(),
          scope,
          boardId: scope === 'setup' ? board.id : undefined,
          layoutId: scope === 'all' ? undefined : layoutId,
          history: scopedHistory,
          keyStats: scopedKeyStats,
        },
        null,
        2,
      ),
      'application/json',
    );
  };

  const scopeSubtitle =
    scope === 'setup'
      ? `${board.shortLabel} · ${layoutLabel}`
      : scope === 'layout'
        ? `${layoutLabel} · all boards`
        : 'All boards & layouts';

  const hovered = hoveredIdx !== null ? chartData[hoveredIdx] : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Statistics dashboard"
    >
      <div
        className="modal-backdrop-anim absolute inset-0 bg-[var(--tt-scrim)] backdrop-blur-sm"
        onClick={onClose}
      />

      <div className="modal-card-anim tt-scroll relative z-10 w-full max-w-[1120px] max-h-[92vh] overflow-y-auto rounded-2xl border border-[var(--tt-border-strong)] bg-[var(--tt-modal)] px-5 py-5 sm:px-7 sm:py-6 shadow-[0_24px_70px_var(--tt-shadow)] flex flex-col gap-5">
        {/* 1. Calm Header + Scope Switcher + Inline Summary Metrics */}
        <div className="flex flex-col gap-3 pb-4 border-b border-[var(--tt-border)]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <h2 className="text-base font-semibold tracking-tight text-[var(--tt-text)]">
                Progress
              </h2>
              <span className="text-xs font-typing text-[var(--tt-sub)]">
                {scopeSubtitle}
              </span>
              <div
                className="flex items-center gap-0.5 ml-1 font-typing"
                role="tablist"
                aria-label="Statistics scope"
              >
                {(
                  [
                    { id: 'setup', label: 'This setup' },
                    { id: 'layout', label: 'Layout' },
                    { id: 'all', label: 'All' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={scope === item.id}
                    onClick={() => {
                      setScope(item.id);
                      setConfirmClear(false);
                      setHoveredIdx(null);
                    }}
                    className={`px-2 py-0.5 rounded-md text-[11px] transition-colors cursor-pointer whitespace-nowrap ${
                      scope === item.id
                        ? 'bg-[var(--tt-on-2)] text-[var(--tt-main)] font-medium'
                        : 'text-[var(--tt-sub)] hover:text-[var(--tt-text)]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1">
              <button
                type="button"
                onClick={onPracticeWeak}
                className="h-7 px-2.5 rounded-lg hover:bg-[var(--tt-on)] text-[var(--tt-main)] text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Zap className="w-3.5 h-3.5" />
                Weak keys
              </button>
              {count > 0 && (
                <>
                  <button
                    type="button"
                    onClick={handleExportCsv}
                    className="h-7 px-2.5 rounded-lg hover:bg-[var(--tt-on)] text-[var(--tt-sub)] hover:text-[var(--tt-text)] text-xs font-medium flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    CSV
                  </button>
                  <button
                    type="button"
                    onClick={handleExportJson}
                    className="h-7 px-2.5 rounded-lg hover:bg-[var(--tt-on)] text-[var(--tt-sub)] hover:text-[var(--tt-text)] text-xs font-medium flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    JSON
                  </button>
                </>
              )}
              {count > 0 && !confirmClear && (
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  className="h-7 px-2.5 rounded-lg hover:bg-[var(--tt-error)]/12 text-[var(--tt-sub)] hover:text-[var(--tt-error)] text-xs font-medium flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Clear
                </button>
              )}
              {confirmClear && (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      onClearScope(scope);
                      setConfirmClear(false);
                    }}
                    className="h-7 px-2.5 rounded-lg bg-[var(--tt-error)] text-white text-xs font-medium cursor-pointer whitespace-nowrap"
                  >
                    {scope === 'all' ? 'Clear all' : 'Confirm'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="h-7 px-2 rounded-lg bg-[var(--tt-on)] text-[var(--tt-dim)] text-xs cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label="Close stats"
                className="w-8 h-8 ml-1 rounded-lg flex items-center justify-center text-[var(--tt-sub)] hover:text-[var(--tt-text)] hover:bg-[var(--tt-on)] transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-baseline gap-x-5 gap-y-1 font-typing text-xs tabular-nums">
            <span>
              <strong className="text-[var(--tt-main)] text-base font-semibold">{avgWpm}</strong>{' '}
              <span className="text-[var(--tt-sub)] font-sans">avg wpm</span>
            </span>
            <span>
              <strong className="text-[var(--tt-text)] text-base font-medium">{bestWpm}</strong>{' '}
              <span className="text-[var(--tt-sub)] font-sans">peak</span>
            </span>
            <span>
              <strong className="text-[var(--tt-text)] text-base font-medium">{avgAcc}%</strong>{' '}
              <span className="text-[var(--tt-sub)] font-sans">acc</span>
            </span>
            <span>
              <strong className="text-[var(--tt-text)] text-base font-medium">{count}</strong>{' '}
              <span className="text-[var(--tt-sub)] font-sans">runs</span>
            </span>
            <span>
              <strong className="text-[var(--tt-text)] text-base font-medium">{streak}d</strong>{' '}
              <span className="text-[var(--tt-sub)] font-sans">streak</span>
            </span>
          </div>
        </div>

        {/* 2. Open Hairline-Divided Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-[0.9fr_1.1fr] gap-7 items-stretch">
          {/* Left: Recent Runs */}
          <div className="flex flex-col gap-3 min-h-[240px]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium text-[var(--tt-text)]">Recent runs</span>
              <div className="flex items-center gap-0.5 font-typing">
                {(['all', 'learn', 'time', 'words', 'quote', 'custom'] as HistoryFilter[]).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setFilter(f)}
                    className={`px-2 py-0.5 rounded-md text-[11px] transition-colors cursor-pointer ${
                      filter === f
                        ? 'bg-[var(--tt-on-2)] text-[var(--tt-main)] font-medium'
                        : 'text-[var(--tt-sub)] hover:text-[var(--tt-text)]'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>

            <div className="tt-scroll flex-1 overflow-y-auto max-h-[220px] pr-1">
              {filtered.length === 0 ? (
                <div className="h-full flex items-center justify-center py-10 text-xs text-[var(--tt-sub)]">
                  {count === 0
                    ? scope === 'setup'
                      ? `No runs yet on ${board.shortLabel} · ${layoutLabel}.`
                      : 'Complete a run to see your history here.'
                    : 'No runs in this mode yet.'}
                </div>
              ) : (
                <table className="w-full text-left font-typing text-[11px]">
                  <thead className="sticky top-0 bg-[var(--tt-modal)] text-[var(--tt-sub)] border-b border-[var(--tt-border)]">
                    <tr>
                      <th className="py-1.5 pr-2 font-medium">wpm</th>
                      <th className="py-1.5 pr-2 font-medium">acc</th>
                      <th className="py-1.5 pr-2 font-medium">mode</th>
                      <th className="py-1.5 font-medium text-right">when</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.slice(0, 14).map((r, i) => {
                      const lookup = boardsMap || COMPILED_BOARDS;
                      const runBoard = r.boardId ? lookup[r.boardId]?.shortLabel || r.boardId : '';
                      const runLayout = r.layoutId ? PARSED_LAYOUTS[r.layoutId]?.label || r.layoutId : '';
                      const setupTag =
                        scope === 'all' && (runBoard || runLayout)
                          ? [runBoard, runLayout].filter(Boolean).join(' · ')
                          : scope === 'layout' && runBoard
                            ? runBoard
                            : '';
                      return (
                        <tr
                          key={`${r.date}-${i}`}
                          title={setupTag ? `${r.label} — ${setupTag}` : r.label}
                          className="border-b border-[var(--tt-border)]/60 last:border-0 hover:bg-[var(--tt-on)] transition-colors"
                        >
                          <td className="py-2 pr-2 font-semibold text-[var(--tt-main)] tabular-nums">
                            {r.wpm}
                          </td>
                          <td className="py-2 pr-2 text-[var(--tt-text)] tabular-nums">
                            {r.acc}%
                          </td>
                          <td className="py-2 pr-2 text-[var(--tt-dim)] max-w-[165px]">
                            <div className="truncate">{r.label}</div>
                            {setupTag && (
                              <div className="text-[10px] text-[var(--tt-sub)] truncate">
                                {setupTag}
                              </div>
                            )}
                          </td>
                          <td className="py-2 text-[var(--tt-sub)] text-right tabular-nums whitespace-nowrap">
                            {formatWhen(r.date)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </div>

          {/* Right: WPM & Accuracy Chart + Personal Bests */}
          <div className="flex flex-col gap-5 lg:pl-7 lg:border-l lg:border-[var(--tt-border)]">
            <div className="flex-1 flex flex-col gap-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-3">
                  <span className="font-medium text-[var(--tt-text)]">WPM & accuracy</span>
                  <span className="flex items-center gap-1.5 text-[10.5px] text-[var(--tt-sub)] font-typing">
                    <span className="inline-block w-2 h-2 rounded-full bg-[var(--tt-main)]" />
                    best
                  </span>
                  <span className="flex items-center gap-1.5 text-[10.5px] text-[var(--tt-sub)] font-typing">
                    <span className="inline-block w-2 h-2 rounded-full bg-[var(--tt-ok)]" />
                    acc
                  </span>
                </div>
                <span className="text-[11px] font-typing tabular-nums text-[var(--tt-dim)] min-h-[1rem]">
                  {hovered
                    ? `${hovered.wpm} wpm · ${hovered.acc}% · ${hovered.label}`
                    : chartData.length
                      ? `last ${chartData.length} runs`
                      : ''}
                </span>
              </div>

              {chartData.length === 0 ? (
                <div className="flex-1 min-h-[140px] flex items-center justify-center text-xs text-[var(--tt-sub)]">
                  Your speed trend will appear after your first run.
                </div>
              ) : (
                <div
                  className="relative flex-1 min-h-[140px] flex items-end gap-1.5 pt-4 pb-1 px-1"
                  onMouseLeave={() => setHoveredIdx(null)}
                >
                  <div className="pointer-events-none absolute inset-x-1 top-4 bottom-5 flex flex-col justify-between">
                    <div className="border-t border-dashed border-[var(--tt-border)]" />
                    <div className="border-t border-dashed border-[var(--tt-border)]/60" />
                    <div className="border-t border-[var(--tt-border)]" />
                  </div>

                  {chartData.map((d, i) => {
                    const barH = Math.max(8, Math.round((d.wpm / maxBarWpm) * 100));
                    const isPeak = d.wpm === chartBest && d.wpm > 0;
                    const isHov = hoveredIdx === i;
                    return (
                      <div
                        key={`${d.date}-${i}`}
                        onMouseEnter={() => setHoveredIdx(i)}
                        className="relative z-10 flex-1 h-full flex flex-col items-center justify-end gap-1 cursor-pointer"
                      >
                        <div className="relative w-full flex-1 flex items-end justify-center">
                          <div
                            style={{
                              height: `${barH}%`,
                              backgroundColor: isPeak
                                ? 'var(--tt-main)'
                                : isHov
                                  ? 'var(--tt-text)'
                                  : 'color-mix(in srgb, var(--tt-main) 32%, var(--tt-on-2))',
                            }}
                            className="w-full max-w-[26px] rounded-t-[4px] transition-colors duration-150"
                          />
                          <span
                            style={{
                              bottom: `${Math.min(100, Math.max(4, ((d.acc - 50) / 50) * 100))}%`,
                            }}
                            className="pointer-events-none absolute w-2 h-2 rounded-full border border-[var(--tt-modal)] bg-[var(--tt-ok)]"
                          />
                        </div>
                        <span className="text-[9.5px] font-typing tabular-nums text-[var(--tt-sub)] leading-none">
                          {d.wpm}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Clean Personal Bests Strip */}
            <div className="pt-3.5 border-t border-[var(--tt-border)] flex items-center gap-3 overflow-x-auto">
              <span className="text-[11px] font-medium text-[var(--tt-sub)] shrink-0">Best</span>
              <div className="flex-1 grid grid-cols-8 gap-2 min-w-[360px] font-typing">
                {pbCells.map((pb) => (
                  <div
                    key={pb.label}
                    className={`text-center ${pb.value > 0 ? '' : 'opacity-40'}`}
                  >
                    <div className="text-[10px] text-[var(--tt-sub)] leading-tight">{pb.label}</div>
                    <div className="text-sm font-semibold text-[var(--tt-main)] tabular-nums leading-tight mt-0.5">
                      {pb.value > 0 ? pb.value : '–'}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* 3. Full-Width Lifetime Accuracy Heatmap */}
        <div className="pt-5 border-t border-[var(--tt-border)]">
          <KeyboardHeatmap
            keyStats={scopedKeyStats}
            board={board}
            keyMap={keyMap}
            title={
              scope === 'setup'
                ? `Accuracy map · ${board.shortLabel} · ${layoutLabel}`
                : scope === 'layout'
                  ? `Accuracy map · ${layoutLabel}`
                  : 'Lifetime accuracy map'
            }
            compact
          />
        </div>
      </div>
    </div>
  );
}
