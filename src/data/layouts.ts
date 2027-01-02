import type { BoardKey, CompiledBoard } from './boards';

export type LayoutId =
  | 'qwerty'
  | 'anymak:end'
  | 'aptmak'
  | 'aptmak-blue'
  | 'aptv3'
  | 'azerty'
  | 'canary'
  | 'colemak'
  | 'colemak-dh'
  | 'dvorak'
  | 'enthium_v14'
  | 'enthium_v15'
  | 'ergo-l'
  | 'gallium'
  | 'gralmak'
  | 'graphite'
  | 'hands down neu'
  | 'sturdy'
  | 'maltrino'
  | 'maltron'
  | 'workman';

export type ColorHintMode = 'all' | 'word' | 'next' | 'off';

// Format: "id|row0(12)|row1(12)|row2(12)|thumbs(4: L0 L1 R0 R1)"
// Rows: [L_outer(col5), L4, L3, L2, L1, L0, R0, R1, R2, R3, R4, R_outer(col5)]
const PRESETS: readonly string[] = [
  "qwerty|TAB Q W E R T Y U I O P \\|ESC A S D F G H J K L ; '|` Z X C V B N M , . / _|BSPC _ SPC _",
  "anymak:end|TAB Q K O U Y V D C L F J|ESC H A E I , G T R N S ;|` \\ Z ' . X B P M W / _|BSPC _ SPC _",
  "aptmak|TAB X W F P B Q L U Y ' \\|ESC R S T H K J N A I O `|/ ; C G D V Z M , . / ENT|SPC _ E _",
  "aptmak-blue|_ Q J U L ; B P F W X \\|_ A O I N Y K H T S R '|_ Z . , M _ V D G C - _|E _ SPC _",
  "aptv3|TAB W G D F B Q L U O Y \\|ESC R S T H K J N E A I `|Z X C M P V ; . , ' / _|SPC SHF BSPC ENT",
  "azerty|TAB A Z E R T Y U I O P \\|ESC Q S D F G H J K L ; '|SFT W X C V B N M , . / ENT|SPC CTL BSPC ALT",
  "canary|_ W L Y P B Z F O U ' _|_ C R S T G M N E I A ;|_ Q J V D K X H / , . _|SPC _ BSPC _",
  "colemak|_ Q W F P G J L U Y ; \\|_ A R S T D H N E I O '|_ Z X C B V K M , . / _|BSPC _ SPC _",
  "colemak-dh|_ Q W F P B J L U Y ; \\|_ A R S T G M N E I O '|_ Z X C D V K H , . / _|BSPC _ SPC _",
  "dvorak|_ ' , . P Y F G C R L /|_ A O E U I D H T N S \\|` Q J K X B M W V Z / _|SPC _ BSPC _",
  "enthium_v14|_ Q Y O U = X L D P Z _|B C I A E - K H T N S W|_ ' , . ; / J M G F V _|SPC _ R _",
  "enthium_v15|_ Q Y U O ; X L D P Z _|B C I E A , K H T N S W|_ ' - = . / J M G F V _|SPC _ R _",
  "ergo-l|TAB Q C O P W J M D ' Y \\|ESC A S E N F L R T I U .|` Z X ? V B , H G ; K _|BSPC _ SPC _",
  "gallium|_ B L D C V J F O U , _|_ N R T S G Y H A E I _|_ X Q M W Z K P ' ; . _|BSPC _ SPC _",
  "gralmak|TAB B L D W Q J F O U ' _|ESC N R T S G Y H A E I ;|` Z X M C V K P , . / _|BSPC _ SPC _",
  "graphite|_ B L D W Z _ F O U J ;|_ N R T S G Y H A E I '|_ Q X M C V K P . , / _|SPC _ BSPC _",
  "hands down neu|TAB W F M P V / . Q \\ ' Z|ESC R S N T B , A E I H J|` X C L D G - U O Y K PGUP|SPC _ BSPC _",
  "sturdy|TAB V M L C P X F O U J \\|ESC S T R D Y . N A E I /|` Z K Q G W B H ' ; , _|BSPC _ SPC _",
  "maltrino|_ Q , U C _ B M D L P _|_ A O I S Y F T H R N _|_ ' Z . G _ V W K X J _|E _ SPC _",
  "maltron|TAB Q P Y C B V M U Z L \\|ESC A N I S F D T H O R '|` , . J G ; / W K - X _|E BSPC ` SPC",
  "workman|TAB Q D R W B J F U P ; \\|ESC A S H T G Y N E O I '|` Z X M C V K L , . SFT ENT|SPC CTL BSPC ALT",
];

const LAYOUT_LABELS: Record<LayoutId, string> = {
  qwerty: 'QWERTY',
  'anymak:end': 'Anymak:END',
  aptmak: 'Aptmak',
  'aptmak-blue': 'Aptmak Blue',
  aptv3: 'APTv3',
  azerty: 'AZERTY',
  canary: 'Canary',
  colemak: 'Colemak',
  'colemak-dh': 'Colemak-DH',
  dvorak: 'Dvorak',
  enthium_v14: 'Enthium v14',
  enthium_v15: 'Enthium v15',
  'ergo-l': 'Ergo-L',
  gallium: 'Gallium',
  gralmak: 'Gralmak',
  graphite: 'Graphite',
  'hands down neu': 'Hands Down Neu',
  sturdy: 'Sturdy',
  maltrino: 'Maltrino',
  maltron: 'Maltron',
  workman: 'Workman',
};

export interface ParsedLayout {
  id: LayoutId;
  label: string;
  /** Display label including thumb-alpha cue (e.g. "Aptmak Blue (L:E)") */
  optionLabel: string;
  /** 3 rows x 12 tokens: [L5, L4, L3, L2, L1, L0, R0, R1, R2, R3, R4, R5] */
  rows: [string[], string[], string[]];
  /** 4 preset thumb tokens: [L0, L1, R0, R1] */
  thumbs: [string, string, string, string];
  /** Extended thumb slot map: tl0..tl5, tr0..tr5 */
  thumbSlots: Record<string, string>;
  /** Thumb alpha letters mapped to left/right thumb */
  thumbAlphaLeft: string[];
  thumbAlphaRight: string[];
}

function isSinglePrintableToken(tok: string): boolean {
  return tok.length === 1 && tok !== '_';
}

function isAlphaLetter(tok: string): boolean {
  return tok.length === 1 && /^[a-zA-Z]$/.test(tok);
}

function parsePreset(raw: string): ParsedLayout {
  const [rawId, r0, r1, r2, th] = raw.split('|');
  const id = rawId as LayoutId;
  const rows: [string[], string[], string[]] = [
    r0.trim().split(/\s+/),
    r1.trim().split(/\s+/),
    r2.trim().split(/\s+/),
  ];
  const thTokens = th.trim().split(/\s+/);
  const thumbs: [string, string, string, string] = [
    thTokens[0] || '_',
    thTokens[1] || '_',
    thTokens[2] || '_',
    thTokens[3] || '_',
  ];

  const thumbSlots: Record<string, string> = {
    tl0: thumbs[0],
    tl1: thumbs[1],
    tr0: thumbs[2],
    tr1: thumbs[3],
  };

  const thumbAlphaLeft = Object.entries(thumbSlots)
    .filter(([k, v]) => k.startsWith('tl') && isAlphaLetter(v))
    .map(([, v]) => v.toLowerCase());
  const thumbAlphaRight = Object.entries(thumbSlots)
    .filter(([k, v]) => k.startsWith('tr') && isAlphaLetter(v))
    .map(([, v]) => v.toLowerCase());

  const label = LAYOUT_LABELS[id] || id;
  const thumbTags: string[] = [];
  if (thumbAlphaLeft.length) thumbTags.push(`L:${thumbAlphaLeft.map((c) => c.toUpperCase()).join('/')}`);
  if (thumbAlphaRight.length) thumbTags.push(`R:${thumbAlphaRight.map((c) => c.toUpperCase()).join('/')}`);
  const optionLabel = thumbTags.length ? `${label} (${thumbTags.join(', ')})` : label;

  return { id, label, optionLabel, rows, thumbs, thumbSlots, thumbAlphaLeft, thumbAlphaRight };
}

export const PARSED_LAYOUTS: Record<LayoutId, ParsedLayout> = PRESETS.reduce(
  (acc, raw) => {
    const parsed = parsePreset(raw);
    acc[parsed.id] = parsed;
    return acc;
  },
  {} as Record<LayoutId, ParsedLayout>,
);

export const LAYOUT_OPTIONS: { id: LayoutId; label: string; optionLabel: string }[] = PRESETS.map(
  (raw) => {
    const id = raw.split('|')[0] as LayoutId;
    const p = PARSED_LAYOUTS[id];
    return { id: p.id, label: p.label, optionLabel: p.optionLabel };
  },
);

export function normalizeLayoutId(raw: string | undefined): LayoutId {
  if (!raw) return 'qwerty';
  if (raw === 'colemak_dh') return 'colemak-dh';
  return raw in PARSED_LAYOUTS ? (raw as LayoutId) : 'qwerty';
}

const LEGACY_THUMB_MAP: Record<string, string> = {
  t0: 'tl0',
  t1: 'tl1',
  t2: 'tr0',
  t3: 'tr1',
};

export function normalizeSlotId(slotId: string): string {
  return LEGACY_THUMB_MAP[slotId] ?? slotId;
}

export function getSlotToken(layout: ParsedLayout, slotId: string): string {
  const norm = normalizeSlotId(slotId);
  if (norm.startsWith('tl') || norm.startsWith('tr')) {
    return layout.thumbSlots[norm] ?? '_';
  }
  const [rStr, cStr] = norm.split(':');
  const r = Number(rStr);
  const c = Number(cStr);
  return layout.rows[r]?.[c] ?? '_';
}

/** Apply user drag-and-drop slot overrides on top of a base preset */
export function getEffectiveLayout(
  layoutId: LayoutId,
  overrides?: Record<string, string>,
): ParsedLayout {
  const base = PARSED_LAYOUTS[normalizeLayoutId(layoutId)];
  if (!overrides || Object.keys(overrides).length === 0) return base;

  const rows: [string[], string[], string[]] = [
    base.rows[0].slice(),
    base.rows[1].slice(),
    base.rows[2].slice(),
  ];
  const thumbSlots: Record<string, string> = { ...base.thumbSlots };

  for (const [rawSlotId, tok] of Object.entries(overrides)) {
    const slotId = normalizeSlotId(rawSlotId);
    if (slotId.startsWith('tl') || slotId.startsWith('tr')) {
      thumbSlots[slotId] = tok;
    } else {
      const [rStr, cStr] = slotId.split(':');
      const r = Number(rStr);
      const c = Number(cStr);
      if (r >= 0 && r < 3 && c >= 0 && c < 12) rows[r][c] = tok;
    }
  }

  const thumbs: [string, string, string, string] = [
    thumbSlots.tl0 ?? '_',
    thumbSlots.tl1 ?? '_',
    thumbSlots.tr0 ?? '_',
    thumbSlots.tr1 ?? '_',
  ];

  const thumbAlphaLeft = Object.entries(thumbSlots)
    .filter(([k, v]) => k.startsWith('tl') && isAlphaLetter(v))
    .map(([, v]) => v.toLowerCase());
  const thumbAlphaRight = Object.entries(thumbSlots)
    .filter(([k, v]) => k.startsWith('tr') && isAlphaLetter(v))
    .map(([, v]) => v.toLowerCase());

  return {
    ...base,
    rows,
    thumbs,
    thumbSlots,
    thumbAlphaLeft,
    thumbAlphaRight,
  };
}

/** Swap two slot IDs and return a cleaned override map (removing entries matching the base preset) */
export function swapLayoutSlots(
  layoutId: LayoutId,
  currentOverrides: Record<string, string> | undefined,
  rawSlotA: string,
  rawSlotB: string,
): { nextOverrides: Record<string, string>; tokenA: string; tokenB: string } {
  const slotA = normalizeSlotId(rawSlotA);
  const slotB = normalizeSlotId(rawSlotB);
  const base = PARSED_LAYOUTS[normalizeLayoutId(layoutId)];
  const effective = getEffectiveLayout(layoutId, currentOverrides);
  const tokenA = getSlotToken(effective, slotA);
  const tokenB = getSlotToken(effective, slotB);

  const next: Record<string, string> = {};
  for (const [k, v] of Object.entries(currentOverrides || {})) {
    next[normalizeSlotId(k)] = v;
  }

  if (tokenB === getSlotToken(base, slotA)) delete next[slotA];
  else next[slotA] = tokenB;

  if (tokenA === getSlotToken(base, slotB)) delete next[slotB];
  else next[slotB] = tokenA;

  return { nextOverrides: next, tokenA, tokenB };
}

export const FINGER_LABELS: readonly string[] = [
  'Left Pinky',
  'Left Ring',
  'Left Middle',
  'Left Index',
  'Right Index',
  'Right Middle',
  'Right Ring',
  'Right Pinky',
  'Thumb',
];

export const FINGER_SHORT_LABELS: readonly string[] = [
  'L5',
  'L4',
  'L3',
  'L2',
  'R2',
  'R3',
  'R4',
  'R5',
  'TH',
];

// Finger column palette tuned for crisp legibility on both dark and light surfaces
export const FINGER_COLORS_DARK: readonly string[] = [
  '#fb7185', // 0: L Pinky - rose
  '#fb923c', // 1: L Ring - orange
  '#fbbf24', // 2: L Middle - amber
  '#34d399', // 3: L Index - emerald
  '#22d3ee', // 4: R Index - cyan
  '#60a5fa', // 5: R Middle - blue
  '#a78bfa', // 6: R Ring - violet
  '#e879f9', // 7: R Pinky - fuchsia
  '#a1a1aa', // 8: Thumb - neutral silver
];

export const FINGER_COLORS_LIGHT: readonly string[] = [
  '#e11d48', // 0: L Pinky - rose
  '#ea580c', // 1: L Ring - orange
  '#b45309', // 2: L Middle - amber
  '#047857', // 3: L Index - emerald
  '#0e7490', // 4: R Index - cyan
  '#1d4ed8', // 5: R Middle - blue
  '#6d28d9', // 6: R Ring - violet
  '#a21caf', // 7: R Pinky - fuchsia
  '#52525b', // 8: Thumb - neutral zinc
];

// Mirrored primary colors per finger (same color on left & right hands) for clarity & colorblind accessibility
export const FINGER_COLORS_MIRRORED_DARK: readonly string[] = [
  '#ef4444', // 0: L Pinky - Red
  '#facc15', // 1: L Ring - Yellow
  '#3b82f6', // 2: L Middle - Blue
  '#22c55e', // 3: L Index - Green
  '#22c55e', // 4: R Index - Green
  '#3b82f6', // 5: R Middle - Blue
  '#facc15', // 6: R Ring - Yellow
  '#ef4444', // 7: R Pinky - Red
  '#a1a1aa', // 8: Thumb - Neutral silver
];

export const FINGER_COLORS_MIRRORED_LIGHT: readonly string[] = [
  '#dc2626', // 0: L Pinky - Red
  '#ca8a04', // 1: L Ring - Gold/Yellow
  '#2563eb', // 2: L Middle - Blue
  '#16a34a', // 3: L Index - Green
  '#16a34a', // 4: R Index - Green
  '#2563eb', // 5: R Middle - Blue
  '#ca8a04', // 6: R Ring - Gold/Yellow
  '#dc2626', // 7: R Pinky - Red
  '#52525b', // 8: Thumb - Neutral zinc
];

export function getFingerPalette(theme: 'dark' | 'light', mirroredPrimary: boolean): readonly string[] {
  if (mirroredPrimary) {
    return theme === 'dark' ? FINGER_COLORS_MIRRORED_DARK : FINGER_COLORS_MIRRORED_LIGHT;
  }
  return theme === 'dark' ? FINGER_COLORS_DARK : FINGER_COLORS_LIGHT;
}

export interface KeyMappingResult {
  /** char (lowercase) -> BoardKey */
  charToKey: Map<string, BoardKey>;
  /** key index -> display label */
  keyLabels: Map<number, string>;
  /** key index -> slot ID ("r:c" or "t0".."t3") for drag-and-drop swapping */
  keyToSlot: Map<number, string>;
  /** slot ID -> physical BoardKey */
  slotToKey: Map<string, BoardKey>;
  /** key index of primary Space thumb key (left or right) */
  spaceKeyIdx: number | null;
  /** key index of Backspace thumb key */
  backspaceKeyIdx: number | null;
  /** key index of Enter thumb key */
  enterKeyIdx: number | null;
}

const SHIFT_MAP: Record<string, string> = {
  '!': '1',
  '@': '2',
  '#': '3',
  $: '4',
  '%': '5',
  '^': '6',
  '&': '7',
  '*': '8',
  '(': '9',
  ')': '0',
  ':': ';',
  '"': "'",
  '<': ',',
  '>': '.',
  '?': '/',
  _: '-',
  '+': '=',
  '{': '[',
  '}': ']',
};

const NUM_ROW_DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];
const ROW_NAMES = ['top', 'home', 'bottom'] as const;

// Map preset token index 0..11 -> (hand, physical col)
const SLOT_COORDS: readonly { hand: 'L' | 'R'; col: number }[] = [
  { hand: 'L', col: 5 },
  { hand: 'L', col: 4 },
  { hand: 'L', col: 3 },
  { hand: 'L', col: 2 },
  { hand: 'L', col: 1 },
  { hand: 'L', col: 0 },
  { hand: 'R', col: 0 },
  { hand: 'R', col: 1 },
  { hand: 'R', col: 2 },
  { hand: 'R', col: 3 },
  { hand: 'R', col: 4 },
  { hand: 'R', col: 5 },
];

const CONTROL_LABELS: Record<string, string> = {
  BSPC: 'BKSP',
  ENT: 'RET',
  PGUP: 'PGU',
};

function keyCenterX(k: BoardKey): number {
  const cx = k.x + k.w / 2;
  const cy = k.y + k.h / 2;
  if (!k.r) return cx;
  const rad = (k.r * Math.PI) / 180;
  return k.rx + (cx - k.rx) * Math.cos(rad) - (cy - k.ry) * Math.sin(rad);
}

export function buildBoardKeyMap(
  board: CompiledBoard,
  layoutId: LayoutId,
  overrides?: Record<string, string>,
): KeyMappingResult {
  const layout = getEffectiveLayout(layoutId, overrides);
  const charToKey = new Map<string, BoardKey>();
  const keyLabels = new Map<number, string>();
  const keyToSlot = new Map<number, string>();
  const slotToKey = new Map<string, BoardKey>();

  // Index physical row/hand/col keys for fast 12-token row mapping
  const rowMap = new Map<string, BoardKey>();
  for (const k of board.keys) {
    if (k.row === 'top' || k.row === 'home' || k.row === 'bottom') {
      rowMap.set(`${k.row}:${k.hand}:${k.col}`, k);
    }
  }

  // 1. Map 3x12 preset grid — assign inner alpha columns (1..10) first so duplicate
  // punctuation (e.g. Dvorak `/`) prefers the main alpha column over the outer pinky key
  const order = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 0, 11];
  for (let r = 0; r < 3; r++) {
    const rowName = ROW_NAMES[r];
    const rowTokens = layout.rows[r];
    for (const c of order) {
      const { hand, col } = SLOT_COORDS[c];
      const key = rowMap.get(`${rowName}:${hand}:${col}`);
      if (!key) continue;

      const slotId = `${r}:${c}`;
      keyToSlot.set(key.idx, slotId);
      slotToKey.set(slotId, key);

      const tok = rowTokens[c];
      if (!tok || tok === '_') continue;

      if (isSinglePrintableToken(tok)) {
        const lower = tok.toLowerCase();
        keyLabels.set(key.idx, tok.toUpperCase());
        if (!charToKey.has(lower)) {
          charToKey.set(lower, key);
        }
      } else {
        keyLabels.set(key.idx, CONTROL_LABELS[tok] || tok);
      }
    }
  }

  // 2. Map number row when physically present (Glove80, Go60, Voyager)
  const numKeysLeft = board.keys
    .filter((k) => k.row === 'num' && k.hand === 'L' && k.col >= 0 && k.col <= 4)
    .sort((a, b) => b.col - a.col);
  const numKeysRight = board.keys
    .filter((k) => k.row === 'num' && k.hand === 'R' && k.col >= 0 && k.col <= 4)
    .sort((a, b) => a.col - b.col);
  const numKeys = [...numKeysLeft, ...numKeysRight];
  if (numKeys.length === 10) {
    numKeys.forEach((k, i) => {
      const d = NUM_ROW_DIGITS[i];
      if (!charToKey.has(d)) charToKey.set(d, k);
      keyLabels.set(k.idx, d);
    });
  }

  // 3. Map ALL physical thumb keys on each hand into swappable slots tl0..tlN and tr0..trN.
  // For multi-row thumb clusters (like Glove80's 2x3 cluster), keep the upper row first
  // and sort each row innermost -> outermost by rotated center X.
  const sortThumbCluster = (keys: BoardKey[], hand: 'L' | 'R'): BoardKey[] => {
    const byX = (a: BoardKey, b: BoardKey) =>
      (hand === 'L' ? keyCenterX(b) - keyCenterX(a) : keyCenterX(a) - keyCenterX(b)) || b.h - a.h;
    if (board.id === 'glove80' && keys.length === 6) {
      // Glove80: first 3 keys in board definition are upper arc, last 3 are lower arc
      const upper = keys.slice(0, 3).sort(byX);
      const lower = keys.slice(3, 6).sort(byX);
      return [...upper, ...lower];
    }
    if (board.id === 'ergodox') {
      // ErgoDox EZ: prioritize the two iconic 2u vertical thumb keys (inner -> outer)
      return keys.slice().sort((a, b) => b.h - a.h || byX(a, b));
    }
    return keys.slice().sort(byX);
  };

  const leftThumbs = sortThumbCluster(
    board.keys.filter((k) => k.row === '-' && k.col === -9 && k.hand === 'L'),
    'L',
  );
  const rightThumbs = sortThumbCluster(
    board.keys.filter((k) => k.row === '-' && k.col === -9 && k.hand === 'R'),
    'R',
  );

  let spaceKeyIdx: number | null = null;
  let backspaceKeyIdx: number | null = null;
  let enterKeyIdx: number | null = null;

  const assignThumbSlots = (keys: BoardKey[], prefix: 'tl' | 'tr') => {
    keys.forEach((key, i) => {
      const slotId = `${prefix}${i}`;
      keyToSlot.set(key.idx, slotId);
      slotToKey.set(slotId, key);

      const tok = layout.thumbSlots[slotId];
      if (!tok || tok === '_') {
        const atlasDefault = board.defaultThumbLabels?.[key.idx];
        if (atlasDefault) {
          keyLabels.set(key.idx, atlasDefault);
        }
        return;
      }

      if (tok === 'SPC') {
        keyLabels.set(key.idx, 'SPC');
        charToKey.set(' ', key);
        spaceKeyIdx = key.idx;
      } else if (tok === 'BSPC') {
        keyLabels.set(key.idx, 'BKSP');
        backspaceKeyIdx = key.idx;
      } else if (tok === 'ENT') {
        keyLabels.set(key.idx, 'RET');
        enterKeyIdx = key.idx;
      } else if (isSinglePrintableToken(tok)) {
        const lower = tok.toLowerCase();
        keyLabels.set(key.idx, tok.toUpperCase());
        // Thumb alpha keys (e.g. E on Aptmak Blue, R on Enthium) always claim their char
        charToKey.set(lower, key);
      } else {
        keyLabels.set(key.idx, CONTROL_LABELS[tok] || tok);
      }
    });
  };

  assignThumbSlots(leftThumbs, 'tl');
  assignThumbSlots(rightThumbs, 'tr');

  // Fallback space key if a board lacked the designated thumb slot
  if (spaceKeyIdx === null) {
    const fallback = rightThumbs[0] ?? leftThumbs[0] ?? null;
    if (fallback) {
      spaceKeyIdx = fallback.idx;
      keyLabels.set(fallback.idx, 'SPC');
      charToKey.set(' ', fallback);
    }
  }

  return { charToKey, keyLabels, keyToSlot, slotToKey, spaceKeyIdx, backspaceKeyIdx, enterKeyIdx };
}

export function normalizeCharForLookup(ch: string): string {
  const lower = ch.toLowerCase();
  return SHIFT_MAP[lower] ?? lower;
}

export function lookupKeyForChar(
  keyMap: KeyMappingResult,
  ch: string | undefined,
): BoardKey | null {
  if (!ch) return null;
  const norm = normalizeCharForLookup(ch);
  return keyMap.charToKey.get(norm) ?? null;
}

export function getFingerForChar(
  keyMap: KeyMappingResult,
  ch: string | undefined,
): number {
  if (ch === ' ') return 8;
  const key = lookupKeyForChar(keyMap, ch);
  return key ? key.finger : -1;
}

// Helper to extract lowercase alpha letters at specific 12-token indices in a row
function pickAlphaLetters(tokens: readonly string[], indices: readonly number[]): string[] {
  const out: string[] = [];
  for (const idx of indices) {
    const tok = tokens[idx];
    if (tok && isAlphaLetter(tok)) out.push(tok.toLowerCase());
  }
  return out;
}

// Progressive split-keyboard lessons that adapt dynamically to ALL 21 layouts,
// including outer-pinky letters (e.g. Enthium B/W) and thumb letters (e.g. E / R)!
export interface LessonDef {
  id: string;
  title: string;
  subtitle: string;
  getChars: (layoutId: LayoutId, overrides?: Record<string, string>) => string[];
  targetWpm: number;
  wordCount: number;
  alternating?: boolean;
}

export const SPLIT_LESSONS: LessonDef[] = [
  {
    id: 'home-row',
    title: '01. Home row',
    subtitle: 'Rest all eight fingers (plus any thumb letter) on home',
    getChars: (l, ov) => {
      const p = getEffectiveLayout(l, ov);
      return [
        ...pickAlphaLetters(p.rows[1], [1, 2, 3, 4, 7, 8, 9, 10]),
        ...p.thumbAlphaLeft,
        ...p.thumbAlphaRight,
      ];
    },
    targetWpm: 30,
    wordCount: 20,
  },
  {
    id: 'index-reach',
    title: '02. Index stretch',
    subtitle: 'Master the inner columns unique to split boards',
    getChars: (l, ov) => {
      const p = getEffectiveLayout(l, ov);
      return [
        ...pickAlphaLetters(p.rows[0], [4, 5, 6, 7]),
        ...pickAlphaLetters(p.rows[1], [4, 5, 6, 7]),
        ...pickAlphaLetters(p.rows[2], [4, 5, 6, 7]),
        ...p.thumbAlphaLeft,
        ...p.thumbAlphaRight,
      ];
    },
    targetWpm: 32,
    wordCount: 22,
  },
  {
    id: 'top-row',
    title: '03. Top arc',
    subtitle: 'Reach straight up along each vertical column',
    getChars: (l, ov) => {
      const p = getEffectiveLayout(l, ov);
      return [
        ...pickAlphaLetters(p.rows[0], [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]),
        ...pickAlphaLetters(p.rows[1], [1, 2, 3, 4, 7, 8, 9, 10]),
        ...p.thumbAlphaLeft,
        ...p.thumbAlphaRight,
      ];
    },
    targetWpm: 35,
    wordCount: 24,
  },
  {
    id: 'bottom-row',
    title: '04. Bottom curl',
    subtitle: 'Curl cleanly down without drifting sideways',
    getChars: (l, ov) => {
      const p = getEffectiveLayout(l, ov);
      return [
        ...pickAlphaLetters(p.rows[2], [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]),
        ...pickAlphaLetters(p.rows[1], [1, 2, 3, 4, 7, 8, 9, 10]),
        ...p.thumbAlphaLeft,
        ...p.thumbAlphaRight,
      ];
    },
    targetWpm: 35,
    wordCount: 24,
  },
  {
    id: 'hand-flow',
    title: '05. Left & right flow',
    subtitle: 'Build smooth alternation across both halves',
    getChars: (l, ov) => {
      const p = getEffectiveLayout(l, ov);
      return [
        ...pickAlphaLetters(p.rows[0], [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]),
        ...pickAlphaLetters(p.rows[1], [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]),
        ...pickAlphaLetters(p.rows[2], [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]),
        ...p.thumbAlphaLeft,
        ...p.thumbAlphaRight,
      ];
    },
    targetWpm: 40,
    wordCount: 26,
    alternating: true,
  },
  {
    id: 'pinky-ring',
    title: '06. Outer columns',
    subtitle: 'Strengthen pinky and ring finger precision',
    getChars: (l, ov) => {
      const p = getEffectiveLayout(l, ov);
      return [
        ...pickAlphaLetters(p.rows[0], [0, 1, 2, 9, 10, 11]),
        ...pickAlphaLetters(p.rows[1], [0, 1, 2, 3, 4, 7, 8, 9, 10, 11]),
        ...pickAlphaLetters(p.rows[2], [0, 1, 2, 9, 10, 11]),
        ...p.thumbAlphaLeft,
        ...p.thumbAlphaRight,
      ];
    },
    targetWpm: 32,
    wordCount: 22,
  },
  {
    id: 'full-alpha',
    title: '07. Full alpha run',
    subtitle: 'All columns unlocked with natural English rhythm',
    getChars: () => 'abcdefghijklmnopqrstuvwxyz'.split(''),
    targetWpm: 45,
    wordCount: 30,
  },
];

export function generateLessonWords(
  lesson: LessonDef,
  layoutId: LayoutId,
  englishWords: string[],
  overrides?: Record<string, string>,
): string[] {
  const p = getEffectiveLayout(layoutId, overrides);
  const allowed = new Set(lesson.getChars(p.id, overrides));

  const leftSet = new Set<string>([
    ...pickAlphaLetters(p.rows[0], [0, 1, 2, 3, 4, 5]),
    ...pickAlphaLetters(p.rows[1], [0, 1, 2, 3, 4, 5]),
    ...pickAlphaLetters(p.rows[2], [0, 1, 2, 3, 4, 5]),
    ...p.thumbAlphaLeft,
  ]);
  const rightSet = new Set<string>([
    ...pickAlphaLetters(p.rows[0], [6, 7, 8, 9, 10, 11]),
    ...pickAlphaLetters(p.rows[1], [6, 7, 8, 9, 10, 11]),
    ...pickAlphaLetters(p.rows[2], [6, 7, 8, 9, 10, 11]),
    ...p.thumbAlphaRight,
  ]);

  const count = lesson.wordCount;
  const pick = <T,>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)];

  if (lesson.alternating) {
    const isRealAlternating = (word: string) => {
      if (word.length < 3 || word.length > 7) return false;
      for (let i = 0; i < word.length; i++) {
        const ch = word[i];
        const inL = leftSet.has(ch);
        const inR = rightSet.has(ch);
        if (!inL && !inR) return false;
        if (i > 0) {
          const prev = word[i - 1];
          if ((leftSet.has(prev) && inL) || (rightSet.has(prev) && inR)) return false;
        }
      }
      return true;
    };

    const realAlt = englishWords.filter(isRealAlternating);
    if (realAlt.length >= 6) {
      const out: string[] = [];
      let prev = '';
      for (let i = 0; i < count; i++) {
        let w = pick(realAlt);
        let g = 0;
        while (w === prev && g < 8) {
          w = pick(realAlt);
          g++;
        }
        prev = w;
        out.push(w);
      }
      return out;
    }

    const leftPool = [...leftSet];
    const rightPool = [...rightSet];
    const words: string[] = [];
    for (let i = 0; i < count; i++) {
      const len = 3 + Math.floor(Math.random() * 3);
      let startLeft = Math.random() < 0.5;
      let w = '';
      for (let c = 0; c < len; c++) {
        w += startLeft ? pick(leftPool) : pick(rightPool);
        startLeft = !startLeft;
      }
      words.push(w);
    }
    return words;
  }

  // Prefer real English words whose letters match the lesson!
  const realMatches = englishWords.filter(
    (w) => w.length >= 2 && w.length <= 7 && w.split('').every((ch) => allowed.has(ch)),
  );

  if (realMatches.length >= 6) {
    const out: string[] = [];
    let prev = '';
    for (let i = 0; i < count; i++) {
      let w = pick(realMatches);
      let g = 0;
      while (w === prev && g < 8) {
        w = pick(realMatches);
        g++;
      }
      prev = w;
      out.push(w);
    }
    return out;
  }

  // Fallback: synthesize balanced drills from the exact lesson keys
  const chars = [...allowed];
  const out: string[] = [];
  for (let i = 0; i < count; i++) {
    const len = 3 + Math.floor(Math.random() * 3);
    let w = '';
    for (let c = 0; c < len; c++) {
      w += pick(chars);
    }
    out.push(w);
  }
  return out;
}
