---
name: alt-layouts
description: Add full support for 21 ergonomic & alternative keyboard layouts (including thumb-alpha layouts like Aptmak Blue, Enthium, Maltrino, and Maltron), slot-based key remapping, dynamic layout-aware lessons, and SFB/roll/alternation bigram analysis across any split keyboard.
---

# Alternative Keyboard Layouts Integration

Use this guide to support all 21 ergonomic and alternative typing layouts—including outer-pinky and thumb-alpha layouts—on top of any split keyboard geometry (built-in or imported from Atlas).

## 1. Compact Preset Format

Store each layout as a single pipe-delimited string:

```text
id|row0(12)|row1(12)|row2(12)|thumbs(4)
```

- **Rows (`row0` = top, `row1` = home, `row2` = bottom):** 12 whitespace-separated tokens representing left-to-right columns across both halves:

| Token index | `0` | `1` | `2` | `3` | `4` | `5` | `6` | `7` | `8` | `9` | `10` | `11` |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Hand | L | L | L | L | L | L | R | R | R | R | R | R |
| Physical `col` | `5` (outer) | `4` | `3` | `2` | `1` | `0` (inner) | `0` (inner) | `1` | `2` | `3` | `4` | `5` (outer) |

- **Thumbs (`thumbs`):** 4 tokens mapped to inner-to-outer thumb slots `[tl0, tl1, tr0, tr1]`.
- **Special tokens:** `_` = unassigned/empty, `SPC` = Space, `BSPC` = Backspace (display `BKSP`), `ENT` = Enter (display `RET`), `PGUP` = display `PGU`, plus standard mod/nav tags (`TAB`, `ESC`, `SFT`, `SHF`, `CTL`, `ALT`).
- **Thumb-alpha auto-labeling:** Scan `tl*` / `tr*` slots for single ASCII letters (`^[a-zA-Z]$`) and append cues like `(L:E)` or `(R:R)` to the dropdown label automatically.

## 2. All 21 Ready-to-Use Presets

```ts
export const LAYOUT_PRESETS: readonly string[] = [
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
```

Display labels:

```ts
export const LAYOUT_LABELS: Record<string, string> = {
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
```

Key quirks to remember:
- **Thumb-alpha layouts:** `aptmak` (R:`E`), `aptmak-blue` (L:`E`), `enthium_v14` (R:`R`), `enthium_v15` (R:`R`), `maltrino` (L:`E`), `maltron` (L:`E`).
- **Outer-pinky alpha layouts:** `enthium_v14` / `enthium_v15` place `B` (left col 5) and `W` (right col 5) on the outer home row—never assume only columns `1..10` hold letters!
- **Alias normalization:** Normalize `'colemak_dh'` → `'colemak-dh'` and fall back to `'qwerty'` for unknown IDs.
- **Duplicate punctuation:** Dvorak puts `/` on both the top outer pinky and bottom right pinky; always map inner alpha columns first (see Section 3).

## 3. Mapping a Layout onto Any Physical Board

Given a compiled split board (`keys[]` with `hand`, `row`, `col`, `x`, `y`, `w`, `h`, `r`, `rx`, `ry`, `finger`) and optional `defaultThumbLabels`:

1. **Map inner columns first** so duplicate punctuation prefers the main typing grid:
   `const order = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 0, 11];`
2. **Lookup physical key** by `${rowName}:${hand}:${col}`. Skip gracefully if a compact board lacks outer pinky columns (e.g., 3x5 boards).
3. **Assign single printable characters** (`tok.length === 1 && tok !== '_'`) to `charToKey` using lowercase keys, setting `keyLabels` to uppercase.
4. **Map number row** when exactly 10 inner `row === 'num'` keys (`col 0..4` per hand) exist: left `col 4→0`, right `col 0..4` → `'1'..'0'`.
5. **Map thumb cluster strictly:**
   - Filter **strictly** by `k.row === '-' && k.col === -9` (never just `row === '-'`, so custom boards with null/extra rows don't pollute thumb slots).
   - Sort each hand's thumb keys innermost → outermost by rotated center X (with board-specific overrides like Glove80's upper/lower 2×3 arcs).
   - Assign slot IDs `tl0..tlN` and `tr0..trN`.
   - When a thumb slot has a single alpha letter, let it **always claim its character** in `charToKey`.
   - When a layout leaves a thumb slot empty (`!tok || tok === '_'`), fall back to `board.defaultThumbLabels?.[key.idx]` (e.g., from Atlas `defaults`) for display only.
   - If `spaceKeyIdx === null` after mapping (unusual thumb count), fall back to the innermost right thumb (or left thumb) key for `' '`.
6. **Shifted punctuation lookup:** Map shifted symbols back to base keys when highlighting keys or attributing finger stats (`! → 1`, `: → ;`, `" → '`, `< → ,`, `> → .`, `? → /`, `_ → -`, `+ → =`, `{ → [`, `} → ]`, etc.).

## 4. Non-Destructive Drag-and-Drop Slot Overrides

Allow users to customize any layout without mutating built-in presets:

- **Slot IDs:**
  - Main 3×12 grid: `"${row}:${col}"` (e.g. `"1:4"` = home-row left index).
  - Thumb keys: `"tl0"`, `"tl1"`, …, `"tr0"`, `"tr1"`, …
  - Migrate legacy `"t0".."t3"` → `"tl0"`, `"tl1"`, `"tr0"`, `"tr1"` via `normalizeSlotId()`.
- **Storage shape:** `Record<layoutId, Record<slotId, token>>` in `localStorage`.
- **Clean swap logic:** When swapping `slotA` and `slotB`, write the swapped token into the override map **or delete the key** if it now matches the base preset. When the override map is empty, delete the layout entry entirely so `hasCustomKeys` stays accurate.
- Always derive `thumbAlphaLeft` / `thumbAlphaRight` from the **effective** layout (preset + overrides) so lessons, highlights, and finger stats follow user swaps automatically.

## 5. Layout-Aware Progressive Lessons

Define lessons by **physical column indices**, never hardcoded QWERTY letters:

| Lesson | Indices included (across 12-token rows) |
| --- | --- |
| Home row | `row1: [1,2,3,4,7,8,9,10]` + all thumb alphas |
| Index stretch | `row0/1/2: [4,5,6,7]` + all thumb alphas |
| Top arc | `row0: [0..11]`, `row1: [1,2,3,4,7,8,9,10]` + all thumb alphas |
| Bottom curl | `row2: [0..11]`, `row1: [1,2,3,4,7,8,9,10]` + all thumb alphas |
| Hand alternation | All `row0/1/2: [0..11]` + all thumb alphas (filter words strictly alternating `L↔R`) |
| Outer columns | `row0/2: [0,1,2,9,10,11]`, `row1: [0,1,2,3,4,7,8,9,10,11]` + all thumb alphas |
| Full alpha | `a..z` |

When generating drill words:
1. Prefer real English words (length `2..7`, or `3..7` for alternation) made exclusively of the allowed letters.
2. Require at least 6 real word matches; otherwise synthesize balanced 3–5 letter drills from the exact lesson key set (alternating `L`/`R` for the alternation lesson).
3. Avoid repeating the previous word back-to-back.

## 6. Bigram / Ergonomic Transition Classification

Classify consecutive non-space characters `(prevChar, nextChar)` using the active board's `keyMap`:

| Kind | Rule |
| --- | --- |
| `repeat` | `prevKey.idx === nextKey.idx` |
| `alt` | `prevKey.hand !== nextKey.hand` |
| `sfb` | Same hand and `prevKey.finger === nextKey.finger` |
| `scissor` | Adjacent fingers (`abs(f1 - f2) === 1`) and `abs(alphaRow1 - alphaRow2) >= 2` |
| `roll-in` | Same hand, different finger, moving inward (`L: next > prev`, `R: next < prev`) |
| `roll-out` | Same hand, different finger, moving outward |

Use this to:
- Draw live transition arcs on the visual split keyboard.
- Weight adaptive drills toward slow or error-prone SFBs and scissors.
- Seed bigram drills with `getLayoutSfbs(keyMap)` when a user has no history yet on that layout.

## 7. Stats Isolation

Scope key heatmaps, bigram timings, personal bests, lesson stars, and warm-up baselines by **`${boardId}:${layoutId}`** so switching between e.g. `Glove80 · QWERTY` and `Corne 3x5 · Enthium v15` never mixes metrics or ruins adaptive drills. Offer a view switcher (`This setup` | `Layout` | `All`) in stats while keeping daily streaks global.

## 8. Verification Checklist

1. Confirm all 21 presets parse to exactly 12 tokens per row and 4 thumb tokens.
2. Verify thumb-alpha layouts (`aptmak`, `aptmak-blue`, `enthium_v14`, `enthium_v15`, `maltrino`, `maltron`) assign their thumb letter in `charToKey` and include it in every lesson.
3. Verify outer-pinky letters (`enthium_v14`/`v15` `B` & `W`) are reachable on 6-column boards and included in `hand-flow` / `pinky-ring` lessons.
4. Verify drag-and-drop swapping two keys updates `charToKey`, lessons, and SFB detection immediately, and swapping back removes the override entry.
5. Verify switching layouts keeps each `(boardId, layoutId)` stats bucket isolated.
