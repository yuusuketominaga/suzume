/**
 * engine/runner.ts — CPU の手番を自動で進めるランナー
 * UI は「人間の入力が必要になるまで進める」ためにこれを使う。
 * テスト(自動対局)は humanSeat = -1 で全員 CPU にする。
 */
import type { GameState } from './game';
import { applyAction, getLegalActions } from './game';
import { decideReaction, decideTurnAction } from '../ai/cpu';

/**
 * 人間の入力が必要になるか、局/対局が終わるまで CPU を進める。
 * @param humanSeat 人間の座席(-1 なら全員 CPU)
 * @returns 進行が止まった理由
 */
export function advanceUntilHuman(
  state: GameState,
  humanSeat = 0
): 'humanTurn' | 'humanReaction' | 'handEnd' | 'end' {
  let guard = 0;
  for (;;) {
    if (++guard > 10000) throw new Error('runner: 無限ループ検出');
    if (state.phase === 'handEnd') return 'handEnd';
    if (state.phase === 'end') return 'end';

    if (state.phase === 'turn') {
      if (state.turn === humanSeat) return 'humanTurn';
      applyAction(state, state.turn, decideTurnAction(state, state.turn));
      continue;
    }

    if (state.phase === 'reaction' && state.reaction) {
      const pending = [...state.reaction.pending];
      const humanPending = pending.includes(humanSeat);
      // CPU 分を先に応答させる
      let acted = false;
      for (const q of pending) {
        if (q === humanSeat) continue;
        applyAction(state, q, decideReaction(state, q));
        acted = true;
        // 応答が全部揃うと reaction が解決され state が変わるため、ループを抜けて再評価
        if (state.phase !== 'reaction') break;
      }
      if (state.phase === 'reaction' && humanPending) return 'humanReaction';
      if (!acted && !humanPending) throw new Error('runner: 反応が進まない');
      continue;
    }

    throw new Error(`runner: 不明な phase ${state.phase}`);
  }
}
