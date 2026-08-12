/**
 * core/shanten.ts — シャンテン数計算
 * 標準形・七対子・国士の最小値。-1 = 和了形。0 = テンパイ。
 */
import type { Counts, Tile } from './types';
import { isSuited, numOf } from './tiles';

/** 標準形のシャンテン数。counts は門前部分、meldCount は副露数。 */
export function shantenStandard(counts: Counts, meldCount = 0): number {
  const c = [...counts];
  let best = 8;

  const walk = (idx: number, sets: number, parts: number, hasPair: boolean) => {
    const blocksLeft = 4 - meldCount - sets - parts;
    // 楽観下界による枝刈り: 残りブロックが全部面子になっても届かないなら打ち切り
    const bound = 8 - 2 * (meldCount + sets) - parts - (hasPair ? 1 : 0) - 2 * blocksLeft - (hasPair ? 0 : 1);
    if (bound >= best) return;

    let i = idx;
    while (i < 34 && c[i] === 0) i++;
    if (i >= 34) {
      const sh = 8 - 2 * (meldCount + sets) - parts - (hasPair ? 1 : 0);
      if (sh < best) best = sh;
      return;
    }
    // 刻子
    if (c[i] >= 3 && blocksLeft > 0) {
      c[i] -= 3;
      walk(i, sets + 1, parts, hasPair);
      c[i] += 3;
    }
    // 順子
    if (isSuited(i) && numOf(i) <= 7 && c[i + 1] > 0 && c[i + 2] > 0 && blocksLeft > 0) {
      c[i]--; c[i + 1]--; c[i + 2]--;
      walk(i, sets + 1, parts, hasPair);
      c[i]++; c[i + 1]++; c[i + 2]++;
    }
    // 雀頭として使う
    if (c[i] >= 2 && !hasPair) {
      c[i] -= 2;
      walk(i, sets, parts, true);
      c[i] += 2;
    }
    // 対子(刻子候補)として使う
    if (c[i] >= 2 && blocksLeft > 0) {
      c[i] -= 2;
      walk(i, sets, parts + 1, hasPair);
      c[i] += 2;
    }
    // 両面・辺張(i, i+1)
    if (isSuited(i) && numOf(i) <= 8 && c[i + 1] > 0 && blocksLeft > 0) {
      c[i]--; c[i + 1]--;
      walk(i, sets, parts + 1, hasPair);
      c[i]++; c[i + 1]++;
    }
    // 嵌張(i, i+2)
    if (isSuited(i) && numOf(i) <= 7 && c[i + 2] > 0 && blocksLeft > 0) {
      c[i]--; c[i + 2]--;
      walk(i, sets, parts + 1, hasPair);
      c[i]++; c[i + 2]++;
    }
    // 浮き牌として捨てる
    c[i]--;
    walk(i, sets, parts, hasPair);
    c[i]++;
  };

  walk(0, 0, 0, false);
  return best;
}

/** 七対子のシャンテン数(門前のみ。副露があれば Infinity) */
export function shantenChiitoi(counts: Counts, meldCount = 0): number {
  if (meldCount > 0) return Infinity;
  let pairs = 0;
  let kinds = 0;
  for (let t = 0; t < 34; t++) {
    if (counts[t] >= 2) pairs++;
    if (counts[t] >= 1) kinds++;
  }
  return 6 - pairs + Math.max(0, 7 - kinds);
}

const YAO: Tile[] = [0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33];

/** 国士無双のシャンテン数(門前のみ) */
export function shantenKokushi(counts: Counts, meldCount = 0): number {
  if (meldCount > 0) return Infinity;
  let kinds = 0;
  let hasPair = false;
  for (const t of YAO) {
    if (counts[t] >= 1) kinds++;
    if (counts[t] >= 2) hasPair = true;
  }
  return 13 - kinds - (hasPair ? 1 : 0);
}

/** 総合シャンテン数(3形式の最小) */
export function shanten(counts: Counts, meldCount = 0): number {
  return Math.min(
    shantenStandard(counts, meldCount),
    shantenChiitoi(counts, meldCount),
    shantenKokushi(counts, meldCount)
  );
}

/** テンパイ時の待ち牌一覧(13枚相当の手に対して)。テンパイでなければ空配列。 */
export function waitTiles(counts: Counts, meldCount = 0): Tile[] {
  const waits: Tile[] = [];
  if (shanten(counts, meldCount) !== 0) return waits;
  for (let t = 0; t < 34; t++) {
    if (counts[t] >= 4) continue;
    counts[t]++;
    // 14枚で和了形になるか
    if (shanten(counts, meldCount) === -1) waits.push(t);
    counts[t]--;
  }
  return waits;
}

/** 打牌ごとの受け入れ: 13枚相当にした後のシャンテン数と有効牌 */
export interface DiscardAnalysis {
  discard: Tile;
  shantenAfter: number;
  /** シャンテン数を下げる(進める)ツモ牌 */
  usefulTiles: Tile[];
  /** 有効牌の残り枚数合計(見えている牌は引かない・単純計算) */
  usefulCount: number;
}

/** 14枚相当の手から、各打牌後のシャンテン・受け入れを解析 */
export function analyzeDiscards(counts: Counts, meldCount = 0, visible?: Counts): DiscardAnalysis[] {
  const out: DiscardAnalysis[] = [];
  for (let d = 0; d < 34; d++) {
    if (counts[d] === 0) continue;
    counts[d]--;
    const after = shanten(counts, meldCount);
    const useful: Tile[] = [];
    let usefulCount = 0;
    for (let t = 0; t < 34; t++) {
      if (counts[t] >= 4) continue;
      counts[t]++;
      const improves = shanten(counts, meldCount) < after;
      counts[t]--;
      if (improves) {
        useful.push(t);
        const seen = visible ? visible[t] : counts[t];
        usefulCount += Math.max(0, 4 - seen);
      }
    }
    counts[d]++;
    out.push({ discard: d, shantenAfter: after, usefulTiles: useful, usefulCount });
  }
  return out;
}
