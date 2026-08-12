/**
 * core/score.ts — 符・翻から点数を計算
 */

export interface PointsResult {
  /** 基本点(fu × 2^(2+han)、切り上げ前) */
  base: number;
  limitName: string | null;
  /** 和了者の獲得合計点 */
  total: number;
  payments: { fromDealer?: number; fromNonDealer?: number; ron?: number };
}

function roundUp100(x: number): number {
  return Math.ceil(x / 100) * 100;
}

/**
 * 点数計算。
 * @param han 翻数(ドラ込み)
 * @param fu 符(切り上げ済み)
 * @param dealer 和了者が親か
 * @param tsumo ツモ和了か
 * @param yakumanCount 役満数(1以上なら han/fu は無視)
 */
export function computePoints(
  han: number,
  fu: number,
  dealer: boolean,
  tsumo: boolean,
  yakumanCount = 0
): PointsResult {
  let base: number;
  let limitName: string | null = null;

  if (yakumanCount > 0) {
    base = 8000 * yakumanCount;
    limitName = yakumanCount > 1 ? `${yakumanCount}倍役満` : '役満';
  } else if (han >= 13) {
    base = 8000;
    limitName = '数え役満';
  } else if (han >= 11) {
    base = 6000;
    limitName = '三倍満';
  } else if (han >= 8) {
    base = 4000;
    limitName = '倍満';
  } else if (han >= 6) {
    base = 3000;
    limitName = '跳満';
  } else {
    base = fu * Math.pow(2, 2 + han);
    if (base > 2000) {
      base = 2000;
      limitName = '満貫';
    }
  }

  const payments: PointsResult['payments'] = {};
  let total: number;
  if (tsumo) {
    if (dealer) {
      const each = roundUp100(base * 2);
      payments.fromNonDealer = each;
      total = each * 3;
    } else {
      const fromDealer = roundUp100(base * 2);
      const fromNonDealer = roundUp100(base);
      payments.fromDealer = fromDealer;
      payments.fromNonDealer = fromNonDealer;
      total = fromDealer + fromNonDealer * 2;
    }
  } else {
    const ron = roundUp100(base * (dealer ? 6 : 4));
    payments.ron = ron;
    total = ron;
  }
  return { base, limitName, total, payments };
}

/** 符の切り上げ(10符単位) */
export function roundUpFu(fu: number): number {
  return Math.ceil(fu / 10) * 10;
}
