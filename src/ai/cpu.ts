/**
 * ai/cpu.ts — CPU打牌ロジック
 * 「シャンテン数を下げる素直な初心者〜中級者」。強い読みはしない(企画書 §5)。
 * 行動は必ず engine の getLegalActions() の結果から選ぶ。
 */
import type { Counts, Tile } from '../core/types';
import { isDragon, isSuited, isYaochuu, toCounts, windTile } from '../core/tiles';
import { shanten } from '../core/shanten';
import type { GameState } from '../engine/game';
import { getLegalActions, seatWind } from '../engine/game';
import type { ReactionAction, TurnAction } from '../engine/actions';

/** 手番の行動を決める */
export function decideTurnAction(state: GameState, player: number): TurnAction {
  const legal = getLegalActions(state, player).turn;
  if (legal.length === 0) throw new Error('CPU: 合法手がない');

  // 1. ツモあがれるならあがる
  const tsumo = legal.find((a) => a.type === 'tsumo');
  if (tsumo) return tsumo;

  const p = state.players[player];

  // 2. リーチ済みならツモ切り(選択肢は自動的にそれだけになる)
  const discards = legal.filter((a): a is TurnAction & { type: 'discard' } => a.type === 'discard');
  if (p.riichi) {
    return discards.find((a) => !a.riichi) ?? discards[0];
  }

  // 3. 暗槓: シャンテン数が悪化しないなら実行
  const ankan = legal.find((a): a is TurnAction & { type: 'ankan' } => a.type === 'ankan');
  if (ankan) {
    const counts = toCounts(p.hand.concealed);
    const before = shanten(counts, p.hand.melds.length);
    const after = [...counts];
    after[ankan.tile] = 0;
    if (shanten(after, p.hand.melds.length + 1) <= before) return ankan;
  }

  // 4. 打牌選択: シャンテン最小 → 孤立牌・么九牌を優先して捨てる
  //    (受け入れ枚数の全探索は advisor 専用。CPU は軽量ヒューリスティックで十分)
  const counts = toCounts(p.hand.concealed);
  const legalTiles = [...new Set(discards.filter((a) => !a.riichi).map((a) => a.tile))];
  let best: { tile: Tile; sh: number; keep: number } | null = null;
  for (const d of legalTiles) {
    counts[d]--;
    const sh = shanten(counts, p.hand.melds.length);
    counts[d]++;
    const keep = keepValue(counts, d);
    if (!best || sh < best.sh || (sh === best.sh && keep < best.keep)) {
      best = { tile: d, sh, keep };
    }
  }
  if (!best) return discards[0];

  // 5. テンパイするならリーチ(門前のとき)
  const riichiOption = discards.find((a) => a.riichi && a.tile === best!.tile);
  if (riichiOption && best.sh === 0) return riichiOption;

  return { type: 'discard', tile: best.tile };
}

/** 牌の「残したさ」。小さいほど先に捨てる(孤立した么九牌が最小) */
function keepValue(counts: Counts, t: Tile): number {
  let v = (counts[t] - 1) * 4; // 対子・刻子は残す
  if (isSuited(t)) {
    for (let d = 1; d <= 2; d++) {
      if (t % 9 >= d && counts[t - d] > 0) v += 3 - d;
      if (t % 9 <= 8 - d && counts[t + d] > 0) v += 3 - d;
    }
    if (!isYaochuu(t)) v += 1; // 中張牌はやや残す
  }
  return v;
}

/** 他家の打牌への反応を決める */
export function decideReaction(state: GameState, player: number): ReactionAction {
  const legal = getLegalActions(state, player).reaction;
  if (legal.length === 0) throw new Error('CPU: 反応の選択肢がない');

  // 1. ロンできるならロン
  const ron = legal.find((a) => a.type === 'ron');
  if (ron) return ron;

  // 2. 役牌(三元牌・自風・場風)のポンだけ、シャンテンが進むなら鳴く
  const pon = legal.find((a) => a.type === 'pon');
  if (pon && state.reaction) {
    const t = state.reaction.tile;
    const isValueTile =
      isDragon(t) || t === windTile(seatWind(state, player)) || t === windTile(state.roundWind);
    if (isValueTile) {
      const p = state.players[player];
      const counts = toCounts(p.hand.concealed);
      const before = shanten(counts, p.hand.melds.length);
      const after = [...counts];
      after[t] -= 2;
      // ポン後は1枚捨てるので、最良打牌後のシャンテンで比較
      let bestAfter = 9;
      for (let d = 0; d < 34; d++) {
        if (after[d] === 0) continue;
        after[d]--;
        bestAfter = Math.min(bestAfter, shanten(after, p.hand.melds.length + 1));
        after[d]++;
      }
      if (bestAfter < before) return pon;
    }
  }

  // 3. チー・カンはしない(素直な打ち手)
  return { type: 'pass' };
}
