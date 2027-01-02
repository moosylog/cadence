---
name: atlas-integration
description: Add local-first custom keyboard import, live Atlas API browsing, rich geometry conversion (encoders, finger hints, optional add-ons, thumb defaults), and two-way deep links (?atlas=<id> / #add=<id>) using atlas.moosylog.workers.dev.
---

# Atlas Keyboard Integration

Use this guide to let users browse, import, rename, share, and persist any keyboard from **Atlas** (`https://atlas.moosylog.workers.dev`) in a client-side web app with zero network requests during normal startup or typing.

## 1. Live Atlas API Endpoints

Atlas exposes public, CORS-enabled, read-only JSON endpoints:

| Purpose | Endpoint | Response shape |
| --- | --- | --- |
| Full directory index | `GET https://atlas.moosylog.workers.dev/api/boards.json` | `{ datasetVersion, schemaVersion, boards: AtlasIndexEntry[] }` |
| Single board definition | `GET https://atlas.moosylog.workers.dev/api/boards/<id>.json` | Full `AtlasBoardEntry` object (returns `404` JSON on unknown IDs) |
| Web board page | `https://atlas.moosylog.workers.dev/#<id>` | Human-readable Atlas page (`Export → Copy API JSON link` copies the `/api/boards/<id>.json` URL) |

Verified response headers on `/api/*`:
- `access-control-allow-origin: *`
- `access-control-allow-methods: GET, HEAD, OPTIONS`
- `content-type: application/json; charset=utf-8`
- `cache-control: public, max-age=300`

> **CLI testing tip:** Cloudflare may reject default `Python-urllib` user-agents with `403`. Test with `curl` or browser `fetch()`.

### Directory Index Entry (`AtlasIndexEntry`)

```ts
export interface AtlasIndexEntry {
  id: string;
  identity?: {
    name?: string;
    vendor?: string;
    type?: string; // e.g. 'split' | 'monoblock' | 'macropad' | 'numpad'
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
```

### Board Entry (`AtlasBoardEntry`)

```ts
export interface AtlasKey {
  x: number;
  y: number;
  w?: number;
  h?: number;
  r?: number;
  rx?: number;
  ry?: number;
  hand?: string; // 'L' | 'R'
  row?: string | null; // 'fn' | 'num' | 'top' | 'home' | 'bottom' | 'extra' | 'thumb' | 'encoder' | ...
  col?: number | null; // 5=outer pinky .. 0=inner index, -9=thumb, -1=inner button
  thumb?: number | null;
  finger?: string | null; // 'pinky' | 'ring' | 'middle' | 'index' | 'thumb'
}

export interface AtlasAddon {
  id?: string;
  label?: string;
  optional?: boolean;
  placement?: {
    shape?: string; // 'circle' | 'rect'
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
  key?: number; // original index into variant.keys[]
  label?: string;
  code?: string;
}

export interface AtlasBoardEntry {
  schemaVersion?: number;
  id?: string;
  identity?: { name?: string; vendor?: string; type?: string; revision?: string };
  summary?: { keys?: number; formFactor?: string };
  addons?: AtlasAddon[] | null;
  geometry?: {
    defaultVariant?: string;
    variants?: { id?: string; label?: string; keys?: AtlasKey[] }[];
  } | null;
  defaults?: Record<string, Record<string, AtlasDefaultKey[]>> | null;
  // Simplified direct format fallback
  label?: string;
  keys?: AtlasKey[];
}
```

## 2. Architecture & Data Flow

Keep the integration strictly **local-first**:

1. **No Atlas calls on startup.** Saved custom boards live completely in `localStorage` (full geometry, add-ons, finger overrides, default thumb labels, `sourceId`, `sourceUrl`, `addedAt`).
2. **Lazy directory fetch.** Fetch `/api/boards.json` only when the user opens the **More keyboards…** modal, and cache the parsed array in module memory for the session.
3. **On-demand board fetch.** Fetch `/api/boards/<id>.json` only when the user clicks a board in the directory, pastes an Atlas link/ID, or follows a deep link to an unsaved board.
4. **JSON paste / file upload fallback.** Always accept pasted single-board JSON, array packs `[...]`, `{ boards: [...] }`, and uploaded `.json` files so offline or custom boards still work.

## 3. URL Parsing & Automatic API Routing

Accept all of these inputs and normalize every Atlas board reference to `https://atlas.moosylog.workers.dev/api/boards/<id>.json`:

- Bare slug: `3w6`, `allium58`, `kinesis-mwave`
- Atlas page URL: `https://atlas.moosylog.workers.dev/#3w6`
- Atlas filtered page URL: `https://atlas.moosylog.workers.dev/?q=kine#kinesis-mwave`
- Atlas API link: `https://atlas.moosylog.workers.dev/api/boards/3w6.json`
- App deep link: `https://<your-app>/?atlas=3w6` or `https://<your-app>/#add=3w6`

Extraction rules:
1. If input matches `/^[a-z0-9][a-z0-9_-]{0,63}$/i`, treat it as a bare Atlas board ID.
2. Parse with `new URL(input)` (only allow `http:` / `https:`).
3. Extract candidate ID in priority order:
   - API path: `/^\/(?:api\/)?boards\/([a-z0-9][a-z0-9_-]{0,63})\.json$/i`
   - Hash fragment: `/^(?:(?:add|atlas)[=/])?([a-z0-9][a-z0-9_-]{0,63})$/i`
   - Query param: `?atlas=<id>` or `?board=<id>`
4. When `hostname.includes('atlas.moosylog')` and a `boardId` is extracted, fetch `https://atlas.moosylog.workers.dev/api/boards/${encodeURIComponent(boardId)}.json` instead of the HTML page.
5. On `404`, return a clear `"Board \"<id>\" was not found in Atlas."` error.

## 4. Two-Way Deep Links (`?atlas=<id>` and `#add=<id>`)

On app mount, check `window.location.search` and `window.location.hash`:
- Query: `?atlas=<id|url>`
- Hash: `#add=<id>` or `#atlas=<id>` (or `#/add/<id>`)

Resolution order:
1. **Already saved locally** (match `sourceId` or `atlas:<id>`) → switch to it immediately, show a toast, and clear the URL param.
2. **Matches a built-in board ID** → switch to it immediately, show a toast, and clear the URL param.
3. **Not yet local** → fetch `/api/boards/<id>.json`:
   - On success: convert, save locally, select it immediately, toast, and clear the URL param.
   - On failure: open the importer modal pre-filled with the board URL, error message, and an **Open in Atlas** link, then clear the URL param.

> **React StrictMode guard:** Store the in-flight `fetchAtlasFromUrl(...)` promise in a `useRef` so StrictMode's double-mount reuses the same request instead of dropping the result or double-fetching.

Always clean deep-link parameters with `window.history.replaceState(...)` so page refreshes do not re-trigger the import flow.

Generate outgoing links for saved custom boards:
- **Open in Atlas:** `https://atlas.moosylog.workers.dev/#${encodeURIComponent(sourceId)}`
- **Copy app deep link:** `${window.location.origin}${window.location.pathname}?atlas=${encodeURIComponent(sourceId)}`

## 5. Geometry Conversion & Edge-Case Rules

When converting an `AtlasBoardEntry` variant into your app's internal board format:

1. **Encoders → circular add-ons (not typing keys):**
   - Detect keys where `row?.trim().toLowerCase()` is `'encoder' | 'knob' | 'rotary'`.
   - Exclude them from typable `keys[]` and `keyCount`.
   - Convert them into circular add-ons (`['circle', x, y, w, h, r, rx, ry, 'Rotary encoder']`).
   - Deduplicate against existing `entry.addons` by comparing rotated visual center coordinates; skip if distance `< 0.4u`.
2. **Thumb classification:**
   - `isThumb = !isEncoder && (typeof k.thumb === 'number' || k.finger?.toLowerCase() === 'thumb' || k.col === -9 || k.row?.trim().toLowerCase() === 'thumb')`.
   - Normalize thumb keys to `row: '-'`, `col: -9`.
   - In your layout mapper, filter thumb slots strictly by **`row === '-' && col === -9`** (never just `row === '-'`), so non-thumb keys with missing/null row tags are never misclassified as thumbs.
3. **Hand & column fallbacks:**
   - If `hand` is omitted, infer `'L'` / `'R'` from the key center relative to the board's horizontal midpoint.
   - If `col` is omitted on non-thumb keys, cluster distinct rounded X centers per hand (innermost `0` → outermost `5`).
4. **Explicit finger hints:**
   - Map `finger` (`'pinky' | 'ring' | 'middle' | 'index' | 'thumb'`) + `hand` directly to your finger index override table (indexed by post-encoder key index).
5. **Optional add-ons:**
   - Count `entry.addons` items where `optional === true` and `placement` has numeric `x, y, w, h` and `shape` in `'circle' | 'rect'`.
   - Exclude optional add-ons by default and expose an **Include optional add-ons (N)** toggle that live-updates the preview.
6. **Default thumb legends:**
   - Read `entry.defaults[variantId || boardId || firstKey].qwerty` (falling back to the first layer).
   - Map `item.key` (original index in `variant.keys[]`) to the filtered key index so removing encoders does not shift thumb indices.
   - Normalize legends compactly (`SPC`, `BKSP`, `RET`, `ESC`, `DEL`, `TAB`, `SHF`, `CTL`, `ALT`, `GUI`, `CAPS`, or up to 4 uppercased chars).
   - Only display these legends when the active typing layout leaves a thumb slot unassigned (`!tok || tok === '_'`), preserving layout overrides and drag-and-drop swaps.
7. **Bounds calculation:**
   - Expand SVG viewBox bounds across **both** rotated key corners and add-ons so encoders and displays are never clipped.
8. **Gentle warnings:**
   - Surface non-blocking notes when `identity.type !== 'split'` (e.g., `monoblock`) or when fewer than 26 alpha slots mapped.

## 6. Stable IDs, Renaming & Scoped Stats

- Compute deterministic IDs:
  - Single-variant board or default variant matching board ID: `atlas:${sourceId}`
  - Non-default multi-variant board: `atlas:${sourceId}-${variantId}`
- Persist `label` and `shortLabel` separately from `id`.
- Renaming a saved board updates only `label` and `shortLabel` in `localStorage` so scoped stats, personal bests, and heatmaps keyed by `boardId` remain intact.
- When removing the currently active custom board, fall back to a built-in default board.

## 7. Recommended UI & Modal Structure

- **Board dropdown:** Group options into `Built-in`, `Custom`, and a final **`More keyboards…`** action that opens the modal.
- **Add Board modal sections:**
  1. **Atlas URL, API JSON link, or board ID** input + **Load** button (`type="text"` so bare slugs work).
  2. **Browse Atlas** live directory: `Split` / `All` toggle (default `Split`), search input matching `name`, `id`, `vendor`, and `aliases`, capped display list (e.g. 60), per-row spinner while loading.
  3. **Paste JSON / Upload `.json` file** fallback (+ **Browse Atlas** external link).
  4. **Multi-board pack picker** (shown when pasted JSON contains >1 board).
  5. **Live preview:** Editable board display name, key/alpha/encoder/finger-map/thumb-default summary, variant switcher, optional add-ons checkbox, finger-colored SVG preview, warnings.
  6. **Saved custom boards list:** Select, **Copy deep link**, **Open in Atlas**, inline **Rename** (Escape cancels rename without closing the modal), and **Remove**.
- **Privacy / clean cache:** Include the custom boards `localStorage` key in any "Clear local cache" action.

## 8. Verification Checklist

1. **URL parser checks:** Confirm bare slug (`3w6`), page hash (`#allium58`), query+hash (`?q=kine#kinesis-mwave`), and API link (`/api/boards/3w6.json`) all resolve to `/api/boards/<id>.json`.
2. **Live board checks:**
   - `3w6` → 36 keys, 30 alpha slots, 6 thumb defaults, 0 warnings.
   - `allium58` → 58 keys, 30 alpha slots, 8 thumb defaults, 0 warnings.
   - `kinesis-mwave` → 85 keys, 30 alpha slots, 2 thumb defaults, 1 `monoblock` warning.
3. **Edge-case unit check:** Board with a duplicate encoder in both `keys` (`row: 'encoder'`) and `addons`, a `row: 'knob'` entry, a `row: null, col: 5` extra key, and explicit `row: 'thumb'` keys. Confirm encoders are deduplicated, excluded from `keyCount`, and the `row: null` key is not mapped as a thumb slot.
4. **Offline / startup check:** Confirm zero requests go to `atlas.moosylog.workers.dev` on initial load with a saved custom board.
5. **Build & types:** Confirm `tsc --noEmit` and production build pass with zero errors.
