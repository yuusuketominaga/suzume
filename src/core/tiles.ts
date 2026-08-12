/**
 * core/tiles.ts — 牌の生成・変換・表示名
 */
import type { Tile, Counts, Suit } from './types';

export const TILE_KINDS = 34;

export function suitOf(t: Tile): Suit {
  if (t < 9) return 'm';
  if (t < 18) return 'p';
  if (t < 27) return 's';
  return 'z';
}

/** 数牌の数字(1-9)。字牌は 1-7(東南西北白發中) */
export function numOf(t: Tile): number {
  return (t % 9) + 1;
}

export function isSuited(t: Tile): boolean {
  return t < 27;
}

export function isHonor(t: Tile): boolean {
  return t >= 27;
}

/** 老頭牌(1・9) */
export function isTerminal(t: Tile): boolean {
  return isSuited(t) && (numOf(t) === 1 || numOf(t) === 9);
}

/** 么九牌(1・9・字牌) */
export function isYaochuu(t: Tile): boolean {
  return isTerminal(t) || isHonor(t);
}

/** 三元牌(白發中) */
export function isDragon(t: Tile): boolean {
  return t >= 31;
}

/** 風牌(東南西北) */
export function isWindTile(t: Tile): boolean {
  return t >= 27 && t <= 30;
}

export const EAST: Tile = 27;
export const SOUTH: Tile = 28;
export const WEST: Tile = 29;
export const NORTH: Tile = 30;
export const HAKU: Tile = 31;
export const HATSU: Tile = 32;
export const CHUN: Tile = 33;

/** 風(0-3)→ 風牌 */
export function windTile(wind: number): Tile {
  return 27 + wind;
}

/** ドラ表示牌 → ドラ */
export function doraFromIndicator(ind: Tile): Tile {
  if (ind < 27) {
    const n = numOf(ind);
    return n === 9 ? ind - 8 : ind + 1;
  }
  if (ind <= 30) return ind === 30 ? 27 : ind + 1; // 東→南→西→北→東
  return ind === 33 ? 31 : ind + 1; // 白→發→中→白
}

const SUIT_BASE: Record<Suit, number> = { m: 0, p: 9, s: 18, z: 27 };

/** 牌1つを文字列に: "5m" "3z" */
export function tileToString(t: Tile): string {
  return `${numOf(t)}${suitOf(t)}`;
}

/** "123m45p11z" 形式 → 牌配列 */
export function parseTiles(str: string): Tile[] {
  const out: Tile[] = [];
  let digits: number[] = [];
  for (const ch of str) {
    if (ch >= '0' && ch <= '9') {
      digits.push(Number(ch));
    } else if (ch === 'm' || ch === 'p' || ch === 's' || ch === 'z') {
      for (const d of digits) {
        if (d < 1 || (ch === 'z' && d > 7) || d > 9) throw new Error(`不正な牌: ${d}${ch}`);
        out.push(SUIT_BASE[ch] + d - 1);
      }
      digits = [];
    } else if (ch === ' ') {
      // 区切りとして無視
    } else {
      throw new Error(`不正な文字: ${ch}`);
    }
  }
  if (digits.length > 0) throw new Error('スーツ指定のない数字があります');
  return out;
}

/** 牌配列 → "123m45p11z" 形式(ソートして出力) */
export function tilesToString(tiles: Tile[]): string {
  const sorted = [...tiles].sort((a, b) => a - b);
  let out = '';
  let cur: Suit | null = null;
  for (const t of sorted) {
    const s = suitOf(t);
    if (cur !== null && s !== cur) out += cur;
    if (cur !== s) cur = s;
    out += String(numOf(t));
  }
  if (cur !== null) out += cur;
  return out;
}

export function sortTiles(tiles: Tile[]): Tile[] {
  return [...tiles].sort((a, b) => a - b);
}

export function toCounts(tiles: Tile[]): Counts {
  const c = new Array(TILE_KINDS).fill(0);
  for (const t of tiles) c[t]++;
  return c;
}

export function countsToTiles(counts: Counts): Tile[] {
  const out: Tile[] = [];
  for (let t = 0; t < TILE_KINDS; t++) for (let i = 0; i < counts[t]; i++) out.push(t);
  return out;
}

const HONOR_NAMES = ['東', '南', '西', '北', '白', '發', '中'];
const HONOR_READINGS = ['トン', 'ナン', 'シャー', 'ペー', 'ハク', 'ハツ', 'チュン'];
const NUM_READINGS = ['イー', 'リャン', 'サン', 'スー', 'ウー', 'ロー', 'チー', 'パー', 'キュー'];
const SUIT_NAMES: Record<Suit, string> = { m: '萬', p: '筒', s: '索', z: '' };
const SUIT_READINGS: Record<Suit, string> = { m: 'ワン', p: 'ピン', s: 'ソー', z: '' };

/** 表示名: 「5萬」「東」 */
export function tileName(t: Tile): string {
  if (isHonor(t)) return HONOR_NAMES[t - 27];
  return `${numOf(t)}${SUIT_NAMES[suitOf(t)]}`;
}

/** 読み(ふりがな): 「ウーワン」「トン」 */
export function tileReading(t: Tile): string {
  if (isHonor(t)) return HONOR_READINGS[t - 27];
  return `${NUM_READINGS[numOf(t) - 1]}${SUIT_READINGS[suitOf(t)]}`;
}

/** 全136牌(各4枚) */
export function allTiles(): Tile[] {
  const out: Tile[] = [];
  for (let t = 0; t < TILE_KINDS; t++) for (let i = 0; i < 4; i++) out.push(t);
  return out;
}
