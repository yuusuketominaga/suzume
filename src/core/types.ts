/**
 * core/types.ts — 共有型定義
 * core/ は純粋 TypeScript。React・DOM・engine を import しない。
 */

/** 牌ID: 0..33
 *  0-8: 1m-9m(萬子) / 9-17: 1p-9p(筒子) / 18-26: 1s-9s(索子)
 *  27-33: 東南西北白發中(1z-7z)
 */
export type Tile = number;

/** 34種の枚数配列 */
export type Counts = number[];

export type Suit = 'm' | 'p' | 's' | 'z';

/** 風: 0=東 1=南 2=西 3=北 */
export type Wind = 0 | 1 | 2 | 3;

export type MeldType = 'chi' | 'pon' | 'minkan' | 'ankan' | 'kakan';

/** 副露(鳴き)・暗槓 */
export interface Meld {
  type: MeldType;
  /** 構成牌(チーは昇順) */
  tiles: Tile[];
  /** 鳴いた牌(暗槓では undefined) */
  calledTile?: Tile;
  /** 誰から鳴いたか(絶対座席 0-3。暗槓では undefined) */
  from?: number;
}

/** 和了時の状況(役判定の入力) */
export interface WinContext {
  /** 門前部分の手牌(和了牌を含む14枚相当 - 副露3枚×n) */
  concealed: Tile[];
  melds: Meld[];
  winTile: Tile;
  tsumo: boolean;
  riichi: boolean;
  doubleRiichi: boolean;
  ippatsu: boolean;
  seatWind: Wind;
  roundWind: Wind;
  /** 海底摸月(ツモ)/河底撈魚(ロン) */
  lastTile: boolean;
  /** 嶺上開花 */
  rinshan: boolean;
  /** 槍槓 */
  chankan: boolean;
  /** ドラ表示牌(ドラそのものではない) */
  doraIndicators: Tile[];
  /** 裏ドラ表示牌(リーチ時のみ) */
  uraIndicators: Tile[];
  /** 天和/地和判定用: 配牌後最初のツモでの和了か(鳴きなし) */
  firstDraw?: boolean;
  /** 親か(天和判定用) */
  dealer?: boolean;
}

/** 面子分解の1要素 */
export interface DecompSet {
  kind: 'run' | 'triplet';
  /** run: 最小牌 / triplet: その牌 */
  tile: Tile;
  /** 副露由来か */
  open: boolean;
  /** 槓か */
  kan: boolean;
}

/** 和了形のひとつの分解 */
export interface Decomposition {
  kind: 'standard' | 'chiitoi' | 'kokushi';
  sets: DecompSet[];
  pair: Tile;
  /** chiitoi の対子一覧 */
  pairs?: Tile[];
}

/** 成立した役 */
export interface YakuHit {
  id: string;
  name: string;
  han: number;
  /** 役満か */
  yakuman?: boolean;
}

/** 点数計算結果 */
export interface ScoreResult {
  yaku: YakuHit[];
  han: number;
  fu: number;
  /** 役満数(1=役満, 2=ダブル役満…) 0なら通常手 */
  yakumanCount: number;
  /** 支払い合計(和了者の獲得点。本場・供託は含まない) */
  total: number;
  /** ツモ時: [親の支払い, 子の支払い](和了者が親なら子全員 tsumoEach) */
  payments: { fromDealer?: number; fromNonDealer?: number; ron?: number };
  /** 満貫等のラベル(なければ null) */
  limitName: string | null;
}
