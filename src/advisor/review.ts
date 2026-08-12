/**
 * advisor/review.ts — 局終了時のふりかえり生成(読み取り専用)
 * すべてのポイントは AdviceItem(提案+理由+根拠ルールID)で返す。
 */
import { tileName, isYaochuu, isDragon } from '../core/tiles';
import type { GameState } from '../engine/game';
import type { AdviceItem } from './templates';

const NAMES = ['あなた', 'CPU 壱', 'CPU 弐', 'CPU 参'];

/** 局のふりかえり(人間=座席0向け、2〜3点) */
export function generateReview(state: GameState, player = 0): AdviceItem[] {
  const points: AdviceItem[] = [];
  const res = state.handResult;
  if (!res) return points;

  const myDiscards = state.events.filter(
    (e) => e.kind === 'discard' && e.player === player
  ) as Extract<GameState['events'][number], { kind: 'discard' }>[];

  // 1. 勝敗に関するポイント
  const myWin = res.type === 'win' ? res.wins.find((w) => w.player === player) : undefined;
  if (myWin) {
    const names = myWin.result.yaku.filter((y) => y.id !== 'dora' && y.id !== 'ura-dora').map((y) => y.name);
    points.push({
      proposal: `あがれました!(${names.join('・')})`,
      reason:
        `この役はあなたが自力で完成させました。役図鑑にチェックが付きます。` +
        `同じ形をまた作れるようになると、この役は「覚えた」と言えます。`,
      ruleId: myWin.result.yaku[0]?.id ?? 'rule-4sets1pair',
    });
  }
  if (res.type === 'win') {
    const dealIn = res.wins.find((w) => w.from === player);
    if (dealIn) {
      const winner = NAMES[dealIn.player];
      points.push({
        proposal: `${winner}に放銃(ロンされる)してしまいました。`,
        reason:
          `払ったのは${dealIn.totalWithBonus}点。相手がリーチや鳴きで「テンパイしていそう」なときは、` +
          `相手の河にある牌と同じ牌を選んで捨てると安全です(フリテンのルールでロンされない)。`,
        ruleId: 'rule-safety',
      });
    }
  }

  // 2. ノーテン流局
  if (res.type === 'ryuukyoku' && !res.tenpai.includes(player)) {
    const lastShanten = myDiscards.length > 0 ? myDiscards[myDiscards.length - 1].shantenAfter : 99;
    points.push({
      proposal: 'ノーテンのまま流局しました。',
      reason:
        lastShanten <= 1
          ? 'あと一歩でした。終盤(残り10枚くらい)でテンパイが近いなら、多少危険でも前に進む価値があります。ノーテン罰符も馬鹿になりません。'
          : '手が遠いまま終わりました。序盤で孤立した字牌や端の牌を早めに整理すると、手の進みが速くなります。',
      ruleId: lastShanten <= 1 ? 'noten' : 'rule-isolated',
    });
  }

  // 3. 打牌の質: シャンテン数を後退させた打牌
  let worst: { turn: number; tile: number; from: number; to: number } | null = null;
  for (let i = 1; i < myDiscards.length; i++) {
    const prev = myDiscards[i - 1].shantenAfter;
    const cur = myDiscards[i].shantenAfter;
    if (cur > prev && (!worst || cur - prev > worst.to - worst.from)) {
      worst = { turn: i + 1, tile: myDiscards[i].tile, from: prev, to: cur };
    }
  }
  if (worst && !myWin) {
    points.push({
      proposal: `${worst.turn}巡目の${tileName(worst.tile)}切りで、あがりから少し遠ざかりました。`,
      reason:
        `その前は「あと${worst.from + 1}歩」まで来ていましたが、この打牌で「あと${worst.to + 1}歩」に戻っています。` +
        '組(順子・刻子)やペアの一部になっている牌は、なるべく残しましょう。',
      ruleId: 'rule-shanten',
    });
  }

  // 4. 役牌の早捨て(あとで誰かがその牌で役を作った等の簡易チェック)
  if (points.length < 3 && !myWin) {
    const earlyValueDiscard = myDiscards
      .slice(0, 6)
      .find((d) => isDragon(d.tile));
    if (earlyValueDiscard) {
      points.push({
        proposal: `序盤に${tileName(earlyValueDiscard.tile)}(三元牌)を捨てています。`,
        reason:
          '三元牌は2枚そろえばそれだけで役になる牌です。1枚しかなくても、序盤は1〜2巡待ってみると重なることがあります。' +
          '(逆に終盤まで持つと危険なので、捨てるなら中盤までに)',
        ruleId: 'yakuhai-haku',
      });
    }
  }

  // 5. リーチを打った/打てたか
  const me = state.players[player];
  if (points.length < 3 && me.riichi && !myWin && res.type === 'win') {
    points.push({
      proposal: 'リーチまでは良い進行でした。',
      reason:
        '今回はあがれませんでしたが、テンパイしてリーチを打てたこと自体が正しいプレイです。' +
        'リーチは長い目で見れば得をする宣言です。結果は気にしすぎないように。',
      ruleId: 'riichi',
    });
  }

  // 最低1つは何か返す
  if (points.length === 0) {
    const skipped = state.events.find((e) => e.kind === 'skippedRon' && e.player === player);
    if (skipped && skipped.kind === 'skippedRon') {
      points.push({
        proposal: `${tileName(skipped.tile)}でロンできるところを見送りました。`,
        reason: '見送るとフリテンになり、その巡はロンできなくなります。わざと見逃す作戦もありますが、初心者のうちはあがれるときにあがるのがおすすめです。',
        ruleId: 'rule-furiten',
      });
    } else {
      points.push({
        proposal: 'この局は大きなミスなく打てています。',
        reason: '手なりで進めて、危ない牌も少ない局でした。この調子で「4組+ペア」を意識して手を進めましょう。',
        ruleId: 'rule-4sets1pair',
      });
    }
  }

  return points.slice(0, 3);
}
