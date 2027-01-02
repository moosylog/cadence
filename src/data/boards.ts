// Split keyboard geometry for 7 popular ergonomic split keyboards
// Sources: moosylog/cortex (Glove80, Go60, Voyager, Orca Echo, Corne 3x5)
//          qmk/qmk_firmware (Lily58, Moonlander)
// Tuple: [x, y, w, h, rotDeg, pivotX, pivotY, hand, row, col]
// col: 5=outer pinky, 4=pinky, 3=ring, 2=middle, 1=index, 0=inner index, -9=thumb, -1=inner button
// Addon: [shape, x, y, w, h, rotDeg, pivotX, pivotY, label]

export type Hand = "L" | "R";
export type RowName = "fn" | "num" | "top" | "home" | "bottom" | "extra" | "-";
export type BuiltInBoardId =
  | "glove80"
  | "go60"
  | "voyager"
  | "orca-echo"
  | "corne5"
  | "lily58"
  | "moonlander";

export type BoardId = BuiltInBoardId | (string & {});

export type RawKeyTuple = readonly [
  number, number, number, number, number, number, number, Hand, RowName, number
];

export type RawAddonTuple = readonly [
  "circle" | "rect", number, number, number, number, number, number, number, string
];

export interface RawBoardDef {
  id: BoardId;
  label: string;
  shortLabel?: string;
  keyCount: number;
  keys: readonly RawKeyTuple[];
  addons: readonly RawAddonTuple[];
  /** Optional explicit finger index (0..8) override keyed by physical key index */
  fingerOverrides?: Record<number, number>;
  /** Optional default thumb legend from Atlas defaults keyed by physical key index */
  defaultThumbLabels?: Record<number, string>;
}

export interface BoardKey {
  idx: number;
  x: number;
  y: number;
  w: number;
  h: number;
  r: number;
  rx: number;
  ry: number;
  hand: Hand;
  row: RowName;
  col: number;
  /** 0..9 logical alpha slot column if part of the 3x10 grid, otherwise -1 */
  alphaCol: number;
  /** 0=top, 1=home, 2=bottom if part of the 3x10 grid, otherwise -1 */
  alphaRow: number;
  /** 0=L pinky, 1=L ring, 2=L middle, 3=L index, 4=R index, 5=R middle, 6=R ring, 7=R pinky, 8=Thumb */
  finger: number;
  /** Visual column color index (maps cleanly across left & right columns + thumb) */
  zoneId: string;
}

export interface BoardAddon {
  shape: "circle" | "rect";
  x: number;
  y: number;
  w: number;
  h: number;
  r: number;
  rx: number;
  ry: number;
  label: string;
}

export interface CompiledBoard {
  id: BoardId;
  label: string;
  shortLabel: string;
  keyCount: number;
  keys: BoardKey[];
  addons: BoardAddon[];
  bounds: [number, number, number, number];
  /** char lookup helper: 3 rows x 10 cols -> key index */
  slots: (number | null)[][];
  /** Optional default thumb legends imported from Atlas keyed by physical key index */
  defaultThumbLabels?: Record<number, string>;
}

const SHORT_LABELS: Record<BuiltInBoardId, string> = {
  glove80: "Glove80",
  go60: "Go60",
  voyager: "Voyager",
  "orca-echo": "Orca Echo",
  corne5: "Corne 3x5",
  lily58: "Lily58",
  moonlander: "Moonlander",
};

const ALPHA_ROWS: readonly RowName[] = ["top", "home", "bottom"];

/** Map physical (hand, col) to finger index 0..8 */
export function getFingerIndex(hand: Hand, col: number): number {
  if (col === -9) return 8; // Thumb
  if (col === -1) return hand === "L" ? 3 : 4; // Inner index button
  if (hand === "L") {
    if (col >= 4) return 0; // Left pinky (cols 4 & 5)
    if (col === 3) return 1; // Left ring
    if (col === 2) return 2; // Left middle
    return 3; // Left index (cols 1 & 0)
  }
  // Right hand
  if (col >= 4) return 7; // Right pinky (cols 4 & 5)
  if (col === 3) return 6; // Right ring
  if (col === 2) return 5; // Right middle
  return 4; // Right index (cols 1 & 0)
}

export const RAW_BOARDS: readonly RawBoardDef[] = [
  {
    id: "glove80",
    label: "Glove80 (MoErgo)",
    keyCount: 80,
    keys: [
      [0,0.5,1,1,0,0,0,"L","fn",5],
      [1,0.5,1,1,0,0,0,"L","fn",4],
      [2,0,1,1,0,0,0,"L","fn",3],
      [3,0,1,1,0,0,0,"L","fn",2],
      [4,0,1,1,0,0,0,"L","fn",1],
      [13,0,1,1,0,0,0,"R","fn",1],
      [14,0,1,1,0,0,0,"R","fn",2],
      [15,0,1,1,0,0,0,"R","fn",3],
      [16,0.5,1,1,0,0,0,"R","fn",4],
      [17,0.5,1,1,0,0,0,"R","fn",5],
      [0,1.5,1,1,0,0,0,"L","num",5],
      [1,1.5,1,1,0,0,0,"L","num",4],
      [2,1,1,1,0,0,0,"L","num",3],
      [3,1,1,1,0,0,0,"L","num",2],
      [4,1,1,1,0,0,0,"L","num",1],
      [5,1,1,1,0,0,0,"L","num",0],
      [12,1,1,1,0,0,0,"R","num",0],
      [13,1,1,1,0,0,0,"R","num",1],
      [14,1,1,1,0,0,0,"R","num",2],
      [15,1,1,1,0,0,0,"R","num",3],
      [16,1.5,1,1,0,0,0,"R","num",4],
      [17,1.5,1,1,0,0,0,"R","num",5],
      [0,2.5,1,1,0,0,0,"L","top",5],
      [1,2.5,1,1,0,0,0,"L","top",4],
      [2,2,1,1,0,0,0,"L","top",3],
      [3,2,1,1,0,0,0,"L","top",2],
      [4,2,1,1,0,0,0,"L","top",1],
      [5,2,1,1,0,0,0,"L","top",0],
      [12,2,1,1,0,0,0,"R","top",0],
      [13,2,1,1,0,0,0,"R","top",1],
      [14,2,1,1,0,0,0,"R","top",2],
      [15,2,1,1,0,0,0,"R","top",3],
      [16,2.5,1,1,0,0,0,"R","top",4],
      [17,2.5,1,1,0,0,0,"R","top",5],
      [0,3.5,1,1,0,0,0,"L","home",5],
      [1,3.5,1,1,0,0,0,"L","home",4],
      [2,3,1,1,0,0,0,"L","home",3],
      [3,3,1,1,0,0,0,"L","home",2],
      [4,3,1,1,0,0,0,"L","home",1],
      [5,3,1,1,0,0,0,"L","home",0],
      [12,3,1,1,0,0,0,"R","home",0],
      [13,3,1,1,0,0,0,"R","home",1],
      [14,3,1,1,0,0,0,"R","home",2],
      [15,3,1,1,0,0,0,"R","home",3],
      [16,3.5,1,1,0,0,0,"R","home",4],
      [17,3.5,1,1,0,0,0,"R","home",5],
      [0,4.5,1,1,0,0,0,"L","bottom",5],
      [1,4.5,1,1,0,0,0,"L","bottom",4],
      [2,4,1,1,0,0,0,"L","bottom",3],
      [3,4,1,1,0,0,0,"L","bottom",2],
      [4,4,1,1,0,0,0,"L","bottom",1],
      [5,4,1,1,0,0,0,"L","bottom",0],
      [6.4,4,1,1,20,4,4,"L","-",-9],
      [7.8,3.3,1,1,30,4,3.3,"L","-",-9],
      [10.1,1.5,1,1,45,4,1.5,"L","-",-9],
      [6.9,1.5,1,1,-45,14,1.5,"R","-",-9],
      [9.2,3.3,1,1,-30,14,3.3,"R","-",-9],
      [10.6,4,1,1,-20,14,4,"R","-",-9],
      [12,4,1,1,0,0,0,"R","bottom",0],
      [13,4,1,1,0,0,0,"R","bottom",1],
      [14,4,1,1,0,0,0,"R","bottom",2],
      [15,4,1,1,0,0,0,"R","bottom",3],
      [16,4.5,1,1,0,0,0,"R","bottom",4],
      [17,4.5,1,1,0,0,0,"R","bottom",5],
      [0,5.5,1,1,0,0,0,"L","extra",5],
      [1,5.5,1,1,0,0,0,"L","extra",4],
      [2,5,1,1,0,0,0,"L","extra",3],
      [3,5,1,1,0,0,0,"L","extra",2],
      [4,5,1,1,0,0,0,"L","extra",1],
      [5.3,5.4,1,1,15,4,5.4,"L","-",-9],
      [6.6,5,1,1,25,4,5,"L","-",-9],
      [9,3.2,1,1,45,4,3.2,"L","-",-9],
      [8,3.2,1,1,-45,14,3.2,"R","-",-9],
      [10.4,5,1,1,-25,14,5,"R","-",-9],
      [11.7,5.4,1,1,-15,14,5.4,"R","-",-9],
      [13,5,1,1,0,0,0,"R","extra",1],
      [14,5,1,1,0,0,0,"R","extra",2],
      [15,5,1,1,0,0,0,"R","extra",3],
      [16,5.5,1,1,0,0,0,"R","extra",4],
      [17,5.5,1,1,0,0,0,"R","extra",5]
    ],
    addons: [],
  },
  {
    id: "go60",
    label: "Go60 (MoErgo)",
    keyCount: 60,
    keys: [
      [0,0.82,1,1,0,0,0,"L","num",5],
      [1.07,0.82,1,1,0,0,0,"L","num",4],
      [2.18,0.18,1,1,0,0,0,"L","num",3],
      [3.29,0,1,1,0,0,0,"L","num",2],
      [4.43,0.17,1,1,0,0,0,"L","num",1],
      [5.49,0.26,1,1,0,0,0,"L","num",0],
      [13.47,0.26,1,1,0,0,0,"R","num",0],
      [14.53,0.17,1,1,0,0,0,"R","num",1],
      [15.67,0,1,1,0,0,0,"R","num",2],
      [16.78,0.18,1,1,0,0,0,"R","num",3],
      [17.89,0.82,1,1,0,0,0,"R","num",4],
      [18.96,0.82,1,1,0,0,0,"R","num",5],
      [0,1.82,1,1,0,0,0,"L","top",5],
      [1.07,1.82,1,1,0,0,0,"L","top",4],
      [2.18,1.18,1,1,0,0,0,"L","top",3],
      [3.29,1,1,1,0,0,0,"L","top",2],
      [4.43,1.17,1,1,0,0,0,"L","top",1],
      [5.49,1.26,1,1,0,0,0,"L","top",0],
      [13.47,1.26,1,1,0,0,0,"R","top",0],
      [14.53,1.17,1,1,0,0,0,"R","top",1],
      [15.67,1,1,1,0,0,0,"R","top",2],
      [16.78,1.18,1,1,0,0,0,"R","top",3],
      [17.89,1.82,1,1,0,0,0,"R","top",4],
      [18.96,1.82,1,1,0,0,0,"R","top",5],
      [0,2.82,1,1,0,0,0,"L","home",5],
      [1.07,2.82,1,1,0,0,0,"L","home",4],
      [2.18,2.18,1,1,0,0,0,"L","home",3],
      [3.29,2,1,1,0,0,0,"L","home",2],
      [4.43,2.17,1,1,0,0,0,"L","home",1],
      [5.49,2.26,1,1,0,0,0,"L","home",0],
      [13.47,2.26,1,1,0,0,0,"R","home",0],
      [14.53,2.17,1,1,0,0,0,"R","home",1],
      [15.67,2,1,1,0,0,0,"R","home",2],
      [16.78,2.18,1,1,0,0,0,"R","home",3],
      [17.89,2.82,1,1,0,0,0,"R","home",4],
      [18.96,2.82,1,1,0,0,0,"R","home",5],
      [0,3.82,1,1,0,0,0,"L","bottom",5],
      [1.07,3.82,1,1,0,0,0,"L","bottom",4],
      [2.18,3.18,1,1,0,0,0,"L","bottom",3],
      [3.29,3,1,1,0,0,0,"L","bottom",2],
      [4.43,3.17,1,1,0,0,0,"L","bottom",1],
      [5.49,3.26,1,1,0,0,0,"L","bottom",0],
      [13.47,3.26,1,1,0,0,0,"R","bottom",0],
      [14.53,3.17,1,1,0,0,0,"R","bottom",1],
      [15.67,3,1,1,0,0,0,"R","bottom",2],
      [16.78,3.18,1,1,0,0,0,"R","bottom",3],
      [17.89,3.82,1,1,0,0,0,"R","bottom",4],
      [18.96,3.82,1,1,0,0,0,"R","bottom",5],
      [2.18,4.18,1,1,0,0,0,"L","extra",3],
      [3.29,4,1,1,0,0,0,"L","extra",2],
      [4.43,4.17,1,1,0,0,0,"L","extra",1],
      [14.53,4.17,1,1,0,0,0,"R","extra",1],
      [15.67,4,1,1,0,0,0,"R","extra",2],
      [16.78,4.18,1,1,0,0,0,"R","extra",3],
      [5.58,4.42,1,1,14,6.08,4.92,"L","-",-9],
      [6.65,4.82,1,1,29,7.15,5.32,"L","-",-9],
      [7.56,5.47,1,1,43,8.06,5.97,"L","-",-9],
      [11.4,5.47,1,1,-43,11.9,5.97,"R","-",-9],
      [12.31,4.82,1,1,-29,12.81,5.32,"R","-",-9],
      [13.38,4.42,1,1,-14,13.88,4.92,"R","-",-9]
    ],
    addons: [
      ["circle",6.89,1.84,2.74,2.74,0,0,0,"Left Touchpad"],
      ["circle",10.33,1.84,2.74,2.74,0,0,0,"Right Touchpad"]
    ],
  },
  {
    id: "voyager",
    label: "Voyager (ZSA)",
    keyCount: 52,
    keys: [
      [0,0.8,1,1,0,0,0,"L","num",5],
      [1,0.8,1,1,0,0,0,"L","num",4],
      [2,0.6,1,1,0,0,0,"L","num",3],
      [3,0.4,1,1,0,0,0,"L","num",2],
      [4,0.7,1,1,0,0,0,"L","num",1],
      [5,0.9,1,1,0,0,0,"L","num",0],
      [9.5,0.9,1,1,0,0,0,"R","num",0],
      [10.5,0.7,1,1,0,0,0,"R","num",1],
      [11.5,0.4,1,1,0,0,0,"R","num",2],
      [12.5,0.6,1,1,0,0,0,"R","num",3],
      [13.5,0.8,1,1,0,0,0,"R","num",4],
      [14.5,0.8,1,1,0,0,0,"R","num",5],
      [0,1.8,1,1,0,0,0,"L","top",5],
      [1,1.8,1,1,0,0,0,"L","top",4],
      [2,1.6,1,1,0,0,0,"L","top",3],
      [3,1.4,1,1,0,0,0,"L","top",2],
      [4,1.7,1,1,0,0,0,"L","top",1],
      [5,1.9,1,1,0,0,0,"L","top",0],
      [9.5,1.9,1,1,0,0,0,"R","top",0],
      [10.5,1.7,1,1,0,0,0,"R","top",1],
      [11.5,1.4,1,1,0,0,0,"R","top",2],
      [12.5,1.6,1,1,0,0,0,"R","top",3],
      [13.5,1.8,1,1,0,0,0,"R","top",4],
      [14.5,1.8,1,1,0,0,0,"R","top",5],
      [0,2.8,1,1,0,0,0,"L","home",5],
      [1,2.8,1,1,0,0,0,"L","home",4],
      [2,2.6,1,1,0,0,0,"L","home",3],
      [3,2.4,1,1,0,0,0,"L","home",2],
      [4,2.7,1,1,0,0,0,"L","home",1],
      [5,2.9,1,1,0,0,0,"L","home",0],
      [9.5,2.9,1,1,0,0,0,"R","home",0],
      [10.5,2.7,1,1,0,0,0,"R","home",1],
      [11.5,2.4,1,1,0,0,0,"R","home",2],
      [12.5,2.6,1,1,0,0,0,"R","home",3],
      [13.5,2.8,1,1,0,0,0,"R","home",4],
      [14.5,2.8,1,1,0,0,0,"R","home",5],
      [0,3.8,1,1,0,0,0,"L","bottom",5],
      [1,3.8,1,1,0,0,0,"L","bottom",4],
      [2,3.6,1,1,0,0,0,"L","bottom",3],
      [3,3.4,1,1,0,0,0,"L","bottom",2],
      [4,3.7,1,1,0,0,0,"L","bottom",1],
      [5,3.9,1,1,0,0,0,"L","bottom",0],
      [9.5,3.9,1,1,0,0,0,"R","bottom",0],
      [10.5,3.7,1,1,0,0,0,"R","bottom",1],
      [11.5,3.4,1,1,0,0,0,"R","bottom",2],
      [12.5,3.6,1,1,0,0,0,"R","bottom",3],
      [13.5,3.8,1,1,0,0,0,"R","bottom",4],
      [14.5,3.8,1,1,0,0,0,"R","bottom",5],
      [3.3,4.3,1,1,30,3.2,8.4,"L","-",-9],
      [3.3,4.3,1,1.4,30,2.5,10.2,"L","-",-9],
      [11.2,4.3,1,1.4,-30,13,10.2,"R","-",-9],
      [11.2,4.3,1,1,-30,12.3,8.4,"R","-",-9]
    ],
    addons: [],
  },
  {
    id: "orca-echo",
    label: "Orca Echo (Keychron)",
    keyCount: 49,
    keys: [
      [0,0.375,1,1,0,0,0,"L","top",5],
      [1,0.375,1,1,0,0,0,"L","top",4],
      [2,0.125,1,1,0,0,0,"L","top",3],
      [3,0,1,1,0,0,0,"L","top",2],
      [4,0.125,1,1,0,0,0,"L","top",1],
      [5,0.25,1,1,0,0,0,"L","top",0],
      [10.5,0.25,1,1,0,0,0,"R","top",0],
      [11.5,0.125,1,1,0,0,0,"R","top",1],
      [12.5,0,1,1,0,0,0,"R","top",2],
      [13.5,0.125,1,1,0,0,0,"R","top",3],
      [14.5,0.375,1,1,0,0,0,"R","top",4],
      [15.5,0.375,1,1,0,0,0,"R","top",5],
      [0,1.375,1,1,0,0,0,"L","home",5],
      [1,1.375,1,1,0,0,0,"L","home",4],
      [2,1.125,1,1,0,0,0,"L","home",3],
      [3,1,1,1,0,0,0,"L","home",2],
      [4,1.125,1,1,0,0,0,"L","home",1],
      [5,1.25,1,1,0,0,0,"L","home",0],
      [10.5,1.25,1,1,0,0,0,"R","home",0],
      [11.5,1.125,1,1,0,0,0,"R","home",1],
      [12.5,1,1,1,0,0,0,"R","home",2],
      [13.5,1.125,1,1,0,0,0,"R","home",3],
      [14.5,1.375,1,1,0,0,0,"R","home",4],
      [15.5,1.375,1,1,0,0,0,"R","home",5],
      [0,2.375,1,1,0,0,0,"L","bottom",5],
      [1,2.375,1,1,0,0,0,"L","bottom",4],
      [2,2.125,1,1,0,0,0,"L","bottom",3],
      [3,2,1,1,0,0,0,"L","bottom",2],
      [4,2.125,1,1,0,0,0,"L","bottom",1],
      [5,2.25,1,1,0,0,0,"L","bottom",0],
      [6,2.5,1,1,0,0,0,"L","bottom",-1],
      [9.5,2.5,1,1,0,0,0,"R","bottom",-1],
      [10.5,2.25,1,1,0,0,0,"R","bottom",0],
      [11.5,2.125,1,1,0,0,0,"R","bottom",1],
      [12.5,2,1,1,0,0,0,"R","bottom",2],
      [13.5,2.125,1,1,0,0,0,"R","bottom",3],
      [14.5,2.375,1,1,0,0,0,"R","bottom",4],
      [15.5,2.375,1,1,0,0,0,"R","bottom",5],
      [0,3.375,1,1,0,0,0,"L","extra",5],
      [1,3.375,1,1,0,0,0,"L","extra",4],
      [2,3.125,1,1,0,0,0,"L","extra",3],
      [3,3.125,1,1,0,0,0,"L","-",-9],
      [4,3.25,1,1,0,0,0,"L","-",-9],
      [5.2,3.6,1,1,25,5.2,3.6,"L","-",-9],
      [11.5,3.125,1,1,0,0,0,"R","-",-9],
      [12.5,3.125,1,1,0,0,0,"R","-",-9],
      [13.5,3.375,1,1,0,0,0,"R","extra",3],
      [14.5,3.375,1,1,0,0,0,"R","extra",4],
      [15.5,3.375,1,1,0,0,0,"R","extra",5]
    ],
    addons: [
      ["rect",6.1,0.25,0.8,2.1,0,0,0,"Left scroll pad"],
      ["rect",9.6,0.25,0.8,2.1,0,0,0,"Right scroll pad"],
      ["rect",6.2,4.177,0.6,1.1,25,6.2,4.177,"Left thumb wheel"],
      ["circle",9.95,3.6,1.4,1.4,0,0,0,"Right thumb trackball"]
    ],
  },
  {
    id: "corne5",
    label: "Corne 3x5 (36-key)",
    keyCount: 36,
    keys: [
      [0,0.37,1,1,0,0,0,"L","top",4],
      [1,0.12,1,1,0,0,0,"L","top",3],
      [2,0,1,1,0,0,0,"L","top",2],
      [3,0.12,1,1,0,0,0,"L","top",1],
      [4,0.24,1,1,0,0,0,"L","top",0],
      [7,0.24,1,1,0,0,0,"R","top",0],
      [8,0.12,1,1,0,0,0,"R","top",1],
      [9,0,1,1,0,0,0,"R","top",2],
      [10,0.12,1,1,0,0,0,"R","top",3],
      [11,0.37,1,1,0,0,0,"R","top",4],
      [0,1.37,1,1,0,0,0,"L","home",4],
      [1,1.12,1,1,0,0,0,"L","home",3],
      [2,1,1,1,0,0,0,"L","home",2],
      [3,1.12,1,1,0,0,0,"L","home",1],
      [4,1.24,1,1,0,0,0,"L","home",0],
      [7,1.24,1,1,0,0,0,"R","home",0],
      [8,1.12,1,1,0,0,0,"R","home",1],
      [9,1,1,1,0,0,0,"R","home",2],
      [10,1.12,1,1,0,0,0,"R","home",3],
      [11,1.37,1,1,0,0,0,"R","home",4],
      [0,2.37,1,1,0,0,0,"L","bottom",4],
      [1,2.12,1,1,0,0,0,"L","bottom",3],
      [2,2,1,1,0,0,0,"L","bottom",2],
      [3,2.12,1,1,0,0,0,"L","bottom",1],
      [4,2.24,1,1,0,0,0,"L","bottom",0],
      [7,2.24,1,1,0,0,0,"R","bottom",0],
      [8,2.12,1,1,0,0,0,"R","bottom",1],
      [9,2,1,1,0,0,0,"R","bottom",2],
      [10,2.12,1,1,0,0,0,"R","bottom",3],
      [11,2.37,1,1,0,0,0,"R","bottom",4],
      [2.5,3.12,1,1,0,0,0,"L","-",-9],
      [3.5,3.12,1,1,12,3.5,4.12,"L","-",-9],
      [4.48,2.83,1,1.5,24,4.48,4.33,"L","-",-9],
      [6.52,2.83,1,1.5,-24,7.52,4.33,"R","-",-9],
      [7.5,3.12,1,1,-12,8.5,4.12,"R","-",-9],
      [8.5,3.12,1,1,0,0,0,"R","-",-9]
    ],
    addons: [],
  },
  {
    id: "lily58",
    label: "Lily58",
    keyCount: 58,
    keys: [
      [0,0.5,1,1,0,0,0,"L","num",5],
      [1,0.38,1,1,0,0,0,"L","num",4],
      [2,0.13,1,1,0,0,0,"L","num",3],
      [3,0,1,1,0,0,0,"L","num",2],
      [4,0.13,1,1,0,0,0,"L","num",1],
      [5,0.25,1,1,0,0,0,"L","num",0],
      [10.6,0.25,1,1,0,0,0,"R","num",0],
      [11.6,0.13,1,1,0,0,0,"R","num",1],
      [12.6,0,1,1,0,0,0,"R","num",2],
      [13.6,0.13,1,1,0,0,0,"R","num",3],
      [14.6,0.38,1,1,0,0,0,"R","num",4],
      [15.6,0.5,1,1,0,0,0,"R","num",5],
      [0,1.5,1,1,0,0,0,"L","top",5],
      [1,1.38,1,1,0,0,0,"L","top",4],
      [2,1.13,1,1,0,0,0,"L","top",3],
      [3,1,1,1,0,0,0,"L","top",2],
      [4,1.13,1,1,0,0,0,"L","top",1],
      [5,1.25,1,1,0,0,0,"L","top",0],
      [10.6,1.25,1,1,0,0,0,"R","top",0],
      [11.6,1.13,1,1,0,0,0,"R","top",1],
      [12.6,1,1,1,0,0,0,"R","top",2],
      [13.6,1.13,1,1,0,0,0,"R","top",3],
      [14.6,1.38,1,1,0,0,0,"R","top",4],
      [15.6,1.5,1,1,0,0,0,"R","top",5],
      [0,2.5,1,1,0,0,0,"L","home",5],
      [1,2.38,1,1,0,0,0,"L","home",4],
      [2,2.13,1,1,0,0,0,"L","home",3],
      [3,2,1,1,0,0,0,"L","home",2],
      [4,2.13,1,1,0,0,0,"L","home",1],
      [5,2.25,1,1,0,0,0,"L","home",0],
      [10.6,2.25,1,1,0,0,0,"R","home",0],
      [11.6,2.13,1,1,0,0,0,"R","home",1],
      [12.6,2,1,1,0,0,0,"R","home",2],
      [13.6,2.13,1,1,0,0,0,"R","home",3],
      [14.6,2.38,1,1,0,0,0,"R","home",4],
      [15.6,2.5,1,1,0,0,0,"R","home",5],
      [0,3.5,1,1,0,0,0,"L","bottom",5],
      [1,3.38,1,1,0,0,0,"L","bottom",4],
      [2,3.13,1,1,0,0,0,"L","bottom",3],
      [3,3,1,1,0,0,0,"L","bottom",2],
      [4,3.13,1,1,0,0,0,"L","bottom",1],
      [5,3.25,1,1,0,0,0,"L","bottom",0],
      [6,2.75,1,1,0,0,0,"L","extra",-1],
      [9.6,2.75,1,1,0,0,0,"R","extra",-1],
      [10.6,3.25,1,1,0,0,0,"R","bottom",0],
      [11.6,3.13,1,1,0,0,0,"R","bottom",1],
      [12.6,3,1,1,0,0,0,"R","bottom",2],
      [13.6,3.13,1,1,0,0,0,"R","bottom",3],
      [14.6,3.38,1,1,0,0,0,"R","bottom",4],
      [15.6,3.5,1,1,0,0,0,"R","bottom",5],
      [2.5,4.13,1,1,0,0,0,"L","-",-9],
      [3.5,4.15,1,1,0,0,0,"L","-",-9],
      [4.5,4.25,1,1,0,0,0,"L","-",-9],
      [6,4.25,1,1.5,0,0,0,"L","-",-9],
      [9.6,4.25,1,1.5,0,0,0,"R","-",-9],
      [11.1,4.25,1,1,0,0,0,"R","-",-9],
      [12.1,4.15,1,1,0,0,0,"R","-",-9],
      [13.1,4.15,1,1,0,0,0,"R","-",-9]
    ],
    addons: [],
  },
  {
    id: "moonlander",
    label: "ZSA Moonlander",
    keyCount: 72,
    keys: [
      [0,0.38,1,1,0,0,0,"L","num",5],
      [1,0.38,1,1,0,0,0,"L","num",4],
      [2,0.13,1,1,0,0,0,"L","num",3],
      [3,0,1,1,0,0,0,"L","num",2],
      [4,0.13,1,1,0,0,0,"L","num",1],
      [5,0.25,1,1,0,0,0,"L","num",0],
      [6,0.25,1,1,0,0,0,"L","extra",-1],
      [11.6,0.25,1,1,0,0,0,"R","extra",-1],
      [12.6,0.25,1,1,0,0,0,"R","num",0],
      [13.6,0.13,1,1,0,0,0,"R","num",1],
      [14.6,0,1,1,0,0,0,"R","num",2],
      [15.6,0.13,1,1,0,0,0,"R","num",3],
      [16.6,0.38,1,1,0,0,0,"R","num",4],
      [17.6,0.38,1,1,0,0,0,"R","num",5],
      [0,1.38,1,1,0,0,0,"L","top",5],
      [1,1.38,1,1,0,0,0,"L","top",4],
      [2,1.13,1,1,0,0,0,"L","top",3],
      [3,1,1,1,0,0,0,"L","top",2],
      [4,1.13,1,1,0,0,0,"L","top",1],
      [5,1.25,1,1,0,0,0,"L","top",0],
      [6,1.25,1,1,0,0,0,"L","extra",-1],
      [11.6,1.25,1,1,0,0,0,"R","extra",-1],
      [12.6,1.25,1,1,0,0,0,"R","top",0],
      [13.6,1.13,1,1,0,0,0,"R","top",1],
      [14.6,1,1,1,0,0,0,"R","top",2],
      [15.6,1.13,1,1,0,0,0,"R","top",3],
      [16.6,1.38,1,1,0,0,0,"R","top",4],
      [17.6,1.38,1,1,0,0,0,"R","top",5],
      [0,2.38,1,1,0,0,0,"L","home",5],
      [1,2.38,1,1,0,0,0,"L","home",4],
      [2,2.13,1,1,0,0,0,"L","home",3],
      [3,2,1,1,0,0,0,"L","home",2],
      [4,2.13,1,1,0,0,0,"L","home",1],
      [5,2.25,1,1,0,0,0,"L","home",0],
      [6,2.25,1,1,0,0,0,"L","extra",-1],
      [11.6,2.25,1,1,0,0,0,"R","extra",-1],
      [12.6,2.25,1,1,0,0,0,"R","home",0],
      [13.6,2.13,1,1,0,0,0,"R","home",1],
      [14.6,2,1,1,0,0,0,"R","home",2],
      [15.6,2.13,1,1,0,0,0,"R","home",3],
      [16.6,2.38,1,1,0,0,0,"R","home",4],
      [17.6,2.38,1,1,0,0,0,"R","home",5],
      [0,3.38,1,1,0,0,0,"L","bottom",5],
      [1,3.38,1,1,0,0,0,"L","bottom",4],
      [2,3.13,1,1,0,0,0,"L","bottom",3],
      [3,3,1,1,0,0,0,"L","bottom",2],
      [4,3.13,1,1,0,0,0,"L","bottom",1],
      [5,3.25,1,1,0,0,0,"L","bottom",0],
      [12.6,3.25,1,1,0,0,0,"R","bottom",0],
      [13.6,3.13,1,1,0,0,0,"R","bottom",1],
      [14.6,3,1,1,0,0,0,"R","bottom",2],
      [15.6,3.13,1,1,0,0,0,"R","bottom",3],
      [16.6,3.38,1,1,0,0,0,"R","bottom",4],
      [17.6,3.38,1,1,0,0,0,"R","bottom",5],
      [0,4.38,1,1,0,0,0,"L","extra",5],
      [1,4.38,1,1,0,0,0,"L","extra",4],
      [2,4.13,1,1,0,0,0,"L","extra",3],
      [3,4,1,1,0,0,0,"L","extra",2],
      [4,4.13,1,1,0,0,0,"L","extra",1],
      [5,4.5,2,1,0,0,0,"L","-",-9],
      [11.6,4.5,2,1,0,0,0,"R","-",-9],
      [13.6,4.13,1,1,0,0,0,"R","extra",1],
      [14.6,4,1,1,0,0,0,"R","extra",2],
      [15.6,4.13,1,1,0,0,0,"R","extra",3],
      [16.6,4.38,1,1,0,0,0,"R","extra",4],
      [17.6,4.38,1,1,0,0,0,"R","extra",5],
      [5,5.5,1,1.5,0,0,0,"L","-",-9],
      [6,5.5,1,1.5,0,0,0,"L","-",-9],
      [7,5.5,1,1.5,0,0,0,"L","-",-9],
      [10.6,5.5,1,1.5,0,0,0,"R","-",-9],
      [11.6,5.5,1,1.5,0,0,0,"R","-",-9],
      [12.6,5.5,1,1.5,0,0,0,"R","-",-9]
    ],
    addons: [],
  }
];

export function compileBoard(raw: RawBoardDef): CompiledBoard {
  const slots: (number | null)[][] = ALPHA_ROWS.map(() => Array(10).fill(null));
  const keys: BoardKey[] = raw.keys.map((tuple, idx) => {
    const [x, y, w, h, r, rx, ry, hand, row, col] = tuple;
    const alphaRow = ALPHA_ROWS.indexOf(row);
    let alphaCol = -1;
    if (alphaRow >= 0 && col >= 0 && col <= 4) {
      alphaCol = hand === "L" ? 4 - col : 5 + col;
      if (alphaCol >= 0 && alphaCol < 10 && slots[alphaRow][alphaCol] === null) {
        slots[alphaRow][alphaCol] = idx;
      }
    }
    const finger =
      raw.fingerOverrides && idx in raw.fingerOverrides
        ? raw.fingerOverrides[idx]
        : getFingerIndex(hand, col);
    const zoneId = col === -9 ? "thumb" : `${hand}-${Math.min(5, Math.max(0, col === -1 ? 0 : col))}`;
    return {
      idx,
      x,
      y,
      w,
      h,
      r,
      rx: r ? rx : x,
      ry: r ? ry : y,
      hand,
      row,
      col,
      alphaCol,
      alphaRow,
      finger,
      zoneId,
    };
  });

  const addons: BoardAddon[] = raw.addons.map(([shape, x, y, w, h, r, rx, ry, label]) => ({
    shape,
    x,
    y,
    w,
    h,
    r,
    rx: r ? rx : x,
    ry: r ? ry : y,
    label,
  }));

  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  const expand = (o: { x: number; y: number; w: number; h: number; r: number; rx: number; ry: number }) => {
    const a = ((o.r || 0) * Math.PI) / 180;
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    const corners: [number, number][] = [
      [o.x, o.y],
      [o.x + o.w, o.y],
      [o.x + o.w, o.y + o.h],
      [o.x, o.y + o.h],
    ];
    for (const [px, py] of corners) {
      const dx = px - o.rx;
      const dy = py - o.ry;
      const X = o.rx + dx * cos - dy * sin;
      const Y = o.ry + dx * sin + dy * cos;
      if (X < x0) x0 = X;
      if (X > x1) x1 = X;
      if (Y < y0) y0 = Y;
      if (Y > y1) y1 = Y;
    }
  };
  keys.forEach(expand);
  addons.forEach(expand);

  const shortLabel =
    raw.shortLabel ||
    (raw.id in SHORT_LABELS ? SHORT_LABELS[raw.id as BuiltInBoardId] : raw.label);

  return {
    id: raw.id,
    label: raw.label,
    shortLabel,
    keyCount: raw.keyCount,
    keys,
    addons,
    bounds: [x0, y0, x1, y1],
    slots,
    defaultThumbLabels: raw.defaultThumbLabels,
  };
}

export const BOARD_LIST: CompiledBoard[] = RAW_BOARDS.map(compileBoard);

export const COMPILED_BOARDS: Record<string, CompiledBoard> = BOARD_LIST.reduce(
  (acc, b) => {
    acc[b.id] = b;
    return acc;
  },
  {} as Record<string, CompiledBoard>,
);
