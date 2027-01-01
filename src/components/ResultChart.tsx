import { useState } from 'react';
import type { HistorySample } from '../types';

interface ResultChartProps {
  history: HistorySample[];
  fallbackWpm: number;
}

function niceStep(val: number): number {
  const exp = Math.pow(10, Math.floor(Math.log10(val || 1)));
  const frac = (val || 1) / exp;
  return (frac < 1.5 ? 1 : frac < 3 ? 2 : frac < 7 ? 5 : 10) * exp;
}

export function ResultChart({ history, fallbackWpm }: ResultChartProps) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  let data = history.slice();
  if (data.length === 0) {
    data = [
      { t: 0, wpm: fallbackWpm, raw: fallbackWpm, inst: fallbackWpm, err: 0, errDelta: 0 },
      { t: 1, wpm: fallbackWpm, raw: fallbackWpm, inst: fallbackWpm, err: 0, errDelta: 0 },
    ];
  } else if (data.length === 1) {
    data = [{ ...data[0], t: 0 }, data[0]];
  }

  const maxYRaw = Math.max(...data.map((d) => Math.max(d.wpm, d.raw)), 20);
  const step = niceStep(maxYRaw / 4);
  const maxY = Math.ceil(maxYRaw / step) * step;
  const maxErr = Math.max(...data.map((d) => d.errDelta || 0), 1);

  const W = 720;
  const H = 230;
  const padL = 42;
  const padR = 18;
  const padT = 18;
  const padB = 30;
  const innerW = W - padL - padR;
  const innerH = H - padT - padB;

  const getX = (i: number) => padL + (i / (data.length - 1)) * innerW;
  const getY = (v: number) => padT + innerH - (v / maxY) * innerH;

  const pathFor = (fn: (d: HistorySample) => number) =>
    data.map((d, i) => `${i === 0 ? 'M' : 'L'}${getX(i).toFixed(1)},${getY(fn(d)).toFixed(1)}`).join(' ');

  const wpmLine = pathFor((d) => d.wpm);
  const rawLine = pathFor((d) => d.raw);
  const areaPath = `${wpmLine} L${getX(data.length - 1).toFixed(1)},${(padT + innerH).toFixed(1)} L${getX(0).toFixed(1)},${(padT + innerH).toFixed(1)} Z`;

  const yTicks: number[] = [];
  for (let v = 0; v <= maxY; v += step) yTicks.push(v);

  const xLabelStep = Math.max(1, Math.ceil(data.length / 8));
  const hovered = hoverIdx !== null ? data[hoverIdx] : null;

  return (
    <div className="relative flex flex-col gap-2">
      <div className="flex items-center justify-between text-xs">
        <div className="flex items-center gap-4 text-[var(--tt-sub)] font-typing">
          <span className="flex items-center gap-1.5">
            <span className="inline-block w-3 h-0.5 bg-[var(--tt-main)]" />
            wpm
          </span>
          <span className="flex items-center gap-1.5">
            <span className="inline-block w-3 h-0.5 bg-[var(--tt-dim)] opacity-70" />
            raw
          </span>
          <span className="flex items-center gap-1.5">
            <span className="text-[var(--tt-error)] font-bold">×</span>
            errors
          </span>
        </div>
        {hovered ? (
          <div className="flex items-center gap-3 font-typing tabular-nums text-[var(--tt-text)]">
            <span className="text-[var(--tt-sub)]">{hovered.t}s</span>
            <span className="text-[var(--tt-main)]">{hovered.wpm} wpm</span>
            <span className="text-[var(--tt-dim)]">{hovered.raw} raw</span>
            {hovered.errDelta > 0 && (
              <span className="text-[var(--tt-error)]">{hovered.errDelta} err</span>
            )}
          </div>
        ) : (
          <span className="text-[var(--tt-sub)]">Hover chart to inspect second by second</span>
        )}
      </div>

      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full h-auto max-h-56 overflow-visible font-typing"
        onMouseLeave={() => setHoverIdx(null)}
      >
        <defs>
          <linearGradient id="tt-wpm-area" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--tt-main)" stopOpacity="0.22" />
            <stop offset="100%" stopColor="var(--tt-main)" stopOpacity="0" />
          </linearGradient>
        </defs>

        {yTicks.map((val) => {
          const y = getY(val);
          return (
            <g key={val}>
              <line
                x1={padL}
                y1={y}
                x2={W - padR}
                y2={y}
                stroke="var(--tt-border)"
                strokeWidth="1"
              />
              <text
                x={padL - 8}
                y={y + 4}
                textAnchor="end"
                fill="var(--tt-sub)"
                fontSize="11"
              >
                {val}
              </text>
            </g>
          );
        })}

        {data.map((d, i) =>
          i % xLabelStep === 0 || i === data.length - 1 ? (
            <text
              key={`xl-${i}`}
              x={getX(i)}
              y={H - 8}
              textAnchor="middle"
              fill="var(--tt-sub)"
              fontSize="10"
            >
              {d.t}s
            </text>
          ) : null,
        )}

        <path d={areaPath} fill="url(#tt-wpm-area)" />
        <path
          d={rawLine}
          fill="none"
          stroke="var(--tt-dim)"
          strokeWidth="1.75"
          strokeDasharray="4 4"
          strokeLinejoin="round"
        />
        <path
          d={wpmLine}
          fill="none"
          stroke="var(--tt-main)"
          strokeWidth="2.5"
          strokeLinejoin="round"
          strokeLinecap="round"
        />

        {data.map((d, i) =>
          d.errDelta > 0 ? (
            <text
              key={`err-${i}`}
              x={getX(i)}
              y={padT + innerH - (d.errDelta / maxErr) * (innerH * 0.78) + 4}
              textAnchor="middle"
              fill="var(--tt-error)"
              fontSize="12"
              fontWeight="700"
            >
              ×
            </text>
          ) : null,
        )}

        {hoverIdx !== null && (
          <line
            x1={getX(hoverIdx)}
            y1={padT}
            x2={getX(hoverIdx)}
            y2={padT + innerH}
            stroke="var(--tt-border)"
            strokeWidth="1.5"
            strokeDasharray="3 3"
          />
        )}

        {data.map((d, i) => (
          <circle
            key={`dot-${i}`}
            cx={getX(i)}
            cy={getY(d.wpm)}
            r={hoverIdx === i ? 5 : 2.75}
            fill="var(--tt-main)"
          />
        ))}

        {/* Invisible hover hit bands */}
        {data.map((_, i) => {
          const bandW = innerW / Math.max(1, data.length - 1);
          return (
            <rect
              key={`hit-${i}`}
              x={getX(i) - bandW / 2}
              y={padT}
              width={bandW}
              height={innerH}
              fill="transparent"
              onMouseEnter={() => setHoverIdx(i)}
            />
          );
        })}
      </svg>
    </div>
  );
}
