/**
 * advisor/templates.ts — 日本語文言テンプレート
 * ロジック(advisor.ts)と文言を分離する。すべての文言は
 * 「提案+理由+根拠ルールID」の3点セット構造体(AdviceItem)に流し込まれる。
 */
import type { Tile } from '../core/types';
import { tileName, tileReading } from '../core/tiles';

/** アドバイス・警告・ふりかえりの共通構造体。
 *  理由(reason)と根拠(ruleId)のない提案は型エラーになる(企画書 §2「説明の大原則」) */
export interface AdviceItem {
  /** 何をするか */
  proposal: string;
  /** なぜそうするのか(初心者の言葉で) */
  reason: string;
  /** 根拠ルール: glossary.ts または yakuList.ts の id。UI が「→くわしく」を付ける */
  ruleId: string;
  /** ハイライトする牌(任意) */
  tiles?: Tile[];
}

export const t = {
  tileName,
  tileReading,

  tsumoWin: (yakuNames: string[]): AdviceItem => ({
    proposal: 'ツモ!あがれます。「ツモ」ボタンを押しましょう。',
    reason: `いま引いた牌で形が完成し、役(${yakuNames.join('・')})もあります。あがれるときは基本あがるのが正解です。`,
    ruleId: 'rule-4sets1pair',
  }),

  ronWin: (yakuNames: string[]): AdviceItem => ({
    proposal: 'ロン!あがれます。「ロン」ボタンを押しましょう。',
    reason: `捨てられた牌であなたの手が完成し、役(${yakuNames.join('・')})もあります。`,
    ruleId: 'rule-yaku-needed',
  }),

  discardBest: (tile: Tile, shantenAfter: number, usefulKinds: number, usefulCount: number, why: string, whyRule: string): AdviceItem => ({
    proposal: `${tileName(tile)}(${tileReading(tile)})を切りましょう。`,
    reason:
      `${why}この切り方なら、あがりに近づく牌が${usefulKinds}種類・約${usefulCount}枚残っていて、` +
      (shantenAfter === 0 ? 'テンパイを保てます。' : `テンパイまであと${shantenAfter}歩です。`),
    ruleId: whyRule,
    tiles: [tile],
  }),

  reasonIsolatedHonor: (tile: Tile) => `${tileName(tile)}は1枚だけで、組にしても役になりにくい字牌だからです。`,
  reasonIsolated: (tile: Tile) => `${tileName(tile)}は前後の数字とつながっておらず、組になりにくいからです。`,
  reasonExtra: () => 'いまの組み合わせに入らない余り牌だからです。',
  reasonKeepShape: () => '4組+ペアの形にいちばん近づく捨て方だからです。',

  riichiSuggest: (waits: Tile[]): AdviceItem => ({
    proposal: 'リーチしましょう!',
    reason:
      `テンパイです(待ち: ${waits.map(tileName).join('・')})。リーチすればそれだけで役が付き、` +
      'あがったときに裏ドラのチャンスもあります。',
    ruleId: 'riichi',
  }),

  riichiFuritenWarn: (): AdviceItem => ({
    proposal: 'このリーチは注意!フリテンです。',
    reason:
      '自分の待ち牌をすでに自分で捨てているため、他の人からロンできません(ツモのみ)。' +
      'リーチすると手を変えられなくなるので、よく考えてから。',
    ruleId: 'rule-furiten',
  }),

  noYakuWarn: (): AdviceItem => ({
    proposal: 'テンパイですが、このままではロンできません。',
    reason: '役がないからです。あがりには最低1つ役が必要です。リーチすれば役が付きます。',
    ruleId: 'rule-yaku-needed',
  }),

  waitsInfo: (waits: { tile: Tile; yakuNames: string[]; points: number | null }[]): AdviceItem => ({
    proposal: `待ち: ${waits.map((w) => tileName(w.tile)).join('・')}`,
    reason: waits
      .map((w) =>
        w.points === null
          ? `${tileName(w.tile)}: 役なし(ロン不可)`
          : `${tileName(w.tile)}: ${w.yakuNames.slice(0, 3).join('・')}で約${w.points}点`
      )
      .join(' / '),
    ruleId: 'machi',
    tiles: waits.map((w) => w.tile),
  }),

  targetYaku: (name: string, reason: string, yakuId: string): AdviceItem => ({
    proposal: `狙い目の役: ${name}`,
    reason,
    ruleId: yakuId,
  }),

  ponSuggest: (tile: Tile, yakuName: string): AdviceItem => ({
    proposal: `${tileName(tile)}をポンしましょう。`,
    reason:
      `${tileName(tile)}は${yakuName}になる牌なので、鳴いても役が確保できて手も早くなります。`,
    ruleId: 'rule-naki-tradeoff',
    tiles: [tile],
  }),

  callSkipSuggest: (type: string): AdviceItem => ({
    proposal: `この${type}は見送り(スルー)がおすすめです。`,
    reason:
      '鳴くとリーチやツモの役を失い、役なしであがれなくなる恐れがあるからです。' +
      '役が確定している鳴き(役牌のポンなど)以外は、初心者のうちは我慢が安全です。',
    ruleId: 'rule-naki-tradeoff',
  }),

  dangerNote: (riichiPlayers: string[]): AdviceItem => ({
    proposal: `${riichiPlayers.join('・')}がリーチ中。捨て牌に注意。`,
    reason:
      'リーチした人の河にある牌と同じ牌は安全です(フリテンでロンされない)。' +
      '手を進めるか安全牌を切るか、点数と相談しましょう。',
    ruleId: 'rule-safety',
  }),
};
