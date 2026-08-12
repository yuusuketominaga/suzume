/**
 * core/wall.ts — 山・配牌・ドラ。乱数は seed 注入可能。
 */
import type { Tile } from './types';
import { allTiles, doraFromIndicator } from './tiles';

/** 決定的な乱数生成器(mulberry32) */
export function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface Wall {
  /** ツモ山(先頭から引く)。王牌14枚を除いた70枚 */
  live: Tile[];
  /** 嶺上牌(カン時に引く。最大4枚) */
  rinshan: Tile[];
  /** ドラ表示牌(めくられた分だけ公開) */
  doraIndicators: Tile[];
  /** 裏ドラ表示牌 */
  uraIndicators: Tile[];
  /** まだめくられていないドラ表示牌(カンでめくる) */
  hiddenDora: Tile[];
  hiddenUra: Tile[];
}

/** 山を作り、配牌する。hands[0..3] は各13枚。 */
export function buildWall(rng: () => number): { wall: Wall; hands: Tile[][] } {
  const tiles = allTiles();
  // Fisher–Yates
  for (let i = tiles.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [tiles[i], tiles[j]] = [tiles[j], tiles[i]];
  }
  const hands: Tile[][] = [[], [], [], []];
  let idx = 0;
  // 4枚ずつ3巡 + 1枚ずつ(簡略化: 結果は同じく各13枚)
  for (let round = 0; round < 3; round++) {
    for (let p = 0; p < 4; p++) {
      for (let k = 0; k < 4; k++) hands[p].push(tiles[idx++]);
    }
  }
  for (let p = 0; p < 4; p++) hands[p].push(tiles[idx++]);

  const rest = tiles.slice(idx); // 84枚
  const dead = rest.slice(rest.length - 14); // 王牌14枚
  const live = rest.slice(0, rest.length - 14); // 70枚
  const wall: Wall = {
    live,
    rinshan: dead.slice(0, 4),
    doraIndicators: [dead[4]],
    uraIndicators: [dead[9]],
    hiddenDora: dead.slice(5, 9),
    hiddenUra: dead.slice(10, 14),
  };
  return { wall, hands };
}

/** カン成立時: 新ドラをめくる */
export function revealKanDora(wall: Wall): void {
  const d = wall.hiddenDora.shift();
  if (d !== undefined) wall.doraIndicators.push(d);
  const u = wall.hiddenUra.shift();
  if (u !== undefined) wall.uraIndicators.push(u);
}

/** 現在のドラ(表示牌から変換済み) */
export function currentDora(wall: Wall): Tile[] {
  return wall.doraIndicators.map(doraFromIndicator);
}
