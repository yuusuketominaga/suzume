/**
 * engine/actions.ts — プレイヤー/CPUの行動型
 */
import type { Tile } from '../core/types';

/** 手番プレイヤーの行動 */
export type TurnAction =
  | { type: 'discard'; tile: Tile; riichi?: boolean }
  | { type: 'tsumo' }
  | { type: 'ankan'; tile: Tile }
  | { type: 'kakan'; tile: Tile };

/** 他家の打牌・加槓への反応 */
export type ReactionAction =
  | { type: 'ron' }
  | { type: 'pon' }
  | { type: 'chi'; runStart: Tile }
  | { type: 'minkan' }
  | { type: 'pass' };

export type Action = TurnAction | ReactionAction;

/** ある局面で選べる行動の一覧(UI はこれをボタン化するだけ) */
export interface LegalActions {
  /** 手番行動(phase='turn' で手番プレイヤーのみ非空) */
  turn: TurnAction[];
  /** 反応行動(phase='reaction' で候補のあるプレイヤーのみ非空) */
  reaction: ReactionAction[];
}
