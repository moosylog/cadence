import { useEffect, useMemo, useRef, useState } from 'react';
import type { BoardKey, CompiledBoard, Hand } from '../data/boards';
import type { KeyMappingResult } from '../data/layouts';
import { getKeyCenter } from '../utils/bigrams';

export interface HalfPivots {
  L: { x: number; y: number };
  R: { x: number; y: number };
}

interface HandsOverlayProps {
  board: CompiledBoard;
  keyMap: KeyMappingResult;
  palette: readonly string[];
  theme: 'dark' | 'light';
  scale: number;
  targetKey: BoardKey | null;
  lastFlashKeyIdx: number | null;
  lastFlashError: boolean;
  halfSplay: number;
  halfSpreadX?: number;
  pivots: HalfPivots;
  dimmed?: boolean;
  softened?: boolean;
  vbBottom: number;
}

interface Vec2 {
  x: number;
  y: number;
}

/**
 * Exact anatomical LEFT hand contour extracted directly from the user's SVG (`path9`),
 * normalized to 1 unit = 1 key pitch (`step`), with origin (0, 0) at the middle fingertip pad
 * and rotated -10° so pinky/ring/middle/index align cleanly with split columnar home rows.
 * Forearm cuff extends straight smoothly below the wrist so it fades cleanly at the bottom edge.
 *
 * Right hand mirrors this exact path horizontally (`scale(-1, 1)`) for guaranteed symmetry.
 * Digits NEVER stretch, elongate, or thin — all reach motion glides the whole rigid hand!
 */
const SVG_HAND_PATH =
  'M -2.36 8.35 L -1.917 6.886 C -1.802 6.49 -1.532 5.671 -1.517 5.535 C -1.503 5.401 -1.451 5.221 -1.485 5.076 C -1.638 4.426 -1.743 3.623 -1.889 2.739 C -1.991 2.428 -2.123 2.099 -2.183 1.822 C -2.249 1.522 -2.287 1.185 -2.283 0.83 C -2.275 0.247 -1.863 0.243 -1.844 0.757 C -1.838 0.938 -1.856 1.139 -1.752 1.535 C -1.698 1.74 -1.545 1.989 -1.437 2.356 C -1.446 1.506 -1.546 1.365 -1.518 0.949 C -1.507 0.799 -1.363 0.292 -1.333 0.205 C -1.222 -0.108 -0.789 -0.061 -0.784 0.235 C -0.782 0.336 -0.916 0.872 -0.911 0.975 C -0.898 1.228 -0.903 1.67 -0.875 1.986 C -0.865 2.1 -0.834 2.174 -0.803 2.179 C -0.772 2.183 -0.718 2.096 -0.709 1.948 C -0.701 1.805 -0.651 0.975 -0.565 0.699 C -0.531 0.59 -0.318 0.064 -0.258 -0.055 C -0.19 -0.191 -0.121 -0.268 0.016 -0.259 C 0.144 -0.251 0.261 -0.166 0.27 0.014 C 0.28 0.245 0.128 0.734 0.123 0.776 C 0.089 1.079 0 1.902 -0.038 2.096 C -0.059 2.21 -0.033 2.288 0.005 2.291 C 0.048 2.294 0.098 2.213 0.144 2.083 C 0.215 1.881 0.356 0.986 0.417 0.856 C 0.504 0.674 0.601 0.231 0.711 0.056 C 0.78 -0.054 0.862 -0.157 1.012 -0.116 C 1.161 -0.074 1.192 0.081 1.196 0.204 C 1.201 0.333 1.12 0.873 1.083 1.057 C 1.023 1.353 0.949 1.87 0.927 2.229 C 0.915 2.437 0.887 2.891 0.914 3.043 C 0.949 3.246 1.056 3.594 1.199 3.385 C 1.219 3.303 1.498 2.816 1.566 2.797 C 1.73 2.323 1.946 2.138 2.126 2.022 C 2.265 1.932 2.44 1.92 2.596 2.013 C 2.558 2.217 2.31 2.525 2.268 2.809 C 2.27 3.092 1.863 3.504 1.847 3.916 C 1.823 4.052 1.71 4.209 1.637 4.289 C 1.289 5.133 0.994 5.262 0.629 5.483 C 0.47 5.58 0.297 6.234 0.124 7.038 L -0.18 8.55 Z';

interface DigitSpec {
  /** 0=pinky, 1=ring, 2=middle, 3=index, 4=thumb */
  localIdx: number;
  /** Fixed anatomical pad center in normalized left-hand SVG units */
  pad: Vec2;
  /** Fixed anatomical nail center in normalized left-hand SVG units */
  nail: Vec2;
  /** Nail orientation angle in degrees */
  nailAngle: number;
  /** Nail half-width and half-length in step units */
  nailW: number;
  nailL: number;
  /** Highlight halo radius in step units */
  padR: number;
  /** Joint crease positions in normalized units (2 for fingers, 1 for thumb!) */
  creases: { x: number; y: number; w: number; angle: number }[];
}

const LEFT_DIGIT_SPECS: readonly DigitSpec[] = [
  {
    localIdx: 0, // pinky
    pad: { x: -2.055, y: 0.62 },
    nail: { x: -2.06, y: 0.56 },
    nailAngle: 1.2,
    nailW: 0.125,
    nailL: 0.155,
    padR: 0.23,
    creases: [
      { x: -1.96, y: 1.54, w: 0.26, angle: -9 },
      { x: -2.02, y: 1.04, w: 0.22, angle: -4 },
    ],
  },
  {
    localIdx: 1, // ring
    pad: { x: -1.033, y: 0.24 },
    nail: { x: -1.06, y: 0.17 },
    nailAngle: 6.2,
    nailW: 0.145,
    nailL: 0.175,
    padR: 0.26,
    creases: [
      { x: -1.19, y: 1.32, w: 0.3, angle: 4 },
      { x: -1.11, y: 0.72, w: 0.26, angle: 6 },
    ],
  },
  {
    localIdx: 2, // middle
    pad: { x: 0.0, y: 0.0 },
    nail: { x: 0.006, y: -0.04 },
    nailAngle: -1.3,
    nailW: 0.145,
    nailL: 0.18,
    padR: 0.265,
    creases: [
      { x: -0.22, y: 1.2, w: 0.3, angle: -2 },
      { x: -0.1, y: 0.56, w: 0.26, angle: -2 },
    ],
  },
  {
    localIdx: 3, // index
    pad: { x: 0.945, y: 0.14 },
    nail: { x: 0.953, y: 0.1 },
    nailAngle: -1.8,
    nailW: 0.14,
    nailL: 0.172,
    padR: 0.255,
    creases: [
      { x: 0.74, y: 1.38, w: 0.29, angle: -8 },
      { x: 0.86, y: 0.72, w: 0.25, angle: -5 },
    ],
  },
  {
    localIdx: 4, // thumb (only ONE IP joint crease!)
    pad: { x: 2.356, y: 2.153 },
    nail: { x: 2.31, y: 2.12 },
    nailAngle: 42,
    nailW: 0.125,
    nailL: 0.185,
    padR: 0.275,
    creases: [{ x: 1.88, y: 2.74, w: 0.3, angle: 38 }],
  },
];

const WRIST_CENTER: Vec2 = { x: -0.444, y: 5.509 };
const CUFF_CENTER: Vec2 = { x: -1.27, y: 8.45 };
const KNUCKLE_CENTERS: readonly Vec2[] = [
  { x: -1.78, y: 2.95 },
  { x: -1.16, y: 2.66 },
  { x: -0.35, y: 2.62 },
  { x: 0.44, y: 2.72 },
];

/** Maximum ergonomic rigid whole-hand slide in key units (ZERO digit stretching!) */
const MAX_GLIDE_X = 1.15;
const MAX_GLIDE_Y = 1.05;

interface HandAnchor {
  hand: Hand;
  origin: Vec2; // Middle home-row key center in SVG px
  step: number; // Average key pitch in SVG px
}

interface GlideState {
  tx: number;
  ty: number;
}

function buildHandAnchor(board: CompiledBoard, hand: Hand, scale: number): HandAnchor | null {
  const findHome = (col: number): BoardKey | undefined =>
    board.keys.find((k) => k.hand === hand && k.row === 'home' && k.col === col);

  const kPinky = findHome(4);
  const kRing = findHome(3);
  const kMiddle = findHome(2);
  const kIndex = findHome(1);
  if (!kPinky || !kRing || !kMiddle || !kIndex) return null;

  const pPinky = getKeyCenter(kPinky);
  const pRing = getKeyCenter(kRing);
  const pMiddle = getKeyCenter(kMiddle);
  const pIndex = getKeyCenter(kIndex);

  const avgColGap =
    (Math.abs(pRing.x - pPinky.x) + Math.abs(pMiddle.x - pRing.x) + Math.abs(pIndex.x - pMiddle.x)) /
    3;
  const step = Math.min(54, Math.max(38, avgColGap * scale));

  // Anchor origin slightly below middle home center if the board has zero stagger, otherwise dead center
  return {
    hand,
    origin: { x: pMiddle.x * scale, y: pMiddle.y * scale },
    step,
  };
}

function getLocalDigitIdx(key: BoardKey, hand: Hand): number {
  if (key.hand !== hand) return -1;
  if (key.finger === 8) return 4;
  if (hand === 'L' && key.finger >= 0 && key.finger <= 3) return key.finger;
  if (hand === 'R' && key.finger >= 4 && key.finger <= 7) return 7 - key.finger;
  return -1;
}

function getGlobalFingerIdx(localIdx: number, hand: Hand): number {
  if (localIdx === 4) return 8;
  return hand === 'L' ? localIdx : 7 - localIdx;
}

function computeRigidGlide(
  anchor: HandAnchor,
  key: BoardKey | null,
  scale: number,
  pressOffset: number,
): GlideState {
  if (!key || key.hand !== anchor.hand) return { tx: 0, ty: 0 };
  const localIdx = getLocalDigitIdx(key, anchor.hand);
  if (localIdx < 0) return { tx: 0, ty: 0 };

  const spec = LEFT_DIGIT_SPECS[localIdx];
  const sign = anchor.hand === 'L' ? 1 : -1;
  const restWorldX = anchor.origin.x + sign * spec.pad.x * anchor.step;
  const restWorldY = anchor.origin.y + spec.pad.y * anchor.step;

  const keyWorld = getKeyCenter(key);
  const rawDx = keyWorld.x * scale - restWorldX;
  const rawDy = keyWorld.y * scale + pressOffset - restWorldY;

  // Gentle clamped rigid whole-hand translation — keeps 100% authentic human hand proportions!
  const maxX = MAX_GLIDE_X * anchor.step;
  const maxY = MAX_GLIDE_Y * anchor.step;
  return {
    tx: Math.max(-maxX, Math.min(maxX, rawDx * 0.72)),
    ty: Math.max(-maxY, Math.min(maxY, rawDy * 0.72)),
  };
}

function clampOpacity(base: number, dimmed: boolean, softened: boolean): number {
  if (dimmed) return 0;
  return softened ? base * 0.42 : base;
}

export function HandsOverlay({
  board,
  keyMap: _keyMap,
  palette,
  theme,
  scale,
  targetKey,
  lastFlashKeyIdx,
  lastFlashError,
  halfSplay,
  halfSpreadX = 0,
  pivots,
  dimmed = false,
  softened = false,
  vbBottom,
}: HandsOverlayProps) {
  const isDark = theme === 'dark';

  const anchors = useMemo(() => {
    const L = buildHandAnchor(board, 'L', scale);
    const R = buildHandAnchor(board, 'R', scale);
    if (!L || !R) return null;
    return { L, R };
  }, [board, scale]);

  const targetGlides = useMemo<{ L: GlideState; R: GlideState }>(() => {
    if (!anchors) return { L: { tx: 0, ty: 0 }, R: { tx: 0, ty: 0 } };
    const flashKey =
      lastFlashKeyIdx !== null && !lastFlashError ? board.keys[lastFlashKeyIdx] ?? null : null;
    const activeL = targetKey?.hand === 'L' ? targetKey : flashKey?.hand === 'L' ? flashKey : null;
    const activeR = targetKey?.hand === 'R' ? targetKey : flashKey?.hand === 'R' ? flashKey : null;
    return {
      L: computeRigidGlide(anchors.L, activeL, scale, activeL === flashKey && flashKey ? 2.5 : 0),
      R: computeRigidGlide(anchors.R, activeR, scale, activeR === flashKey && flashKey ? 2.5 : 0),
    };
  }, [anchors, board.keys, lastFlashError, lastFlashKeyIdx, scale, targetKey]);

  const [animGlides, setAnimGlides] = useState(targetGlides);
  const currentRef = useRef(targetGlides);
  const targetRef = useRef(targetGlides);
  const rafRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number>(0);

  useEffect(() => {
    currentRef.current = targetGlides;
    targetRef.current = targetGlides;
    setAnimGlides(targetGlides);
  }, [board.id]);

  useEffect(() => {
    targetRef.current = targetGlides;
    const stepAnim = (now: number) => {
      const prev = lastTimeRef.current || now;
      lastTimeRef.current = now;
      const dt = Math.min(40, Math.max(4, now - prev));
      const alpha = 1 - Math.exp(-dt / 46);

      const move = (cur: GlideState, tgt: GlideState): [GlideState, number] => {
        const dx = tgt.tx - cur.tx;
        const dy = tgt.ty - cur.ty;
        const d = Math.hypot(dx, dy);
        if (d < 0.35) return [tgt, 0];
        return [{ tx: cur.tx + dx * alpha, ty: cur.ty + dy * alpha }, d];
      };

      const [nextL, dL] = move(currentRef.current.L, targetRef.current.L);
      const [nextR, dR] = move(currentRef.current.R, targetRef.current.R);
      currentRef.current = { L: nextL, R: nextR };
      setAnimGlides({ L: nextL, R: nextR });

      if (Math.max(dL, dR) >= 0.35) {
        rafRef.current = window.requestAnimationFrame(stepAnim);
      } else {
        rafRef.current = null;
        lastTimeRef.current = 0;
      }
    };

    if (rafRef.current === null) {
      rafRef.current = window.requestAnimationFrame(stepAnim);
    }
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
        lastTimeRef.current = 0;
      }
    };
  }, [targetGlides]);

  if (!anchors) return null;

  const renderHand = (anchor: HandAnchor, glide: GlideState) => {
    const isLeft = anchor.hand === 'L';
    const sign = isLeft ? 1 : -1;
    const uid = isLeft ? 'l' : 'r';
    const s = anchor.step;

    const pivot = isLeft ? pivots.L : pivots.R;
    const splayDeg = halfSplay ? (isLeft ? halfSplay : -halfSplay) : 0;
    const sx = halfSplay ? (isLeft ? -halfSpreadX : halfSpreadX) : 0;
    const halfTransform = splayDeg
      ? `translate(${sx.toFixed(1)} 0) rotate(${splayDeg} ${pivot.x.toFixed(1)} ${pivot.y.toFixed(1)})`
      : undefined;

    // Rigid hand transform: uniform scale (`s`) + gentle whole-hand glide — ZERO stretching/thinning!
    const handX = anchor.origin.x + glide.tx;
    const handY = anchor.origin.y + glide.ty;
    const handTransform = `translate(${handX.toFixed(1)} ${handY.toFixed(1)}) scale(${(sign * s).toFixed(3)} ${s.toFixed(3)})`;

    const activeLocalIdx = targetKey ? getLocalDigitIdx(targetKey, anchor.hand) : -1;
    const activeGlobalIdx =
      activeLocalIdx >= 0 ? getGlobalFingerIdx(activeLocalIdx, anchor.hand) : -1;
    const activeColor = activeGlobalIdx >= 0 ? palette[activeGlobalIdx] || '#f59e0b' : '#f59e0b';

    // World position of the active digit's fixed pad (for dotted reach line if key lies beyond rigid glide)
    let reachGuide: { x1: number; y1: number; x2: number; y2: number } | null = null;
    if (targetKey && activeLocalIdx >= 0) {
      const spec = LEFT_DIGIT_SPECS[activeLocalIdx];
      const padWorldX = handX + sign * spec.pad.x * s;
      const padWorldY = handY + spec.pad.y * s;
      const kc = getKeyCenter(targetKey);
      const tx = kc.x * scale;
      const ty = kc.y * scale;
      const dist = Math.hypot(tx - padWorldX, ty - padWorldY);
      if (dist > s * 0.42) {
        reachGuide = { x1: padWorldX, y1: padWorldY, x2: tx, y2: ty };
      }
    }

    const contourStroke = isDark ? 'rgba(130,86,68,0.6)' : 'rgba(112,72,56,0.48)';
    const creaseStroke = isDark ? 'rgba(118,74,58,0.34)' : 'rgba(132,86,68,0.28)';
    const nailStroke = isDark ? 'rgba(155,108,96,0.36)' : 'rgba(158,112,98,0.3)';
    const rimLight = isDark ? 'rgba(255,244,234,0.26)' : 'rgba(255,252,248,0.48)';

    return (
      <g key={anchor.hand} transform={halfTransform}>
        <g mask="url(#ho-wrist-fade)">
          {/* Subtle reach guide from fixed-length digit pad to distant target key (e.g. far thumb key!) */}
          {reachGuide && (
            <line
              x1={reachGuide.x1.toFixed(1)}
              y1={reachGuide.y1.toFixed(1)}
              x2={reachGuide.x2.toFixed(1)}
              y2={reachGuide.y2.toFixed(1)}
              stroke={activeColor}
              strokeWidth={2}
              strokeDasharray="3.5 4.5"
              strokeLinecap="round"
              opacity={0.78}
            />
          )}

          {/* Entire rigid anatomical SVG hand scaled uniformly to board key pitch */}
          <g transform={handTransform}>
            {/* Subtle soft elevation shadow */}
            <path
              d={SVG_HAND_PATH}
              transform="translate(0.03 0.08)"
              fill="#0d0806"
              opacity={isDark ? 0.34 : 0.16}
            />

            {/* Main translucent skin silhouette from user's SVG */}
            <path d={SVG_HAND_PATH} fill={`url(#ho-skin-${uid})`} />

            {/* Soft volumetric highlights clipped strictly inside exact hand silhouette */}
            <g clipPath={`url(#ho-clip-${uid})`}>
              {/* Soft palm & thenar volume */}
              <ellipse
                cx={-0.12}
                cy={3.9}
                rx={1.25}
                ry={1.3}
                fill={isDark ? 'rgba(255,238,224,0.22)' : 'rgba(255,250,245,0.34)'}
              />
              <ellipse
                cx={1.22}
                cy={3.85}
                rx={0.78}
                ry={1.0}
                fill={isDark ? 'rgba(255,232,218,0.2)' : 'rgba(255,248,242,0.3)'}
              />
              {/* Soft knuckle domes */}
              {KNUCKLE_CENTERS.map((k, i) => (
                <ellipse
                  key={`kn-${i}`}
                  cx={k.x}
                  cy={k.y}
                  rx={0.28}
                  ry={0.18}
                  fill={isDark ? 'rgba(255,242,232,0.2)' : 'rgba(255,252,248,0.34)'}
                />
              ))}
              {/* Subtle translucent warm peach blush inside each fixed fingertip pad */}
              {LEFT_DIGIT_SPECS.map((d) => (
                <circle
                  key={`bl-${d.localIdx}`}
                  cx={d.pad.x}
                  cy={d.pad.y}
                  r={d.padR * 1.15}
                  fill={isDark ? 'rgba(244,168,150,0.18)' : 'rgba(240,152,136,0.14)'}
                />
              ))}
              {/* Active digit soft color glow */}
              {activeLocalIdx >= 0 && (
                <circle
                  cx={LEFT_DIGIT_SPECS[activeLocalIdx].pad.x}
                  cy={LEFT_DIGIT_SPECS[activeLocalIdx].pad.y}
                  r={LEFT_DIGIT_SPECS[activeLocalIdx].padR * 1.25}
                  fill={activeColor}
                  opacity={0.42}
                />
              )}
              {/* Delicate inner rim light */}
              <path
                d={SVG_HAND_PATH}
                fill="none"
                stroke={rimLight}
                strokeWidth={0.055}
              />
            </g>

            {/* Clean delicate hand outline preserving the SVG's exact silhouette */}
            <path
              d={SVG_HAND_PATH}
              fill="none"
              stroke={contourStroke}
              strokeWidth={0.024}
              strokeLinejoin="round"
            />

            {/* Straight-wrist ergonomic alignment guide along forearm -> wrist -> middle knuckle */}
            <line
              x1={CUFF_CENTER.x}
              y1={CUFF_CENTER.y}
              x2={WRIST_CENTER.x}
              y2={WRIST_CENTER.y}
              stroke="#22c55e"
              strokeWidth={0.036}
              strokeDasharray="0.09 0.12"
              strokeLinecap="round"
              opacity={isDark ? 0.44 : 0.52}
            />
            <line
              x1={WRIST_CENTER.x}
              y1={WRIST_CENTER.y}
              x2={KNUCKLE_CENTERS[2].x}
              y2={KNUCKLE_CENTERS[2].y}
              stroke="#22c55e"
              strokeWidth={0.036}
              strokeDasharray="0.09 0.12"
              strokeLinecap="round"
              opacity={isDark ? 0.44 : 0.52}
            />
            <circle
              cx={WRIST_CENTER.x}
              cy={WRIST_CENTER.y}
              r={0.072}
              fill="#22c55e"
              opacity={isDark ? 0.58 : 0.65}
            />

            {/* Subtle anatomically accurate creases (2 on fingers, ONLY 1 on thumb!) */}
            {LEFT_DIGIT_SPECS.map((d) =>
              d.creases.map((c, ci) => (
                <g
                  key={`cr-${d.localIdx}-${ci}`}
                  transform={`translate(${c.x} ${c.y}) rotate(${c.angle})`}
                  fill="none"
                  stroke={creaseStroke}
                  strokeLinecap="round"
                >
                  <path
                    d={`M ${(-c.w / 2).toFixed(3)} 0 Q 0 -0.025 ${(c.w / 2).toFixed(3)} 0`}
                    strokeWidth={0.018}
                  />
                </g>
              )),
            )}

            {/* Delicate fingernails placed right inside each exact SVG digit cap */}
            {LEFT_DIGIT_SPECS.map((d) => {
              const isThumb = d.localIdx === 4;
              return (
                <g
                  key={`nl-${d.localIdx}`}
                  transform={`translate(${d.nail.x} ${d.nail.y}) rotate(${d.nailAngle})`}
                >
                  <ellipse
                    cx={isThumb ? 0.03 : 0}
                    cy={0}
                    rx={d.nailW}
                    ry={d.nailL}
                    fill={`url(#ho-nail-${uid})`}
                    stroke={nailStroke}
                    strokeWidth={0.014}
                  />
                  <ellipse
                    cx={isThumb ? 0.03 : 0}
                    cy={d.nailL * 0.42}
                    rx={d.nailW * 0.56}
                    ry={d.nailL * 0.22}
                    fill={isDark ? 'rgba(255,250,246,0.42)' : 'rgba(255,253,251,0.54)'}
                  />
                </g>
              );
            })}

            {/* Crisp active finger/thumb target ring */}
            {activeLocalIdx >= 0 && (
              <circle
                cx={LEFT_DIGIT_SPECS[activeLocalIdx].pad.x}
                cy={LEFT_DIGIT_SPECS[activeLocalIdx].pad.y}
                r={LEFT_DIGIT_SPECS[activeLocalIdx].padR * 1.1}
                fill="none"
                stroke={activeColor}
                strokeWidth={0.048}
                opacity={0.95}
              />
            )}
          </g>
        </g>
      </g>
    );
  };

  const targetOpacity = clampOpacity(isDark ? 0.56 : 0.5, dimmed, softened);

  return (
    <g
      pointerEvents="none"
      aria-hidden="true"
      style={{
        opacity: targetOpacity,
        transition: 'opacity 180ms ease',
      }}
    >
      <defs>
        <linearGradient id="ho-skin-l" x1="16%" y1="0%" x2="88%" y2="100%">
          <stop offset="0%" stopColor={isDark ? '#fae2cf' : '#fbe3d1'} />
          <stop offset="50%" stopColor={isDark ? '#eac0a2' : '#ecc3a5'} />
          <stop offset="100%" stopColor={isDark ? '#c99679' : '#ce9d80'} />
        </linearGradient>

        <linearGradient id="ho-skin-r" x1="16%" y1="0%" x2="88%" y2="100%">
          <stop offset="0%" stopColor={isDark ? '#fae2cf' : '#fbe3d1'} />
          <stop offset="50%" stopColor={isDark ? '#eac0a2' : '#ecc3a5'} />
          <stop offset="100%" stopColor={isDark ? '#c99679' : '#ce9d80'} />
        </linearGradient>

        <linearGradient id="ho-nail-l" x1="0%" y1="100%" x2="0%" y2="0%">
          <stop offset="0%" stopColor={isDark ? 'rgba(240,192,186,0.9)' : 'rgba(242,196,190,0.92)'} />
          <stop offset="70%" stopColor={isDark ? 'rgba(250,218,214,0.9)' : 'rgba(252,224,220,0.94)'} />
          <stop offset="100%" stopColor={isDark ? 'rgba(255,248,244,0.95)' : 'rgba(255,252,250,0.97)'} />
        </linearGradient>
        <linearGradient id="ho-nail-r" x1="0%" y1="100%" x2="0%" y2="0%">
          <stop offset="0%" stopColor={isDark ? 'rgba(240,192,186,0.9)' : 'rgba(242,196,190,0.92)'} />
          <stop offset="70%" stopColor={isDark ? 'rgba(250,218,214,0.9)' : 'rgba(252,224,220,0.94)'} />
          <stop offset="100%" stopColor={isDark ? 'rgba(255,248,244,0.95)' : 'rgba(255,252,250,0.97)'} />
        </linearGradient>

        <clipPath id="ho-clip-l">
          <path d={SVG_HAND_PATH} />
        </clipPath>
        <clipPath id="ho-clip-r">
          <path d={SVG_HAND_PATH} />
        </clipPath>

        <linearGradient
          id="ho-fade-grad"
          gradientUnits="userSpaceOnUse"
          x1="0"
          y1={vbBottom - 70}
          x2="0"
          y2={vbBottom}
        >
          <stop offset="0%" stopColor="white" stopOpacity="1" />
          <stop offset="55%" stopColor="white" stopOpacity="0.6" />
          <stop offset="100%" stopColor="white" stopOpacity="0" />
        </linearGradient>

        <mask
          id="ho-wrist-fade"
          maskUnits="userSpaceOnUse"
          x="-400"
          y="-400"
          width="2400"
          height={vbBottom + 440}
        >
          <rect
            x="-400"
            y="-400"
            width="2400"
            height={vbBottom + 400}
            fill="url(#ho-fade-grad)"
          />
        </mask>
      </defs>

      {renderHand(anchors.L, animGlides.L)}
      {renderHand(anchors.R, animGlides.R)}
    </g>
  );
}
