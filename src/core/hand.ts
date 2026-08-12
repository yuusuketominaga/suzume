/**
 * core/hand.ts — 手牌操作(純粋関数)
 */
import type { Meld, Tile } from './types';
import { sortTiles } from './tiles';

/** 1人分の手牌 */
export interface Hand {
  /** 門前部分(ソート済み。ツモ牌も含む) */
  concealed: Tile[];
  melds: Meld[];
  /** 直前のツモ牌(打牌選択の表示用。null なら他家の打牌待ち) */
  drawn: Tile | null;
}

export function createHand(tiles: Tile[]): Hand {
  return { concealed: sortTiles(tiles), melds: [], drawn: null };
}

export function draw(hand: Hand, tile: Tile): Hand {
  return { ...hand, concealed: [...hand.concealed, tile], drawn: tile };
}

/** 指定の牌を1枚取り除く(なければエラー) */
export function removeTile(tiles: Tile[], tile: Tile): Tile[] {
  const i = tiles.indexOf(tile);
  if (i < 0) throw new Error(`手牌に ${tile} がありません`);
  return [...tiles.slice(0, i), ...tiles.slice(i + 1)];
}

export function discard(hand: Hand, tile: Tile): Hand {
  return { ...hand, concealed: sortTiles(removeTile(hand.concealed, tile)), drawn: null };
}

/** ポン: 手牌から2枚消費 */
export function addPon(hand: Hand, tile: Tile, from: number): Hand {
  let c = removeTile(hand.concealed, tile);
  c = removeTile(c, tile);
  return {
    concealed: c,
    melds: [...hand.melds, { type: 'pon', tiles: [tile, tile, tile], calledTile: tile, from }],
    drawn: null,
  };
}

/** チー: called を含む順子 runStart..runStart+2。手牌から他の2枚を消費 */
export function addChi(hand: Hand, called: Tile, runStart: Tile, from: number): Hand {
  let c = hand.concealed;
  for (let t = runStart; t <= runStart + 2; t++) {
    if (t !== called) c = removeTile(c, t);
  }
  return {
    concealed: c,
    melds: [
      ...hand.melds,
      { type: 'chi', tiles: [runStart, runStart + 1, runStart + 2], calledTile: called, from },
    ],
    drawn: null,
  };
}

/** 明槓(大明槓): 手牌から3枚消費 */
export function addMinkan(hand: Hand, tile: Tile, from: number): Hand {
  let c = hand.concealed;
  for (let i = 0; i < 3; i++) c = removeTile(c, tile);
  return {
    concealed: c,
    melds: [...hand.melds, { type: 'minkan', tiles: [tile, tile, tile, tile], calledTile: tile, from }],
    drawn: null,
  };
}

/** 暗槓: 手牌から4枚消費 */
export function addAnkan(hand: Hand, tile: Tile): Hand {
  let c = hand.concealed;
  for (let i = 0; i < 4; i++) c = removeTile(c, tile);
  return {
    ...hand,
    concealed: c,
    melds: [...hand.melds, { type: 'ankan', tiles: [tile, tile, tile, tile] }],
  };
}

/** 加槓: ポンに1枚追加 */
export function addKakan(hand: Hand, tile: Tile): Hand {
  const c = removeTile(hand.concealed, tile);
  const melds = hand.melds.map((m) =>
    m.type === 'pon' && m.tiles[0] === tile
      ? { ...m, type: 'kakan' as const, tiles: [tile, tile, tile, tile] }
      : m
  );
  return { ...hand, concealed: c, melds };
}

/** 門前か(暗槓は門前扱い) */
export function isMenzen(hand: Hand): boolean {
  return hand.melds.every((m) => m.type === 'ankan');
}
