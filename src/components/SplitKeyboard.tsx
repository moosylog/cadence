import { useEffect, useMemo, useRef, useState } from 'react';
import type { BoardKey, CompiledBoard, Hand } from '../data/boards';
import type { HalfSplayAngle } from '../types';
import {
  FINGER_LABELS,
  type KeyMappingResult,
  lookupKeyForChar,
} from '../data/layouts';
import { BIGRAM_META, classifyBigramTransition, getKeyCenter } from '../utils/bigrams';
import { type HalfPivots, HandsOverlay } from './HandsOverlay';

export interface FlashEvent {
  id: number;
  keyIdx: number;
  error: boolean;
}

interface SplitKeyboardProps {
  board: CompiledBoard;
  keyMap: KeyMappingResult;
  palette: readonly string[];
  mirroredPrimary: boolean;
  prevChar?: string;
  nextChar: string | undefined;
  lastFlash: FlashEvent | null;
  highlightChars?: Set<string>;
  showArcs?: boolean;
  onToggleArcs?: () => void;
  showHands?: boolean;
  onToggleHands?: () => void;
  halfSplay?: HalfSplayAngle;
  onCycleSplay?: () => void;
  theme?: 'dark' | 'light';
  onSwapSlots?: (fromSlot: string, toSlot: string) => void;
  hasCustomKeys?: boolean;
  onResetKeys?: () => void;
}

interface DragState {
  fromSlot: string;
  fromKeyIdx: number;
  label: string;
  color: string;
  startClientX: number;
  startClientY: number;
  active: boolean;
  svgX: number;
  svgY: number;
  hoverSlot: string | null;
}

const SCALE = 46;
const PAD = 0.42;
const PAD_TOP = 0.72;

function isHomingKey(k: BoardKey): boolean {
  return k.row === 'home' && k.col === 1;
}

export function SplitKeyboard({
  board,
  keyMap,
  palette,
  mirroredPrimary,
  prevChar,
  nextChar,
  lastFlash,
  highlightChars,
  showArcs = true,
  onToggleArcs,
  showHands = false,
  onToggleHands,
  halfSplay = 0,
  onCycleSplay,
  theme = 'dark',
  onSwapSlots,
  hasCustomKeys = false,
  onResetKeys,
}: SplitKeyboardProps) {
  const [hoverFinger, setHoverFinger] = useState<number | null>(null);
  const [hoverKey, setHoverKey] = useState<BoardKey | null>(null);
  const [drag, setDrag] = useState<DragState | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const dragRef = useRef<DragState | null>(null);
  dragRef.current = drag;

  const mirrorPartner = (f: number): number => (f === 8 ? 8 : 7 - f);

  const clientToSvg = (clientX: number, clientY: number): { x: number; y: number } | null => {
    const svg = svgRef.current;
    if (!svg) return null;
    const ctm = svg.getScreenCTM();
    if (!ctm) return null;
    const pt = svg.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    const local = pt.matrixTransform(ctm.inverse());
    return { x: local.x, y: local.y };
  };

  // Compute symmetric half rotation pivots & outward separation so splayed halves never overlap
  const pivots = useMemo<HalfPivots>(() => {
    const calc = (hand: Hand) => {
      const list = board.keys.filter((k) => k.hand === hand);
      if (!list.length) return { x: 0, y: 0 };
      let sx = 0;
      let sy = 0;
      for (const k of list) {
        const c = getKeyCenter(k);
        sx += c.x;
        sy += c.y;
      }
      return { x: (sx / list.length) * SCALE, y: (sy / list.length) * SCALE };
    };
    return { L: calc('L'), R: calc('R') };
  }, [board.keys]);

  const halfSpreadX = useMemo(
    () => (halfSplay ? Math.sin((halfSplay * Math.PI) / 180) * 1.45 * SCALE : 0),
    [halfSplay],
  );

  const rotateByHalf = (pt: { x: number; y: number }, hand: Hand): { x: number; y: number } => {
    if (!halfSplay) return pt;
    const pivot = hand === 'L' ? pivots.L : pivots.R;
    const deg = hand === 'L' ? halfSplay : -halfSplay;
    const rad = (deg * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const dx = pt.x - pivot.x;
    const dy = pt.y - pivot.y;
    const sx = hand === 'L' ? -halfSpreadX : halfSpreadX;
    return {
      x: pivot.x + dx * cos - dy * sin + sx,
      y: pivot.y + dx * sin + dy * cos,
    };
  };

  const getHalfTransform = (hand: Hand): string | undefined => {
    if (!halfSplay) return undefined;
    const pivot = hand === 'L' ? pivots.L : pivots.R;
    const deg = hand === 'L' ? halfSplay : -halfSplay;
    const sx = hand === 'L' ? -halfSpreadX : halfSpreadX;
    return `translate(${sx.toFixed(1)} 0) rotate(${deg} ${pivot.x.toFixed(1)} ${pivot.y.toFixed(1)})`;
  };

  const findNearestSlot = (svgX: number, svgY: number): string | null => {
    let bestSlot: string | null = null;
    let bestDist = 0.72 * SCALE;
    keyMap.slotToKey.forEach((k, slotId) => {
      const raw = getKeyCenter(k);
      const c = rotateByHalf({ x: raw.x * SCALE, y: raw.y * SCALE }, k.hand);
      const d = Math.hypot(c.x - svgX, c.y - svgY);
      if (d < bestDist) {
        bestDist = d;
        bestSlot = slotId;
      }
    });
    return bestSlot;
  };

  const startKeyDrag = (
    e: React.PointerEvent<SVGGElement>,
    k: BoardKey,
    label: string,
    color: string,
  ) => {
    if (!onSwapSlots || e.button !== 0) return;
    const fromSlot = keyMap.keyToSlot.get(k.idx);
    if (!fromSlot) return;
    const pt = clientToSvg(e.clientX, e.clientY);
    if (!pt) return;
    setDrag({
      fromSlot,
      fromKeyIdx: k.idx,
      label,
      color,
      startClientX: e.clientX,
      startClientY: e.clientY,
      active: false,
      svgX: pt.x,
      svgY: pt.y,
      hoverSlot: null,
    });
  };

  useEffect(() => {
    if (!drag) return;

    const onMove = (e: PointerEvent) => {
      const cur = dragRef.current;
      if (!cur) return;
      const dist = Math.hypot(e.clientX - cur.startClientX, e.clientY - cur.startClientY);
      const active = cur.active || dist >= 6;
      if (!active) return;
      const pt = clientToSvg(e.clientX, e.clientY);
      if (!pt) return;
      const nearest = findNearestSlot(pt.x, pt.y);
      const nextDrag: DragState = {
        ...cur,
        active: true,
        svgX: pt.x,
        svgY: pt.y,
        hoverSlot: nearest && nearest !== cur.fromSlot ? nearest : null,
      };
      dragRef.current = nextDrag;
      setDrag(nextDrag);
    };

    const onUp = () => {
      const cur = dragRef.current;
      if (cur && cur.active && cur.hoverSlot && cur.hoverSlot !== cur.fromSlot && onSwapSlots) {
        onSwapSlots(cur.fromSlot, cur.hoverSlot);
      }
      setDrag(null);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [drag !== null, keyMap, onSwapSlots]);

  const targetKey = useMemo(
    () => lookupKeyForChar(keyMap, nextChar),
    [keyMap, nextChar],
  );

  const isDraggingActive = Boolean(drag?.active);
  const transition = useMemo(
    () =>
      showArcs && !hoverKey && !isDraggingActive
        ? classifyBigramTransition(keyMap, prevChar, nextChar)
        : null,
    [showArcs, hoverKey, isDraggingActive, keyMap, prevChar, nextChar],
  );

  const [x0, y0, x1, y1] = board.bounds;
  const maxHomeY = useMemo(() => {
    let maxY = y1 - 1.5;
    for (const k of board.keys) {
      if (k.row === 'home' && k.col >= 1 && k.col <= 4) {
        const cy = getKeyCenter(k).y;
        if (cy > maxY) maxY = cy;
      }
    }
    return maxY;
  }, [board.keys, y1]);
  const splayPadX = halfSplay ? 1.15 : 0;
  const splayPadTop = halfSplay ? 0.52 : 0;
  const splayPadBottom = halfSplay ? 0.72 : 0;
  const vbBottomU = showHands
    ? Math.max(y1 + 1.15, maxHomeY + 6.15) + splayPadBottom
    : y1 + PAD + splayPadBottom;
  const vbX = (x0 - PAD - splayPadX) * SCALE;
  const vbY = (y0 - PAD_TOP - splayPadTop) * SCALE;
  const vbW = (x1 - x0 + (PAD + splayPadX) * 2) * SCALE;
  const vbH = (vbBottomU - (y0 - PAD_TOP - splayPadTop)) * SCALE;
  const vbBottomPx = vbBottomU * SCALE;

  const arcGeom = useMemo(() => {
    if (!transition || transition.kind === 'repeat') return null;
    const p1Base = getKeyCenter(transition.prevKey);
    const p2Base = getKeyCenter(transition.nextKey);
    const p1 = rotateByHalf({ x: p1Base.x * SCALE, y: p1Base.y * SCALE }, transition.prevKey.hand);
    const p2 = rotateByHalf({ x: p2Base.x * SCALE, y: p2Base.y * SCALE }, transition.nextKey.hand);
    const x1p = p1.x;
    const y1p = p1.y;
    const x2p = p2.x;
    const y2p = p2.y;
    const dx = x2p - x1p;
    const dy = y2p - y1p;
    const dist = Math.hypot(dx, dy);
    if (dist < 4) return null;

    const isRoll = transition.kind === 'roll-in' || transition.kind === 'roll-out';
    const lift = Math.min(
      72,
      Math.max(isRoll ? 32 : 26, dist * (transition.kind === 'alt' ? 0.24 : 0.44)),
    );
    const cpX = (x1p + x2p) / 2;
    const cpY = Math.max(vbY + 14, Math.min(y1p, y2p) - lift);

    // Quadratic Bézier midpoint (t = 0.5)
    const midX = 0.25 * x1p + 0.5 * cpX + 0.25 * x2p;
    const midY = Math.max(vbY + 12, 0.25 * y1p + 0.5 * cpY + 0.25 * y2p);

    // Direction tangent at t = 1 for arrowhead
    const tx = x2p - cpX;
    const ty = y2p - cpY;
    const tLen = Math.hypot(tx, ty) || 1;
    const ux = tx / tLen;
    const uy = ty / tLen;
    const endX = x2p - ux * 11;
    const endY = y2p - uy * 11;
    const headLen = 9;
    const headHalf = 4.6;
    const ax1 = endX - ux * headLen - uy * headHalf;
    const ay1 = endY - uy * headLen + ux * headHalf;
    const ax2 = endX - ux * headLen + uy * headHalf;
    const ay2 = endY - uy * headLen - ux * headHalf;

    return {
      path: `M ${x1p.toFixed(1)} ${y1p.toFixed(1)} Q ${cpX.toFixed(1)} ${cpY.toFixed(1)} ${endX.toFixed(1)} ${endY.toFixed(1)}`,
      startX: x1p,
      startY: y1p,
      endX,
      endY,
      arrow: `${endX.toFixed(1)},${endY.toFixed(1)} ${ax1.toFixed(1)},${ay1.toFixed(1)} ${ax2.toFixed(1)},${ay2.toFixed(1)}`,
      midX,
      midY,
    };
  }, [transition, vbY, halfSplay, halfSpreadX, pivots]);

  const activeInfoKey = hoverKey || targetKey;
  const activeFingerIdx = activeInfoKey ? activeInfoKey.finger : -1;
  const activeFingerColor =
    activeFingerIdx >= 0 ? palette[activeFingerIdx] : 'var(--tt-sub)';
  const activeLabel = activeInfoKey
    ? activeInfoKey.idx === keyMap.spaceKeyIdx
      ? 'Space'
      : keyMap.keyLabels.get(activeInfoKey.idx) || (activeInfoKey.col === -9 ? 'Thumb' : '')
    : '';

  return (
    <div className="tt-surface rounded-2xl px-5 py-4 sm:px-7 sm:py-5 flex flex-col gap-2.5">
      {/* Top Bar: Active finger cue & quiet board controls */}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-xs">
        <div className="flex items-center gap-2 min-h-[1.25rem]">
          {activeInfoKey ? (
            <>
              <span
                className="inline-block w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: activeFingerColor }}
                aria-hidden="true"
              />
              <span className="font-medium text-[var(--tt-text)]">
                {FINGER_LABELS[activeFingerIdx]}
              </span>
              {activeLabel && (
                <>
                  <span className="text-[var(--tt-sub)] opacity-50" aria-hidden="true">·</span>
                  <span
                    className="font-typing font-semibold"
                    style={{ color: activeFingerColor }}
                  >
                    {activeLabel}
                  </span>
                </>
              )}
              {nextChar && !hoverKey && nextChar !== nextChar.toLowerCase() && /[A-Z]/.test(nextChar) && (
                <>
                  <span className="text-[var(--tt-sub)] opacity-50" aria-hidden="true">·</span>
                  <span className="text-[var(--tt-sub)] font-typing">Shift</span>
                </>
              )}
            </>
          ) : isDraggingActive && drag ? (
            <span className="text-[var(--tt-text)] font-medium">
              Drop{' '}
              <span className="font-typing font-semibold" style={{ color: drag.color }}>
                {drag.label || 'empty'}
              </span>{' '}
              onto any key to swap
            </span>
          ) : (
            <span className="text-[var(--tt-sub)]">
              {onSwapSlots
                ? 'Hover to inspect finger zones · drag to swap keys'
                : 'Hover any key to inspect finger zones'}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {transition && (
            <span
              className="inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[11px] font-typing font-medium whitespace-nowrap mr-1"
              style={{
                backgroundColor: `color-mix(in srgb, ${transition.color} 13%, transparent)`,
                color: transition.color,
              }}
            >
              <span
                className="w-1.5 h-1.5 rounded-full shrink-0"
                style={{ backgroundColor: transition.color }}
                aria-hidden="true"
              />
              <span>
                {transition.pair[0].toUpperCase()}→{transition.pair[1].toUpperCase()}
              </span>
              <span className="opacity-55" aria-hidden="true">·</span>
              <span>{transition.label}</span>
            </span>
          )}
          {hasCustomKeys && onResetKeys && (
            <button
              type="button"
              onClick={onResetKeys}
              title="Reset swapped keys back to layout defaults"
              className="h-6 px-2 rounded-md bg-[var(--tt-main)]/12 text-[var(--tt-main)] hover:bg-[var(--tt-main)]/20 text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap"
            >
              Reset keys
            </button>
          )}
          {onCycleSplay && (
            <button
              type="button"
              onClick={onCycleSplay}
              title="Rotate both keyboard halves and hands outward symmetrically (0° / 10° / 15°)"
              className={`h-6 px-2 rounded-md text-[11px] font-typing tabular-nums transition-colors cursor-pointer whitespace-nowrap ${
                halfSplay > 0
                  ? 'bg-[var(--tt-on-2)] text-[var(--tt-main)]'
                  : 'text-[var(--tt-sub)] hover:text-[var(--tt-text)] hover:bg-[var(--tt-on)]'
              }`}
            >
              Splay {halfSplay}°
            </button>
          )}
          {onToggleHands && (
            <button
              type="button"
              onClick={onToggleHands}
              aria-pressed={showHands}
              title={showHands ? 'Hide hands overlay' : 'Show hands overlay'}
              className={`h-6 px-2 rounded-md text-[11px] transition-colors cursor-pointer whitespace-nowrap ${
                showHands
                  ? 'bg-[var(--tt-on-2)] text-[var(--tt-text)] font-medium'
                  : 'text-[var(--tt-sub)] hover:text-[var(--tt-text)] hover:bg-[var(--tt-on)]'
              }`}
            >
              Hands
            </button>
          )}
          {onToggleArcs && (
            <button
              type="button"
              onClick={onToggleArcs}
              aria-pressed={showArcs}
              title={showArcs ? 'Hide transition flow arcs' : 'Show transition flow arcs'}
              className={`h-6 px-2 rounded-md text-[11px] transition-colors cursor-pointer whitespace-nowrap ${
                showArcs
                  ? 'bg-[var(--tt-on-2)] text-[var(--tt-text)] font-medium'
                  : 'text-[var(--tt-sub)] hover:text-[var(--tt-text)] hover:bg-[var(--tt-on)]'
              }`}
            >
              Arcs
            </button>
          )}
          <span className="hidden md:inline h-3 w-px bg-[var(--tt-border)] mx-1" aria-hidden="true" />
          <span className="hidden md:inline text-[11px] text-[var(--tt-sub)] font-typing whitespace-nowrap">
            {board.label} · {board.keyCount}
          </span>
        </div>
      </div>

      {/* Physical Split Keyboard SVG */}
      <div className="w-full flex items-center justify-center overflow-x-auto">
        <svg
          ref={svgRef}
          viewBox={`${vbX} ${vbY} ${vbW} ${vbH}`}
          className={`w-full max-w-[920px] h-auto ${
            showHands ? 'max-h-[345px]' : 'max-h-[260px]'
          } select-none ${isDraggingActive ? 'cursor-grabbing' : ''}`}
          role="img"
          aria-label={`${board.label} split keyboard layout with column color coding`}
          onMouseLeave={() => setHoverKey(null)}
        >
          {(['L', 'R'] as Hand[]).map((hand) => {
            const midX = (x0 + x1) / 2;
            const halfAddons = board.addons.filter((ad) =>
              hand === 'L' ? ad.x + ad.w / 2 < midX : ad.x + ad.w / 2 >= midX,
            );
            const halfKeys = board.keys.filter((k) => k.hand === hand);

            return (
              <g key={`half-${hand}`} transform={getHalfTransform(hand)}>
                {/* Hardware Addons (Touchpads, Trackball, Scroll Pads, Wheel) */}
                {halfAddons.map((ad, i) => {
                  const x = ad.x * SCALE;
                  const y = ad.y * SCALE;
                  const w = ad.w * SCALE;
                  const h = ad.h * SCALE;
                  const rx = ad.rx * SCALE;
                  const ry = ad.ry * SCALE;
                  const transform = ad.r ? `rotate(${ad.r} ${rx} ${ry})` : undefined;

                  return (
                    <g key={`ad-${hand}-${i}`} transform={transform}>
                      {ad.shape === 'circle' ? (
                        <>
                          <circle
                            cx={x + w / 2}
                            cy={y + h / 2}
                            r={Math.min(w, h) / 2}
                            fill="var(--tt-on)"
                            stroke="var(--tt-border)"
                            strokeWidth="1.5"
                            strokeDasharray={ad.label.toLowerCase().includes('touchpad') ? '4 3' : undefined}
                          />
                          <circle
                            cx={x + w / 2}
                            cy={y + h / 2}
                            r={Math.min(w, h) / 5}
                            fill="none"
                            stroke="var(--tt-border)"
                            strokeWidth="1"
                          />
                        </>
                      ) : (
                        <rect
                          x={x}
                          y={y}
                          width={w}
                          height={h}
                          rx={Math.min(w, h) * 0.3}
                          fill="var(--tt-on)"
                          stroke="var(--tt-border)"
                          strokeWidth="1.2"
                        />
                      )}
                      <title>{ad.label}</title>
                    </g>
                  );
                })}

                {/* Physical Keys */}
                {halfKeys.map((k) => {
                  const gap = 0.085;
                  const x = (k.x + gap / 2) * SCALE;
                  const y = (k.y + gap / 2) * SCALE;
                  const w = (k.w - gap) * SCALE;
                  const h = (k.h - gap) * SCALE;
                  const rx = k.rx * SCALE;
                  const ry = k.ry * SCALE;
                  const transform = k.r ? `rotate(${k.r} ${rx} ${ry})` : undefined;

                  const color = palette[k.finger] || 'var(--tt-sub)';
                  const label = keyMap.keyLabels.get(k.idx) || '';
                  const slotId = keyMap.keyToSlot.get(k.idx);
                  const isDraggable = Boolean(onSwapSlots && slotId);
                  const isDragSource = isDraggingActive && drag?.fromKeyIdx === k.idx;
                  const isDropTarget = isDraggingActive && Boolean(slotId && drag?.hoverSlot === slotId);
                  const isTarget = !isDraggingActive && targetKey?.idx === k.idx;
                  const isFlash = !isDraggingActive && lastFlash?.keyIdx === k.idx;
                  const isFlashErr = isFlash && lastFlash.error;
                  const isHoverFinger =
                    !isDraggingActive &&
                    hoverFinger !== null &&
                    (k.finger === hoverFinger || (mirroredPrimary && k.finger === mirrorPartner(hoverFinger)));
                  const isDimmedByHover = !isDraggingActive && hoverFinger !== null && !isHoverFinger;

                  const isInLesson =
                    !highlightChars ||
                    (label.length === 1 && highlightChars.has(label.toLowerCase())) ||
                    k.idx === keyMap.spaceKeyIdx;

                  const fillColor = isDragSource
                    ? 'var(--tt-on)'
                    : isDropTarget
                      ? `color-mix(in srgb, var(--tt-main) 28%, var(--tt-panel))`
                      : isFlashErr
                        ? 'var(--tt-error)'
                        : isTarget
                          ? color
                          : isFlash
                            ? color
                            : isHoverFinger
                              ? `color-mix(in srgb, ${color} 38%, var(--tt-panel))`
                              : `color-mix(in srgb, ${color} ${label ? (isInLesson ? '17%' : '6%') : '6%'}, var(--tt-panel))`;

                  const strokeColor = isDropTarget
                    ? 'var(--tt-main)'
                    : isDragSource
                      ? 'var(--tt-border)'
                      : isFlashErr
                        ? 'var(--tt-error)'
                        : isTarget
                          ? color
                          : isHoverFinger
                            ? color
                            : `color-mix(in srgb, ${color} ${label ? (isInLesson ? '52%' : '18%') : '16%'}, var(--tt-border))`;

                  const textColor = isTarget || isFlash || isFlashErr
                    ? '#0b0b0d'
                    : label
                      ? isInLesson
                        ? 'var(--tt-text)'
                        : 'var(--tt-sub)'
                      : 'var(--tt-sub)';

                  return (
                    <g
                      key={k.idx}
                      transform={transform}
                      onMouseEnter={() => {
                        if (!isDraggingActive) setHoverKey(k);
                      }}
                      onPointerDown={(e) => startKeyDrag(e, k, label, color)}
                      style={{
                        opacity: isDragSource
                          ? 0.45
                          : isDimmedByHover
                            ? 0.28
                            : isDraggingActive && !isDraggable
                              ? 0.35
                              : isInLesson || isTarget || isHoverFinger || isDropTarget
                                ? 1
                                : 0.45,
                        transition: 'opacity 140ms ease',
                        cursor: isDraggingActive ? 'grabbing' : isDraggable ? 'grab' : 'pointer',
                        touchAction: isDraggable ? 'none' : undefined,
                      }}
                    >
                      {(isTarget || isDropTarget) && (
                        <rect
                          x={x - 2.5}
                          y={y - 2.5}
                          width={w + 5}
                          height={h + 5}
                          rx={9}
                          fill="none"
                          stroke={isDropTarget ? 'var(--tt-main)' : color}
                          strokeWidth={isDropTarget ? 2.6 : 2}
                          opacity={isDropTarget ? 0.95 : 0.65}
                        />
                      )}

                      <rect
                        x={x}
                        y={y}
                        width={w}
                        height={h}
                        rx={6.5}
                        fill={isFlashErr ? 'var(--tt-panel)' : fillColor}
                        stroke={strokeColor}
                        strokeWidth={
                          isDropTarget ? 2.4 : isFlashErr ? 2.5 : isTarget || isFlash || isHoverFinger ? 2 : 1.15
                        }
                        strokeDasharray={
                          isFlashErr || isDragSource
                            ? '4 2.5'
                            : isDraggingActive && isDraggable && !label && !isDropTarget
                              ? '3 3'
                              : undefined
                        }
                      />

                      {!isTarget && !isFlash && !isFlashErr && !isDragSource && k.col !== -9 && (
                        <rect
                          x={x + 5}
                          y={y + 3.5}
                          width={Math.max(4, w - 10)}
                          height={2.2}
                          rx={1.1}
                          fill={color}
                          opacity={isInLesson ? 0.72 : 0.25}
                        />
                      )}

                      {isFlashErr && (
                        <g stroke="var(--tt-error)" strokeWidth="2.4" strokeLinecap="round" opacity="0.9">
                          <line x1={x + 9} y1={y + 9} x2={x + w - 9} y2={y + h - 9} />
                          <line x1={x + w - 9} y1={y + 9} x2={x + 9} y2={y + h - 9} />
                        </g>
                      )}

                      {label && !isDragSource && (
                        <text
                          x={x + w / 2}
                          y={y + h / 2 + (label.length > 1 ? 3.5 : 5)}
                          textAnchor="middle"
                          fill={isFlashErr ? 'var(--tt-text)' : textColor}
                          fontSize={label.length > 2 ? 9.5 : label.length === 2 ? 11 : 14.5}
                          fontWeight={isTarget || isFlash || isDropTarget ? 700 : 600}
                          opacity={isFlashErr ? 0.55 : 1}
                          className="font-typing"
                        >
                          {label}
                        </text>
                      )}

                      {isHomingKey(k) && (
                        <rect
                          x={x + w * 0.34}
                          y={y + h - 7}
                          width={w * 0.32}
                          height={2.2}
                          rx={1.1}
                          fill={isTarget ? '#0b0b0d' : color}
                          opacity={isTarget ? 0.75 : 0.85}
                        />
                      )}
                      <title>
                        {`${FINGER_LABELS[k.finger]}${label ? ` — ${label}` : ''}${
                          isDraggable ? ' (drag to swap)' : ''
                        }`}
                      </title>
                    </g>
                  );
                })}
              </g>
            );
          })}

          {/* Optional Realistic Hands Overlay (strictly aligned with vertical key columns + half splay) */}
          {showHands && (
            <HandsOverlay
              board={board}
              keyMap={keyMap}
              palette={palette}
              theme={theme}
              scale={SCALE}
              targetKey={targetKey}
              lastFlashKeyIdx={lastFlash ? lastFlash.keyIdx : null}
              lastFlashError={Boolean(lastFlash?.error)}
              halfSplay={halfSplay}
              halfSpreadX={halfSpreadX}
              pivots={pivots}
              dimmed={isDraggingActive}
              softened={Boolean(hoverKey)}
              vbBottom={vbBottomPx}
            />
          )}

          {/* Live Transition Flow Arc Overlay */}
          {showArcs && transition && (
            <g pointerEvents="none" aria-hidden="true">
              {transition.kind === 'repeat' ? (
                (() => {
                  const raw = getKeyCenter(transition.nextKey);
                  const c = rotateByHalf({ x: raw.x * SCALE, y: raw.y * SCALE }, transition.nextKey.hand);
                  return (
                    <circle
                      cx={c.x}
                      cy={c.y}
                      r={23}
                      fill="none"
                      stroke={transition.color}
                      strokeWidth="2.4"
                      strokeDasharray="4 3"
                      opacity="0.9"
                    />
                  );
                })()
              ) : (
                arcGeom && (
                  <>
                    <path
                      d={arcGeom.path}
                      fill="none"
                      stroke="var(--tt-panel)"
                      strokeWidth={transition.kind === 'sfb' ? 6.5 : 5.2}
                      strokeLinecap="round"
                      opacity="0.72"
                    />
                    <path
                      d={arcGeom.path}
                      fill="none"
                      stroke={transition.color}
                      strokeWidth={transition.kind === 'sfb' ? 3.2 : 2.5}
                      strokeDasharray={transition.dashed ? '6 4' : undefined}
                      strokeLinecap="round"
                      opacity="0.95"
                    />
                    <circle
                      cx={arcGeom.startX}
                      cy={arcGeom.startY}
                      r={4.2}
                      fill={transition.color}
                      stroke="var(--tt-panel)"
                      strokeWidth="1.5"
                    />
                    <polygon points={arcGeom.arrow} fill={transition.color} />
                    {transition.kind !== 'none' &&
                      (() => {
                        const badgeText = BIGRAM_META[transition.kind].short;
                        const badgeW = Math.max(32, badgeText.length * 6.3 + 14);
                        return (
                          <g>
                            <rect
                              x={arcGeom.midX - badgeW / 2}
                              y={arcGeom.midY - 9}
                              width={badgeW}
                              height={18}
                              rx={5}
                              fill={transition.color}
                              stroke="var(--tt-panel)"
                              strokeWidth="1.6"
                            />
                            <text
                              x={arcGeom.midX}
                              y={arcGeom.midY + 3.8}
                              textAnchor="middle"
                              fill="#0b0b0d"
                              fontSize="9.5"
                              fontWeight="800"
                              className="font-typing"
                            >
                              {badgeText}
                            </text>
                          </g>
                        );
                      })()}
                  </>
                )
              )}
            </g>
          )}

          {/* Floating Ghost Keycap while Dragging */}
          {isDraggingActive && drag && (
            <g pointerEvents="none" aria-hidden="true">
              <rect
                x={drag.svgX - 22}
                y={drag.svgY - 22}
                width={44}
                height={44}
                rx={8}
                fill={drag.color}
                stroke="var(--tt-text)"
                strokeWidth="2"
                opacity="0.95"
              />
              {drag.label && (
                <text
                  x={drag.svgX}
                  y={drag.svgY + (drag.label.length > 1 ? 3.5 : 5)}
                  textAnchor="middle"
                  fill="#0b0b0d"
                  fontSize={drag.label.length > 2 ? 9.5 : drag.label.length === 2 ? 11 : 15}
                  fontWeight="800"
                  className="font-typing"
                >
                  {drag.label}
                </text>
              )}
            </g>
          )}
        </svg>
      </div>

      {/* Column / Finger Zone Interactive Legend */}
      <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 pt-2.5 border-t border-[var(--tt-border)]">
        {mirroredPrimary
          ? [
              { idx: 0, label: 'Pinky' },
              { idx: 1, label: 'Ring' },
              { idx: 2, label: 'Middle' },
              { idx: 3, label: 'Index' },
              { idx: 8, label: 'Thumb' },
            ].map(({ idx, label }) => {
              const isHovered = hoverFinger === idx;
              const isCurrent =
                hoverFinger === null &&
                (activeFingerIdx === idx || activeFingerIdx === mirrorPartner(idx));
              return (
                <button
                  key={idx}
                  type="button"
                  onMouseEnter={() => setHoverFinger(idx)}
                  onMouseLeave={() => setHoverFinger(null)}
                  onFocus={() => setHoverFinger(idx)}
                  onBlur={() => setHoverFinger(null)}
                  className={`flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] transition-opacity cursor-pointer whitespace-nowrap ${
                    hoverFinger !== null && !isHovered ? 'opacity-30' : 'opacity-100'
                  } ${isCurrent || isHovered ? 'text-[var(--tt-text)] font-medium' : 'text-[var(--tt-sub)]'}`}
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: palette[idx] }}
                    aria-hidden="true"
                  />
                  <span>{label}</span>
                </button>
              );
            })
          : [0, 1, 2, 3, 8, 4, 5, 6, 7].map((fIdx) => {
              const isHovered = hoverFinger === fIdx;
              const isCurrent = activeFingerIdx === fIdx && hoverFinger === null;
              return (
                <button
                  key={fIdx}
                  type="button"
                  onMouseEnter={() => setHoverFinger(fIdx)}
                  onMouseLeave={() => setHoverFinger(null)}
                  onFocus={() => setHoverFinger(fIdx)}
                  onBlur={() => setHoverFinger(null)}
                  className={`flex items-center gap-1.5 px-1.5 py-0.5 rounded-md text-[11px] transition-opacity cursor-pointer whitespace-nowrap ${
                    hoverFinger !== null && !isHovered ? 'opacity-30' : 'opacity-100'
                  } ${isCurrent || isHovered ? 'text-[var(--tt-text)] font-medium' : 'text-[var(--tt-sub)]'}`}
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: palette[fIdx] }}
                    aria-hidden="true"
                  />
                  <span>{FINGER_LABELS[fIdx].replace('Left ', 'L ').replace('Right ', 'R ')}</span>
                </button>
              );
            })}
      </div>
    </div>
  );
}
