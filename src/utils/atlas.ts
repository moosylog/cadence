import {
  compileBoard,
  type CompiledBoard,
  type Hand,
  type RawAddonTuple,
  type RawBoardDef,
  type RawKeyTuple,
  type RowName,
} from '../data/boards';

export interface CustomBoardDef extends RawBoardDef {
  shortLabel: string;
  source: 'atlas';
  sourceId: string;
  vendor?: string;
  sourceUrl?: string;
  variantId?: string;
  variantLabel?: string;
  addedAt: number;
}

export interface AtlasKey {
  x: number;
  y: number;
  w?: number;
  h?: number;
  r?: number;
  rx?: number;
  ry?: number;
  hand?: string;
  row?: string | null;
  col?: number | null;
  thumb?: number | null;
  finger?: string | null;
}

export interface AtlasVariant {
  id?: string;
  label?: string;
  keys?: AtlasKey[];
}

export interface AtlasAddon {
  id?: string;
  label?: string;
  optional?: boolean;
  placement?: {
    shape?: string;
    x?: number;
    y?: number;
    w?: number;
    h?: number;
    r?: number;
    rx?: number;
    ry?: number;
  } | null;
}

export interface AtlasDefaultKey {
  key?: number;
  label?: string;
  code?: string;
}

export interface AtlasBoardEntry {
  schemaVersion?: number;
  id?: string;
  identity?: {
    name?: string;
    vendor?: string;
    type?: string;
    revision?: string;
  };
  summary?: {
    keys?: number;
    formFactor?: string;
  };
  addons?: AtlasAddon[] | null;
  geometry?: {
    defaultVariant?: string;
    variants?: AtlasVariant[];
  } | null;
  defaults?: Record<string, Record<string, AtlasDefaultKey[]>> | null;
  // Also accept simplified direct format { id, label, keys, addons }
  label?: string;
  keys?: AtlasKey[];
}

export interface ConvertAtlasOptions {
  includeOptionalAddons?: boolean;
}

export const ATLAS_ORIGIN = 'https://atlas.moosylog.workers.dev';
export const ATLAS_INDEX_URL = `${ATLAS_ORIGIN}/api/boards.json`;

export function getAtlasBoardApiUrl(boardId: string): string {
  return `${ATLAS_ORIGIN}/api/boards/${encodeURIComponent(boardId.toLowerCase())}.json`;
}

export interface AtlasIndexEntry {
  id: string;
  identity?: {
    name?: string;
    vendor?: string;
    type?: string;
    revision?: string | null;
    aliases?: string[];
  };
  summary?: {
    keys?: number;
    formFactor?: string;
    layoutStandard?: string;
  };
  defaultVariant?: string | null;
}

export interface ParsedAtlasUrl {
  normalizedUrl: string;
  apiUrl: string | null;
  boardId: string | null;
  isAtlasApp: boolean;
  atlasOpenUrl: string;
}

export type AtlasFetchResult =
  | { ok: true; boards: AtlasBoardEntry[]; preferredBoardId: string | null }
  | { ok: false; kind: 'cors' | 'invalid' | 'not-found' | 'network'; message: string; boardId: string | null; atlasOpenUrl: string };

const VALID_ROWS: ReadonlySet<RowName> = new Set([
  'fn',
  'num',
  'top',
  'home',
  'bottom',
  'extra',
  '-',
]);

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'custom';
}

export function isValidAtlasBoard(raw: unknown): raw is AtlasBoardEntry {
  if (!raw || typeof raw !== 'object') return false;
  const obj = raw as AtlasBoardEntry;
  const variants = obj.geometry?.variants;
  if (Array.isArray(variants) && variants.some((v) => Array.isArray(v?.keys) && v.keys.length > 0)) {
    return true;
  }
  return Array.isArray(obj.keys) && obj.keys.length > 0;
}

export function getAtlasVariants(entry: AtlasBoardEntry): AtlasVariant[] {
  const variants = entry.geometry?.variants;
  if (Array.isArray(variants) && variants.length > 0) {
    return variants.filter((v) => Array.isArray(v?.keys) && v.keys.length > 0);
  }
  if (Array.isArray(entry.keys) && entry.keys.length > 0) {
    return [{ id: entry.id || 'default', label: `${entry.keys.length} keys`, keys: entry.keys }];
  }
  return [];
}

export function getDefaultVariantIndex(entry: AtlasBoardEntry): number {
  const variants = getAtlasVariants(entry);
  if (variants.length <= 1) return 0;
  const defId = entry.geometry?.defaultVariant;
  if (defId) {
    const idx = variants.findIndex((v) => v.id === defId);
    if (idx >= 0) return idx;
  }
  return 0;
}

export function getAtlasBoardName(entry: AtlasBoardEntry): string {
  const name = entry.identity?.name?.trim() || entry.label?.trim() || entry.id?.trim() || 'Custom Board';
  return name;
}

export function parseAtlasUrl(rawInput: string): ParsedAtlasUrl | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;

  // Accept bare Atlas board slug (e.g. "3w6") or full URL
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    if (/^[a-z0-9][a-z0-9_-]{0,63}$/i.test(trimmed)) {
      const id = trimmed.toLowerCase();
      return {
        normalizedUrl: `${ATLAS_ORIGIN}/#${id}`,
        apiUrl: getAtlasBoardApiUrl(id),
        boardId: id,
        isAtlasApp: true,
        atlasOpenUrl: `${ATLAS_ORIGIN}/#${id}`,
      };
    }
    return null;
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;

  const isAtlasApp = parsed.hostname.toLowerCase().includes('atlas.moosylog');
  const apiPathMatch = parsed.pathname.match(/^\/(?:api\/)?boards\/([a-z0-9][a-z0-9_-]{0,63})\.json$/i);
  const queryId =
    parsed.searchParams.get('atlas')?.trim() ||
    parsed.searchParams.get('board')?.trim() ||
    '';
  const hashRaw = parsed.hash ? decodeURIComponent(parsed.hash.replace(/^#\/?/, '').trim()) : '';
  const hashMatch = hashRaw.match(/^(?:(?:add|atlas)[=/])?([a-z0-9][a-z0-9_-]{0,63})$/i);
  const candidateId =
    apiPathMatch?.[1] ||
    hashMatch?.[1] ||
    (queryId && /^[a-z0-9][a-z0-9_-]{0,63}$/i.test(queryId) ? queryId : '');
  const boardId = candidateId ? candidateId.toLowerCase() : null;
  const apiUrl = isAtlasApp && boardId ? getAtlasBoardApiUrl(boardId) : null;
  const atlasOpenUrl = boardId
    ? `${ATLAS_ORIGIN}/#${encodeURIComponent(boardId)}`
    : isAtlasApp
      ? parsed.toString()
      : `${ATLAS_ORIGIN}/`;

  return {
    normalizedUrl: parsed.toString(),
    apiUrl,
    boardId,
    isAtlasApp,
    atlasOpenUrl,
  };
}

export interface CadenceDeepLink {
  boardId: string;
  raw: string;
  source: 'query' | 'hash';
  normalizedUrl: string;
  atlasOpenUrl: string;
}

/** Parse ?atlas=<id|url> or #add=<id> / #atlas=<id> deep links on Cadence */
export function parseCadenceDeepLink(loc: { search: string; hash: string }): CadenceDeepLink | null {
  const params = new URLSearchParams(loc.search);
  const queryAtlas = params.get('atlas')?.trim();
  if (queryAtlas) {
    const parsed = parseAtlasUrl(queryAtlas);
    if (parsed?.boardId) {
      return {
        boardId: parsed.boardId.toLowerCase(),
        raw: queryAtlas,
        source: 'query',
        normalizedUrl: parsed.normalizedUrl,
        atlasOpenUrl: parsed.atlasOpenUrl,
      };
    }
  }

  const hashRaw = loc.hash.replace(/^#\/?/, '').trim();
  if (hashRaw) {
    const match = hashRaw.match(/^(?:add|atlas)[=/]([^&?#]+)$/i);
    if (match?.[1]) {
      const candidate = decodeURIComponent(match[1]).trim();
      const parsed = parseAtlasUrl(candidate);
      if (parsed?.boardId) {
        return {
          boardId: parsed.boardId.toLowerCase(),
          raw: candidate,
          source: 'hash',
          normalizedUrl: parsed.normalizedUrl,
          atlasOpenUrl: parsed.atlasOpenUrl,
        };
      }
    }
  }

  return null;
}

/** Remove ?atlas= or #add=/#atlas= from the URL bar without reloading */
export function clearCadenceDeepLink(): void {
  try {
    const url = new URL(window.location.href);
    let changed = false;
    if (url.searchParams.has('atlas')) {
      url.searchParams.delete('atlas');
      changed = true;
    }
    const hashRaw = url.hash.replace(/^#\/?/, '').trim();
    if (/^(?:add|atlas)[=/]/i.test(hashRaw)) {
      url.hash = '';
      changed = true;
    }
    if (changed) {
      window.history.replaceState(null, '', url.pathname + url.search + url.hash);
    }
  } catch {
    // Ignore in restricted environments
  }
}

/** Build a shareable two-way deep link back to this board in Cadence */
export function buildCadenceDeepLink(sourceId: string): string {
  const base = `${window.location.origin}${window.location.pathname}`;
  return `${base}?atlas=${encodeURIComponent(sourceId)}`;
}

function extractJsonArrayFromAtlasHtml(html: string): AtlasBoardEntry[] | null {
  const marker = 'const DATA = ';
  const startIdx = html.indexOf(marker);
  if (startIdx < 0) return null;
  const arrayStart = html.indexOf('[', startIdx + marker.length);
  if (arrayStart < 0) return null;

  // Balanced bracket scan respecting JSON strings & escapes
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = arrayStart; i < html.length; i++) {
    const ch = html[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') {
      inString = true;
    } else if (ch === '[') {
      depth++;
    } else if (ch === ']') {
      depth--;
      if (depth === 0) {
        try {
          const parsed = JSON.parse(html.slice(arrayStart, i + 1));
          return Array.isArray(parsed) ? parsed.filter(isValidAtlasBoard) : null;
        } catch {
          return null;
        }
      }
    }
  }
  return null;
}

export function parseAtlasJsonInput(rawText: string): {
  boards: AtlasBoardEntry[];
  error?: string;
} {
  const trimmed = rawText.trim();
  if (!trimmed) return { boards: [], error: 'Paste an Atlas board JSON or dataset pack first.' };

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    // Allow pasting raw HTML from Atlas page just in case
    if (trimmed.includes('const DATA = ')) {
      const fromHtml = extractJsonArrayFromAtlasHtml(trimmed);
      if (fromHtml && fromHtml.length > 0) return { boards: fromHtml };
    }
    return {
      boards: [],
      error: 'That does not look like valid JSON. In Atlas, open a board and click Export → Copy board JSON.',
    };
  }

  if (Array.isArray(parsed)) {
    const valid = parsed.filter(isValidAtlasBoard);
    if (valid.length === 0) {
      return { boards: [], error: 'No Atlas board geometries were found in this JSON array.' };
    }
    return { boards: valid };
  }

  if (parsed && typeof parsed === 'object') {
    const obj = parsed as Record<string, unknown>;
    if (Array.isArray(obj.boards)) {
      const valid = obj.boards.filter(isValidAtlasBoard);
      if (valid.length === 0) {
        return { boards: [], error: 'No valid board geometries found inside the boards list.' };
      }
      return { boards: valid };
    }
    if (isValidAtlasBoard(obj)) {
      return { boards: [obj] };
    }
  }

  return {
    boards: [],
    error: 'This JSON is missing geometry.variants[].keys[] (expected an Atlas board or pack export).',
  };
}

export async function fetchAtlasFromUrl(rawInput: string): Promise<AtlasFetchResult> {
  const info = parseAtlasUrl(rawInput);
  if (!info) {
    return {
      ok: false,
      kind: 'invalid',
      message: `Enter a valid Atlas link (like ${ATLAS_ORIGIN}/api/boards/3w6.json or #3w6) or board slug.`,
      boardId: null,
      atlasOpenUrl: `${ATLAS_ORIGIN}/`,
    };
  }

  // Always prefer the lightweight CORS JSON endpoint for Atlas board URLs
  const fetchTarget = info.apiUrl || info.normalizedUrl;

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 9000);
  try {
    const res = await fetch(fetchTarget, {
      mode: 'cors',
      credentials: 'omit',
      signal: controller.signal,
    });
    if (res.status === 404 && info.boardId) {
      return {
        ok: false,
        kind: 'not-found',
        message: `Board "${info.boardId}" was not found in Atlas.`,
        boardId: info.boardId,
        atlasOpenUrl: info.atlasOpenUrl,
      };
    }
    if (!res.ok) {
      return {
        ok: false,
        kind: 'network',
        message: `Server responded with ${res.status}. You can copy the board JSON from Atlas and paste it below.`,
        boardId: info.boardId,
        atlasOpenUrl: info.atlasOpenUrl,
      };
    }

    const text = await res.text();
    const { boards, error } = parseAtlasJsonInput(text);
    if (boards.length === 0) {
      return {
        ok: false,
        kind: 'invalid',
        message: error || 'Could not read any keyboard geometry from that URL.',
        boardId: info.boardId,
        atlasOpenUrl: info.atlasOpenUrl,
      };
    }

    if (info.boardId) {
      const targetLower = info.boardId.toLowerCase();
      const match = boards.find((b) => (b.id || '').toLowerCase() === targetLower);
      if (!match && info.isAtlasApp) {
        return {
          ok: false,
          kind: 'not-found',
          message: `Board "${info.boardId}" was not found in Atlas.`,
          boardId: info.boardId,
          atlasOpenUrl: info.atlasOpenUrl,
        };
      }
    }

    return { ok: true, boards, preferredBoardId: info.boardId };
  } catch {
    return {
      ok: false,
      kind: 'cors',
      message: info.isAtlasApp
        ? 'Could not reach Atlas right now. You can paste the board JSON below instead.'
        : 'Could not fetch that URL directly (blocked by CORS or network).',
      boardId: info.boardId,
      atlasOpenUrl: info.atlasOpenUrl,
    };
  } finally {
    window.clearTimeout(timer);
  }
}

let atlasIndexCache: AtlasIndexEntry[] | null = null;
let atlasIndexPromise: Promise<AtlasIndexEntry[]> | null = null;

/** Fetch and cache the lightweight Atlas board directory (/api/boards.json) */
export async function fetchAtlasIndex(): Promise<AtlasIndexEntry[]> {
  if (atlasIndexCache) return atlasIndexCache;
  if (atlasIndexPromise) return atlasIndexPromise;

  atlasIndexPromise = (async () => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 9000);
    try {
      const res = await fetch(ATLAS_INDEX_URL, {
        mode: 'cors',
        credentials: 'omit',
        signal: controller.signal,
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as { boards?: unknown } | unknown[];
      const list = Array.isArray(json) ? json : Array.isArray(json?.boards) ? json.boards : [];
      const valid = list.filter(
        (item): item is AtlasIndexEntry =>
          Boolean(item) && typeof item === 'object' && typeof (item as AtlasIndexEntry).id === 'string',
      );
      atlasIndexCache = valid;
      return valid;
    } finally {
      window.clearTimeout(timer);
      atlasIndexPromise = null;
    }
  })();

  return atlasIndexPromise;
}

function mapAtlasFinger(hand: Hand, finger: string | null | undefined): number | null {
  if (!finger) return null;
  switch (finger.toLowerCase()) {
    case 'thumb':
      return 8;
    case 'pinky':
      return hand === 'L' ? 0 : 7;
    case 'ring':
      return hand === 'L' ? 1 : 6;
    case 'middle':
      return hand === 'L' ? 2 : 5;
    case 'index':
      return hand === 'L' ? 3 : 4;
    default:
      return null;
  }
}

function normalizeAtlasThumbLegend(raw: AtlasDefaultKey | undefined): string | null {
  const lbl = (raw?.label || '').trim();
  const code = (raw?.code || '').trim().toLowerCase();
  const key = lbl.toLowerCase();
  if (!lbl && !code) return null;
  if (key === 'space' || key === 'spc' || code === 'space') return 'SPC';
  if (key === 'backspace' || key === 'bksp' || key === 'bspc' || key === 'bs' || code === 'backspace') return 'BKSP';
  if (key === 'enter' || key === 'return' || key === 'ret' || key === 'ent' || code === 'enter') return 'RET';
  if (key === 'escape' || key === 'esc' || code === 'escape') return 'ESC';
  if (key === 'delete' || key === 'del' || code === 'delete') return 'DEL';
  if (key === 'tab' || code === 'tab') return 'TAB';
  if (key.includes('shift') || key === 'shf' || key === 'sft' || key === 'lsft' || key === 'rsft' || code.includes('shift')) return 'SHF';
  if (key.includes('ctrl') || key.includes('control') || key === 'lctl' || key === 'rctl' || code.includes('control')) return 'CTL';
  if (key.includes('alt') || key === 'opt' || key === 'lalt' || key === 'ralt' || code.includes('alt')) return 'ALT';
  if (key.includes('gui') || key.includes('meta') || key.includes('super') || key.includes('cmd') || key === 'lgui' || key === 'rgui' || code.includes('meta')) {
    return 'GUI';
  }
  if (key === 'capslock' || key === 'caps' || code === 'capslock') return 'CAPS';
  const cleaned = lbl.replace(/\s+/g, '').toUpperCase();
  return cleaned ? cleaned.slice(0, 4) : null;
}

function isEncoderKey(k: AtlasKey): boolean {
  if (typeof k.row !== 'string') return false;
  const r = k.row.trim().toLowerCase();
  return r === 'encoder' || r === 'knob' || r === 'rotary';
}

function isThumbKey(k: AtlasKey): boolean {
  if (isEncoderKey(k)) return false;
  const rowLower = typeof k.row === 'string' ? k.row.trim().toLowerCase() : '';
  return (
    typeof k.thumb === 'number' ||
    k.finger?.toLowerCase() === 'thumb' ||
    k.col === -9 ||
    rowLower === 'thumb'
  );
}

function getVisualCenter(item: { x: number; y: number; w: number; h: number; r: number; rx: number; ry: number }): { x: number; y: number } {
  const cx = item.x + item.w / 2;
  const cy = item.y + item.h / 2;
  if (!item.r) return { x: cx, y: cy };
  const rad = (item.r * Math.PI) / 180;
  return {
    x: item.rx + (cx - item.rx) * Math.cos(rad) - (cy - item.ry) * Math.sin(rad),
    y: item.ry + (cx - item.rx) * Math.sin(rad) + (cy - item.ry) * Math.cos(rad),
  };
}

function hasValidAddonPlacement(ad: AtlasAddon | null | undefined): ad is AtlasAddon & {
  placement: { shape: 'circle' | 'rect'; x: number; y: number; w: number; h: number; r?: number; rx?: number; ry?: number };
} {
  const p = ad?.placement;
  return Boolean(
    p &&
      (p.shape === 'circle' || p.shape === 'rect') &&
      typeof p.x === 'number' &&
      typeof p.y === 'number' &&
      typeof p.w === 'number' &&
      typeof p.h === 'number',
  );
}

export function countOptionalAtlasAddons(entry: AtlasBoardEntry): number {
  if (!Array.isArray(entry.addons)) return 0;
  return entry.addons.filter((ad) => ad?.optional === true && hasValidAddonPlacement(ad)).length;
}

export interface ConvertedAtlasBoard {
  def: CustomBoardDef;
  compiled: CompiledBoard;
  alphaSlotCount: number;
  encoderCount: number;
  optionalAddonCount: number;
  fingerOverrideCount: number;
  thumbDefaultCount: number;
  warnings: string[];
}

export function convertAtlasBoard(
  entry: AtlasBoardEntry,
  variantIndex = 0,
  sourceUrl?: string,
  options: ConvertAtlasOptions = {},
): ConvertedAtlasBoard | { error: string } {
  const variants = getAtlasVariants(entry);
  const variant = variants[variantIndex] || variants[0];
  if (!variant || !Array.isArray(variant.keys) || variant.keys.length === 0) {
    return { error: 'This board variant has no key coordinates.' };
  }

  const validIndexed = variant.keys
    .map((k, origIdx) => ({ k, origIdx }))
    .filter(
      ({ k }) =>
        typeof k?.x === 'number' &&
        Number.isFinite(k.x) &&
        typeof k?.y === 'number' &&
        Number.isFinite(k.y),
    );

  // Separate rotary encoders (rendered as circular dial add-ons) from typable keys
  const encoderEntries = validIndexed.filter(({ k }) => isEncoderKey(k));
  const keyEntries = validIndexed.filter(({ k }) => !isEncoderKey(k));
  const rawKeys = keyEntries.map(({ k }) => k);

  if (rawKeys.length < 10) {
    return { error: 'Expected at least 10 valid key coordinates.' };
  }

  // Compute horizontal midpoint for inferring hand when omitted
  let minX = Infinity;
  let maxX = -Infinity;
  for (const k of rawKeys) {
    const w = typeof k.w === 'number' && k.w > 0 ? k.w : 1;
    if (k.x < minX) minX = k.x;
    if (k.x + w > maxX) maxX = k.x + w;
  }
  const midX = (minX + maxX) / 2;

  // Build fallback column indices per hand when col is missing on alpha keys
  const inferCols = new Map<number, number>();
  (['L', 'R'] as Hand[]).forEach((hand) => {
    const xs: number[] = [];
    rawKeys.forEach((k) => {
      const h: Hand = k.hand === 'L' || k.hand === 'R' ? k.hand : k.x + (k.w ?? 1) / 2 < midX ? 'L' : 'R';
      if (h !== hand || isThumbKey(k) || typeof k.col === 'number') return;
      const cx = Math.round((k.x + (k.w ?? 1) / 2) * 2) / 2;
      if (!xs.some((existing) => Math.abs(existing - cx) < 0.45)) xs.push(cx);
    });
    xs.sort((a, b) => (hand === 'L' ? b - a : a - b));
    rawKeys.forEach((k, idx) => {
      const h: Hand = k.hand === 'L' || k.hand === 'R' ? k.hand : k.x + (k.w ?? 1) / 2 < midX ? 'L' : 'R';
      if (h !== hand || isThumbKey(k) || typeof k.col === 'number') return;
      const cx = Math.round((k.x + (k.w ?? 1) / 2) * 2) / 2;
      const colPos = xs.findIndex((existing) => Math.abs(existing - cx) < 0.45);
      if (colPos >= 0) inferCols.set(idx, Math.min(5, colPos));
    });
  });

  const fingerOverrides: Record<number, number> = {};
  const keys: RawKeyTuple[] = rawKeys.map((k, idx) => {
    const w = typeof k.w === 'number' && k.w > 0 ? k.w : 1;
    const h = typeof k.h === 'number' && k.h > 0 ? k.h : 1;
    const r = typeof k.r === 'number' && Number.isFinite(k.r) ? k.r : 0;
    const rx = r && typeof k.rx === 'number' && Number.isFinite(k.rx) ? k.rx : k.x;
    const ry = r && typeof k.ry === 'number' && Number.isFinite(k.ry) ? k.ry : k.y;
    const hand: Hand =
      k.hand === 'L' || k.hand === 'R' ? k.hand : k.x + w / 2 < midX ? 'L' : 'R';
    const isThumb = isThumbKey(k);
    const rowRaw = typeof k.row === 'string' ? k.row.trim().toLowerCase() : '-';
    const row: RowName = isThumb
      ? '-'
      : VALID_ROWS.has(rowRaw as RowName)
        ? (rowRaw as RowName)
        : '-';
    const col: number = isThumb
      ? -9
      : typeof k.col === 'number' && Number.isFinite(k.col)
        ? Math.min(5, Math.max(-1, k.col))
        : (inferCols.get(idx) ?? 0);

    const explicitFinger = mapAtlasFinger(hand, k.finger);
    if (explicitFinger !== null) {
      fingerOverrides[idx] = explicitFinger;
    }

    return [k.x, k.y, w, h, r, rx, ry, hand, row, col] as const;
  });

  const addons: RawAddonTuple[] = [];
  const existingCenters: { x: number; y: number }[] = [];

  let optionalAddonCount = 0;
  if (Array.isArray(entry.addons)) {
    for (const ad of entry.addons) {
      if (!hasValidAddonPlacement(ad)) continue;
      if (ad.optional === true) {
        optionalAddonCount++;
        if (!options.includeOptionalAddons) continue;
      }
      const p = ad.placement;
      const r = typeof p.r === 'number' ? p.r : 0;
      const rx = r && typeof p.rx === 'number' ? p.rx : p.x;
      const ry = r && typeof p.ry === 'number' ? p.ry : p.y;
      existingCenters.push(getVisualCenter({ x: p.x, y: p.y, w: p.w, h: p.h, r, rx, ry }));
      addons.push([p.shape, p.x, p.y, p.w, p.h, r, rx, ry, ad.label || 'Add-on'] as const);
    }
  }

  // Add rotary encoders extracted from geometry keys, skipping duplicates already in entry.addons
  let encoderCount = 0;
  for (const { k } of encoderEntries) {
    const w = typeof k.w === 'number' && k.w > 0 ? k.w : 1;
    const h = typeof k.h === 'number' && k.h > 0 ? k.h : 1;
    const r = typeof k.r === 'number' && Number.isFinite(k.r) ? k.r : 0;
    const rx = r && typeof k.rx === 'number' && Number.isFinite(k.rx) ? k.rx : k.x;
    const ry = r && typeof k.ry === 'number' && Number.isFinite(k.ry) ? k.ry : k.y;
    const center = getVisualCenter({ x: k.x, y: k.y, w, h, r, rx, ry });
    const isDuplicate = existingCenters.some((c) => Math.hypot(c.x - center.x, c.y - center.y) < 0.4);
    if (isDuplicate) continue;
    existingCenters.push(center);
    encoderCount++;
    addons.push(['circle', k.x, k.y, w, h, r, rx, ry, 'Rotary encoder'] as const);
  }

  // Extract default thumb key legends from Atlas defaults (qwerty layer preferred)
  const defaultThumbLabels: Record<number, string> = {};
  if (entry.defaults && typeof entry.defaults === 'object') {
    const variantGroup =
      (variant.id && entry.defaults[variant.id]) ||
      (entry.id && entry.defaults[entry.id]) ||
      Object.values(entry.defaults)[0];
    const defaultLayer =
      variantGroup?.qwerty ||
      (variantGroup ? Object.values(variantGroup)[0] : undefined);
    if (Array.isArray(defaultLayer)) {
      const byOrigIdx = new Map<number, AtlasDefaultKey>();
      for (const item of defaultLayer) {
        if (typeof item?.key === 'number') byOrigIdx.set(item.key, item);
      }
      keyEntries.forEach(({ origIdx }, newIdx) => {
        if (keys[newIdx][9] !== -9) return;
        const legend = normalizeAtlasThumbLegend(byOrigIdx.get(origIdx));
        if (legend) defaultThumbLabels[newIdx] = legend;
      });
    }
  }

  const fingerOverrideCount = Object.keys(fingerOverrides).length;
  const thumbDefaultCount = Object.keys(defaultThumbLabels).length;

  const baseName = getAtlasBoardName(entry);
  const vendor = entry.identity?.vendor?.trim() || undefined;
  const sourceId = slugify(entry.id || baseName);
  const variantId = variant.id ? slugify(variant.id) : undefined;
  const idSuffix =
    variants.length > 1 && variantId && variantId !== sourceId ? `${sourceId}-${variantId}` : sourceId;
  const id = `atlas:${idSuffix}`;

  const label =
    variants.length > 1 && variant.label
      ? `${baseName} · ${variant.label.replace(/\s*\(\d+\s*keys?\)\s*$/i, '')}`
      : vendor
        ? `${baseName} (${vendor})`
        : baseName;

  const shortLabel =
    variants.length > 1 && variantId && variantId !== sourceId
      ? `${baseName} (${rawKeys.length})`
      : baseName;

  const def: CustomBoardDef = {
    id,
    label,
    shortLabel,
    keyCount: rawKeys.length,
    keys,
    addons,
    fingerOverrides: fingerOverrideCount > 0 ? fingerOverrides : undefined,
    defaultThumbLabels: thumbDefaultCount > 0 ? defaultThumbLabels : undefined,
    source: 'atlas',
    sourceId,
    vendor,
    sourceUrl: sourceUrl || `https://atlas.moosylog.workers.dev/#${encodeURIComponent(sourceId)}`,
    variantId,
    variantLabel: variant.label,
    addedAt: Date.now(),
  };

  const compiled = compileBoard(def);
  let alphaSlotCount = 0;
  for (const row of compiled.slots) {
    for (const slot of row) {
      if (slot !== null) alphaSlotCount++;
    }
  }

  const warnings: string[] = [];
  if (entry.identity?.type && entry.identity.type !== 'split') {
    warnings.push(`Atlas lists this board as "${entry.identity.type}" rather than split — hands overlay works best on split boards.`);
  }
  if (alphaSlotCount < 26) {
    warnings.push(`Only ${alphaSlotCount} alpha slots mapped (missing top/home/bottom row tags on some keys).`);
  }

  return {
    def,
    compiled,
    alphaSlotCount,
    encoderCount,
    optionalAddonCount,
    fingerOverrideCount,
    thumbDefaultCount,
    warnings,
  };
}
