/**
 * engine/rules.ts — ルール設定
 *
 * 【対応済み】
 * - 喰いタン(kuitan)・後付けあり
 * - フリテン(永続・同巡・リーチ後永続)
 * - 海底摸月・河底撈魚・嶺上開花・槍槓(加槓に対する)
 * - カンドラ即めくり(暗槓・明槓・加槓とも成立時に即公開)
 * - ダブルリーチ・一発・裏ドラ
 * - 流局時のノーテン罰符(場3000)・親のテンパイ連荘・本場・供託
 * - 頭ハネ(同時ロンは discarder から反時計回りで最も近い1人のみ)
 *
 * 【未対応(初期リリースでは簡略化)】
 * - 赤ドラ・割れ目などのローカルルール
 * - 喰い替え禁止(現状は許容)
 * - 国士無双の暗槓槍槓
 * - 九種九牌・四風連打・四家リーチ・四槓散了などの途中流局
 * - 流し満貫
 * - 包(パオ)
 * - トビ終了は対応済み(0点未満で終局)
 */

export interface Rules {
  /** 東風戦 or 半荘戦 */
  gameLength: 'tonpuu' | 'hanchan';
  /** 喰いタンあり */
  kuitan: boolean;
  /** 開始持ち点 */
  startScore: number;
  /** リーチに必要な最低点 */
  riichiCost: number;
  /** 連荘の上限(無限ループ防止。通常プレイでは実質無制限) */
  maxHands: number;
}

export const DEFAULT_RULES: Rules = {
  gameLength: 'tonpuu',
  kuitan: true,
  startScore: 25000,
  riichiCost: 1000,
  maxHands: 50,
};
