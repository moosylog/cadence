import { useMemo, useState } from 'react';
import type { KeyStatsMap } from '../types';
import type { CompiledBoard } from '../data/boards';
import type { KeyMappingResult } from '../data/layouts';

interface KeyboardHeatmapProps {
  keyStats: KeyStatsMap;
  board: CompiledBoard;
  keyMap: KeyMappingResult;
  title?: string;
  compact?: boolean;
}

const SCALE = 50;
const PAD = 0.4;

function getHeatColors(typed: boolean, rate: number): {
  fill: string;
  stroke: string;
  text: string;
  subText: string;
  tierLabel: string;
} {
  if (!typed) {
    return {
      fill: 'transparent',
      stroke: 'var(--tt-border)',
      text: 'var(--tt-sub)',
      subText: 'var(--tt-sub)',
      tierLabel: 'Not typed',
    };
  }
  if (rate === 0) {
    return {
      fill: 'color-mix(in srgb, var(--tt-ok) 20%, var(--tt-card))',
      stroke: 'color-mix(in srgb, var(--tt-ok) 58%, var(--tt-border))',
      text: 'var(--tt-text)',
      subText: 'var(--tt-ok)',
      tierLabel: 'Clean',
    };
  }
  if (rate < 0.15) {
    return {
      fill: 'color-mix(in srgb, #f59e0b 32%, var(--tt-card))',
      stroke: '#f59e0b',
      text: 'var(--tt-text)',
      subText: 'var(--tt-text)',
      tierLabel: 'Low errors',
    };
  }
  if (rate < 0.3) {
    return {
      fill: 'color-mix(in srgb, #f97316 68%, var(--tt-card))',
      stroke: '#f97316',
      text: '#ffffff',
      subText: 'rgba(255,255,255,0.92)',
      tierLabel: 'Moderate errors',
    };
  }
  return {
    fill: 'var(--tt-error)',
    stroke: 'var(--tt-error)',
    text: '#ffffff',
    subText: 'rgba(255,255,255,0.95)',
    tierLabel: 'High errors',
  };
}

export function KeyboardHeatmap({
  keyStats,
  board,
  keyMap,
  title = 'Keyboard heatmap',
  compact = false,
}: KeyboardHeatmapProps) {
  const [hoverInfo, setHoverInfo] = useState<{
    label: string;
    errors: number;
    count: number;
    pct: number;
    tierLabel: string;
  } | null>(null);

  const [x0, y0, x1, y1] = board.bounds;
  const vbX = (x0 - PAD) * SCALE;
  const vbY = (y0 - PAD) * SCALE;
  const vbW = (x1 - x0 + PAD * 2) * SCALE;
  const vbH = (y1 - y0 + PAD * 2) * SCALE;

  const summary = useMemo(() => {
    const entries = Object.entries(keyStats)
      .filter(([, s]) => s.count > 0)
      .map(([key, s]) => ({
        key: key.toUpperCase(),
        count: s.count,
        errors: s.errors,
        rate: s.errors / s.count,
        pct: Math.round((s.errors / s.count) * 100),
      }));
    const withErrors = entries
      .filter((e) => e.errors > 0)
      .sort((a, b) => b.rate - a.rate || b.errors - a.errors);
    return { typedCount: entries.length, withErrors };
  }, [keyStats]);

  return (
    <div
      className={
        compact
          ? 'grid grid-cols-1 md:grid-cols-[210px_1fr] items-center gap-5'
          : 'flex flex-col gap-3'
      }
    >
      {/* Header / Side Summary in Compact Mode */}
      <div className={compact ? 'flex flex-col gap-2.5 h-full justify-between' : 'flex flex-wrap items-center justify-between gap-3'}>
        <div className={compact ? 'flex flex-col gap-1' : 'flex items-baseline gap-2.5 min-h-[1.25rem]'}>
          <span className="text-xs font-semibold text-[var(--tt-text)]">{title}</span>
          {hoverInfo ? (
            <span className="text-xs font-typing tabular-nums text-[var(--tt-dim)]">
              <strong className="text-[var(--tt-text)]">{hoverInfo.label}</strong> ·{' '}
              {hoverInfo.count > 0
                ? `${hoverInfo.pct}% err (${hoverInfo.errors}/${hoverInfo.count})`
                : 'not typed'}
            </span>
          ) : (
            <span className="text-[11px] text-[var(--tt-sub)] font-typing">
              {board.shortLabel} · hover key
            </span>
          )}
        </div>

        <div className={`flex flex-wrap items-center ${compact ? 'gap-x-2.5 gap-y-1' : 'gap-3'} text-[11px] text-[var(--tt-sub)]`}>
          <span className="flex items-center gap-1.5">
            <span
              className="w-2.5 h-2.5 rounded-sm border"
              style={{
                backgroundColor: 'color-mix(in srgb, var(--tt-ok) 22%, var(--tt-card))',
                borderColor: 'color-mix(in srgb, var(--tt-ok) 65%, var(--tt-border))',
              }}
            />
            0%
          </span>
          <span className="flex items-center gap-1.5">
            <span
              className="w-2.5 h-2.5 rounded-sm border"
              style={{
                backgroundColor: 'color-mix(in srgb, #f59e0b 35%, var(--tt-card))',
                borderColor: '#f59e0b',
              }}
            />
            1–14%
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#f97316]" />
            15–29%
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-[var(--tt-error)]" />
            30%+
          </span>
        </div>

        {compact && (
          <div className="flex flex-col gap-1 pt-2 border-t border-[var(--tt-border)] text-[11px] font-typing">
            {summary.typedCount === 0 ? (
              <span className="text-[var(--tt-sub)] font-sans">No key data yet.</span>
            ) : summary.withErrors.length === 0 ? (
              <span className="font-sans font-medium" style={{ color: 'var(--tt-ok)' }}>
                Zero missed keys.
              </span>
            ) : (
              <>
                <span className="text-[var(--tt-sub)] font-sans font-medium">Needs work</span>
                <div className="flex flex-wrap gap-x-2.5 gap-y-1">
                  {summary.withErrors.slice(0, 6).map((item) => (
                    <span key={item.key} className="inline-flex items-baseline gap-1 text-[var(--tt-text)]">
                      <strong
                        style={{
                          color:
                            item.rate >= 0.3
                              ? 'var(--tt-error)'
                              : item.rate >= 0.15
                                ? '#f97316'
                                : '#f59e0b',
                        }}
                      >
                        {item.key}
                      </strong>
                      <span className="text-[var(--tt-sub)] tabular-nums text-[10.5px]">
                        {item.pct}%
                      </span>
                    </span>
                  ))}
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {/* Larger, High-Contrast Split Keyboard SVG */}
      <div className="w-full flex items-center justify-center overflow-x-auto">
        <svg
          viewBox={`${vbX} ${vbY} ${vbW} ${vbH}`}
          className={`w-full ${compact ? 'max-w-[780px] max-h-[195px]' : 'max-w-[820px] max-h-[290px]'} h-auto select-none`}
          role="img"
          aria-label={`${title} for ${board.label}`}
          onMouseLeave={() => setHoverInfo(null)}
        >
          {/* Hardware Addons (subtle backdrop) */}
          {board.addons.map((ad, i) => {
            const x = ad.x * SCALE;
            const y = ad.y * SCALE;
            const w = ad.w * SCALE;
            const h = ad.h * SCALE;
            const rx = ad.rx * SCALE;
            const ry = ad.ry * SCALE;
            const transform = ad.r ? `rotate(${ad.r} ${rx} ${ry})` : undefined;

            return (
              <g key={`ad-${i}`} transform={transform} opacity="0.45">
                {ad.shape === 'circle' ? (
                  <circle
                    cx={x + w / 2}
                    cy={y + h / 2}
                    r={Math.min(w, h) / 2}
                    fill="var(--tt-on)"
                    stroke="var(--tt-border)"
                    strokeWidth="1.2"
                    strokeDasharray={ad.label.toLowerCase().includes('touchpad') ? '4 3' : undefined}
                  />
                ) : (
                  <rect
                    x={x}
                    y={y}
                    width={w}
                    height={h}
                    rx={Math.min(w, h) * 0.3}
                    fill="var(--tt-on)"
                    stroke="var(--tt-border)"
                    strokeWidth="1.1"
                  />
                )}
              </g>
            );
          })}

          {/* Physical Keys */}
          {board.keys.map((k) => {
            const gap = 0.08;
            const x = (k.x + gap / 2) * SCALE;
            const y = (k.y + gap / 2) * SCALE;
            const w = (k.w - gap) * SCALE;
            const h = (k.h - gap) * SCALE;
            const rx = k.rx * SCALE;
            const ry = k.ry * SCALE;
            const transform = k.r ? `rotate(${k.r} ${rx} ${ry})` : undefined;

            const label = keyMap.keyLabels.get(k.idx) || '';
            const lookupCh = label.length === 1 ? label.toLowerCase() : '';
            const stat = lookupCh ? keyStats[lookupCh] : undefined;
            const isTyped = !!stat && stat.count > 0;
            const rate = isTyped ? stat.errors / stat.count : 0;
            const pct = Math.round(rate * 100);
            const hasErr = isTyped && stat.errors > 0;
            const colors = getHeatColors(isTyped, rate);

            return (
              <g
                key={k.idx}
                transform={transform}
                style={{ cursor: label ? 'pointer' : 'default' }}
                opacity={isTyped ? 1 : label ? 0.32 : 0.16}
                onMouseEnter={() => {
                  if (!label) return;
                  setHoverInfo({
                    label,
                    errors: stat?.errors || 0,
                    count: stat?.count || 0,
                    pct,
                    tierLabel: colors.tierLabel,
                  });
                }}
              >
                <rect
                  x={x}
                  y={y}
                  width={w}
                  height={h}
                  rx={6.5}
                  fill={colors.fill}
                  stroke={colors.stroke}
                  strokeWidth={hasErr ? 2 : isTyped ? 1.4 : 1}
                />

                {label && (
                  <text
                    x={x + w / 2}
                    y={y + h / 2 + (hasErr ? -1 : label.length > 1 ? 3.5 : 5)}
                    textAnchor="middle"
                    fill={colors.text}
                    fontSize={label.length > 2 ? 9 : label.length === 2 ? 10.5 : 14.5}
                    fontWeight={isTyped ? 700 : 500}
                    className="font-typing"
                  >
                    {label}
                  </text>
                )}

                {hasErr && (
                  <text
                    x={x + w / 2}
                    y={y + h / 2 + 12.5}
                    textAnchor="middle"
                    fill={colors.subText}
                    fontSize="9.5"
                    fontWeight="600"
                    className="font-typing"
                  >
                    {pct}%
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      {/* Actionable Top Missed Keys Summary (Full Mode) */}
      {!compact && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 pt-2.5 border-t border-[var(--tt-border)] text-xs font-typing">
          {summary.typedCount === 0 ? (
            <span className="text-[var(--tt-sub)] font-sans">No key accuracy data recorded yet.</span>
          ) : summary.withErrors.length === 0 ? (
            <span className="font-sans font-medium" style={{ color: 'var(--tt-ok)' }}>
              Perfect key accuracy — zero missed keys.
            </span>
          ) : (
            <>
              <span className="text-[var(--tt-sub)] font-sans font-medium">Needs work:</span>
              {summary.withErrors.slice(0, 6).map((item) => (
                <span key={item.key} className="inline-flex items-baseline gap-1 text-[var(--tt-text)]">
                  <strong
                    style={{
                      color:
                        item.rate >= 0.3
                          ? 'var(--tt-error)'
                          : item.rate >= 0.15
                            ? '#f97316'
                            : '#f59e0b',
                    }}
                  >
                    {item.key}
                  </strong>
                  <span className="text-[var(--tt-sub)] tabular-nums text-[11px]">
                    {item.pct}% ({item.errors}/{item.count})
                  </span>
                </span>
              ))}
            </>
          )}
        </div>
      )}
    </div>
  );
}
