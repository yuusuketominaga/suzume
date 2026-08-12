/**
 * core/yaku.ts — 役判定と和了評価
 * evaluateWin(ctx) が唯一の入口。役がなければ null。
 */
import type { Decomposition, DecompSet, ScoreResult, Tile, WinContext, YakuHit } from './types';
import { allDecompositions } from './agari';
import {
  CHUN, HAKU, HATSU, doraFromIndicator, isDragon, isHonor, isSuited, isTerminal, isYaochuu,
  numOf, suitOf, toCounts, windTile,
} from './tiles';
import { computePoints, roundUpFu } from './score';

/** 待ちの形 */
type WaitKind = 'ryanmen' | 'kanchan' | 'penchan' | 'shanpon' | 'tanki';

interface WaitOption {
  kind: WaitKind;
  /** 待ちが完成させた面子の decomp 内 index(tanki は -1) */
  setIndex: number;
}

/** winTile が分解のどこを完成させたか、あり得る解釈を列挙 */
function waitOptions(decomp: Decomposition, winTile: Tile, meldCount: number): WaitOption[] {
  const opts: WaitOption[] = [];
  if (decomp.kind !== 'standard') return [{ kind: 'tanki', setIndex: -1 }];
  decomp.sets.forEach((s, i) => {
    if (s.open || s.kan) return; // 副露・カンは和了牌を含まない
    if (s.kind === 'triplet' && s.tile === winTile) {
      opts.push({ kind: 'shanpon', setIndex: i });
    }
    if (s.kind === 'run') {
      const r = s.tile;
      if (winTile === r || winTile === r + 1 || winTile === r + 2) {
        if (winTile === r + 1) {
          opts.push({ kind: 'kanchan', setIndex: i });
        } else if (winTile === r && numOf(r + 1) === 8) {
          opts.push({ kind: 'penchan', setIndex: i }); // 89 持ちで 7 待ち
        } else if (winTile === r + 2 && numOf(r) === 1) {
          opts.push({ kind: 'penchan', setIndex: i }); // 12 持ちで 3 待ち
        } else {
          opts.push({ kind: 'ryanmen', setIndex: i });
        }
      }
    }
  });
  if (decomp.pair === winTile) opts.push({ kind: 'tanki', setIndex: -1 });
  return opts.length > 0 ? opts : [{ kind: 'tanki', setIndex: -1 }];
}

interface EvalOne {
  yaku: YakuHit[];
  han: number;
  fu: number;
  yakumanCount: number;
}

function isYakuhaiPair(pair: Tile, ctx: WinContext): number {
  let fu = 0;
  if (isDragon(pair)) fu += 2;
  if (pair === windTile(ctx.seatWind)) fu += 2;
  if (pair === windTile(ctx.roundWind)) fu += 2;
  return fu;
}

/** 1つの分解+待ち解釈について役と符を評価 */
function evaluateDecomp(ctx: WinContext, decomp: Decomposition, wait: WaitOption): EvalOne {
  const menzen = ctx.melds.every((m) => m.type === 'ankan');
  const yaku: YakuHit[] = [];
  const yakuman: YakuHit[] = [];
  const allTilesList: Tile[] = [
    ...ctx.concealed,
    ...ctx.melds.flatMap((m) => m.tiles),
  ];

  // ---------- 役満 ----------
  if (decomp.kind === 'kokushi') {
    yakuman.push({ id: 'kokushi', name: '国士無双', han: 13, yakuman: true });
  }
  if (decomp.kind === 'standard') {
    const sets = decomp.sets;
    const triplets = sets.filter((s) => s.kind === 'triplet');
    // 暗刻数(ロンで完成した刻子は明刻扱い)
    const concealedTriplets = triplets.filter((s, _i) => {
      const idx = sets.indexOf(s);
      if (s.open) return false;
      if (!ctx.tsumo && wait.kind === 'shanpon' && idx === wait.setIndex) return false;
      return true;
    });
    if (concealedTriplets.length === 4) {
      yakuman.push({ id: 'suuankou', name: '四暗刻', han: 13, yakuman: true });
    }
    const dragonTriplets = triplets.filter((s) => isDragon(s.tile));
    if (dragonTriplets.length === 3) {
      yakuman.push({ id: 'daisangen', name: '大三元', han: 13, yakuman: true });
    }
    const windTriplets = triplets.filter((s) => s.tile >= 27 && s.tile <= 30);
    if (windTriplets.length === 4) {
      yakuman.push({ id: 'daisuushii', name: '大四喜', han: 13, yakuman: true });
    } else if (windTriplets.length === 3 && decomp.pair >= 27 && decomp.pair <= 30) {
      yakuman.push({ id: 'shousuushii', name: '小四喜', han: 13, yakuman: true });
    }
    const kans = sets.filter((s) => s.kan);
    if (kans.length === 4) {
      yakuman.push({ id: 'suukantsu', name: '四槓子', han: 13, yakuman: true });
    }
    // 九蓮宝燈(門前チンイツで 1112345678999 + 1枚)
    if (menzen && ctx.melds.length === 0) {
      const suits = new Set(allTilesList.map(suitOf));
      if (suits.size === 1 && !suits.has('z')) {
        const c = toCounts(ctx.concealed);
        const base = allTilesList[0] - (numOf(allTilesList[0]) - 1);
        let ok = true;
        for (let n = 0; n < 9; n++) {
          const needed = n === 0 || n === 8 ? 3 : 1;
          if (c[base + n] < needed) ok = false;
        }
        if (ok) yakuman.push({ id: 'chuuren', name: '九蓮宝燈', han: 13, yakuman: true });
      }
    }
  }
  if (allTilesList.every(isHonor)) {
    yakuman.push({ id: 'tsuuiisou', name: '字一色', han: 13, yakuman: true });
  }
  if (allTilesList.every(isTerminal)) {
    yakuman.push({ id: 'chinroutou', name: '清老頭', han: 13, yakuman: true });
  }
  {
    const GREEN = new Set<Tile>([19, 20, 21, 23, 25, HATSU]); // 23468索+發
    if (allTilesList.every((t) => GREEN.has(t))) {
      yakuman.push({ id: 'ryuuiisou', name: '緑一色', han: 13, yakuman: true });
    }
  }
  if (ctx.firstDraw && ctx.tsumo && ctx.melds.length === 0) {
    yakuman.push(
      ctx.dealer
        ? { id: 'tenhou', name: '天和', han: 13, yakuman: true }
        : { id: 'chihou', name: '地和', han: 13, yakuman: true }
    );
  }

  if (yakuman.length > 0) {
    return { yaku: yakuman, han: 13 * yakuman.length, fu: 0, yakumanCount: yakuman.length };
  }

  // ---------- 通常役 ----------
  if (ctx.riichi && !ctx.doubleRiichi) yaku.push({ id: 'riichi', name: 'リーチ', han: 1 });
  if (ctx.doubleRiichi) yaku.push({ id: 'double-riichi', name: 'ダブルリーチ', han: 2 });
  if (ctx.ippatsu) yaku.push({ id: 'ippatsu', name: '一発', han: 1 });
  if (menzen && ctx.tsumo) yaku.push({ id: 'tsumo', name: '門前清自摸和', han: 1 });
  if (ctx.lastTile && ctx.tsumo) yaku.push({ id: 'haitei', name: '海底摸月', han: 1 });
  if (ctx.lastTile && !ctx.tsumo) yaku.push({ id: 'houtei', name: '河底撈魚', han: 1 });
  if (ctx.rinshan) yaku.push({ id: 'rinshan', name: '嶺上開花', han: 1 });
  if (ctx.chankan) yaku.push({ id: 'chankan', name: '槍槓', han: 1 });

  // タンヤオ
  if (allTilesList.every((t) => !isYaochuu(t))) {
    yaku.push({ id: 'tanyao', name: 'タンヤオ(断么九)', han: 1 });
  }

  if (decomp.kind === 'chiitoi') {
    yaku.push({ id: 'chiitoi', name: '七対子', han: 2 });
  }

  let pinfu = false;
  if (decomp.kind === 'standard') {
    const sets = decomp.sets;
    const runs = sets.filter((s) => s.kind === 'run');
    const triplets = sets.filter((s) => s.kind === 'triplet');

    // ピンフ
    if (
      menzen &&
      ctx.melds.length === 0 &&
      runs.length === 4 &&
      isYakuhaiPair(decomp.pair, ctx) === 0 &&
      wait.kind === 'ryanmen'
    ) {
      pinfu = true;
      yaku.push({ id: 'pinfu', name: 'ピンフ(平和)', han: 1 });
    }

    // 役牌
    for (const s of triplets) {
      if (s.tile === HAKU) yaku.push({ id: 'yakuhai-haku', name: '役牌(白)', han: 1 });
      if (s.tile === HATSU) yaku.push({ id: 'yakuhai-hatsu', name: '役牌(發)', han: 1 });
      if (s.tile === CHUN) yaku.push({ id: 'yakuhai-chun', name: '役牌(中)', han: 1 });
      if (s.tile === windTile(ctx.seatWind))
        yaku.push({ id: 'yakuhai-seat', name: `役牌(自風・${['東', '南', '西', '北'][ctx.seatWind]})`, han: 1 });
      if (s.tile === windTile(ctx.roundWind))
        yaku.push({ id: 'yakuhai-round', name: `役牌(場風・${['東', '南', '西', '北'][ctx.roundWind]})`, han: 1 });
    }

    // 一盃口・二盃口(門前のみ)
    if (menzen) {
      const runKeys = new Map<number, number>();
      for (const r of runs) runKeys.set(r.tile, (runKeys.get(r.tile) ?? 0) + 1);
      let dupPairs = 0;
      for (const n of runKeys.values()) dupPairs += Math.floor(n / 2);
      if (dupPairs >= 2) yaku.push({ id: 'ryanpeikou', name: '二盃口', han: 3 });
      else if (dupPairs === 1) yaku.push({ id: 'iipeiko', name: '一盃口', han: 1 });
    }

    // 三色同順
    {
      const bySuitStart = new Set(runs.map((r) => `${suitOf(r.tile)}${numOf(r.tile)}`));
      for (let n = 1; n <= 7; n++) {
        if (bySuitStart.has(`m${n}`) && bySuitStart.has(`p${n}`) && bySuitStart.has(`s${n}`)) {
          yaku.push({ id: 'sanshoku', name: '三色同順', han: menzen ? 2 : 1 });
          break;
        }
      }
    }
    // 三色同刻
    {
      const bySuitNum = new Set(
        triplets.filter((s) => isSuited(s.tile)).map((s) => `${suitOf(s.tile)}${numOf(s.tile)}`)
      );
      for (let n = 1; n <= 9; n++) {
        if (bySuitNum.has(`m${n}`) && bySuitNum.has(`p${n}`) && bySuitNum.has(`s${n}`)) {
          yaku.push({ id: 'sanshoku-doukou', name: '三色同刻', han: 2 });
          break;
        }
      }
    }
    // 一気通貫
    {
      for (const su of ['m', 'p', 's'] as const) {
        const starts = new Set(runs.filter((r) => suitOf(r.tile) === su).map((r) => numOf(r.tile)));
        if (starts.has(1) && starts.has(4) && starts.has(7)) {
          yaku.push({ id: 'ittsuu', name: '一気通貫', han: menzen ? 2 : 1 });
          break;
        }
      }
    }
    // チャンタ / 純チャン(順子を1つ以上含むこと)
    {
      const setHasYao = (s: DecompSet) =>
        s.kind === 'run' ? numOf(s.tile) === 1 || numOf(s.tile) === 7 : isYaochuu(s.tile);
      if (runs.length >= 1 && sets.every(setHasYao) && isYaochuu(decomp.pair)) {
        const anyHonor = sets.some((s) => s.kind === 'triplet' && isHonor(s.tile)) || isHonor(decomp.pair);
        if (anyHonor) yaku.push({ id: 'chanta', name: 'チャンタ(混全帯么九)', han: menzen ? 2 : 1 });
        else yaku.push({ id: 'junchan', name: '純チャン(純全帯么九)', han: menzen ? 3 : 2 });
      }
    }
    // トイトイ
    if (triplets.length === 4) {
      yaku.push({ id: 'toitoi', name: 'トイトイ(対々和)', han: 2 });
    }
    // 三暗刻
    {
      const concealedCount = sets.filter((s, i) => {
        if (s.kind !== 'triplet' || s.open) return false;
        if (!ctx.tsumo && wait.kind === 'shanpon' && i === wait.setIndex) return false;
        return true;
      }).length;
      if (concealedCount === 3) yaku.push({ id: 'sanankou', name: '三暗刻', han: 2 });
    }
    // 三槓子
    if (sets.filter((s) => s.kan).length === 3) {
      yaku.push({ id: 'sankantsu', name: '三槓子', han: 2 });
    }
    // 小三元
    {
      const dragonTris = triplets.filter((s) => isDragon(s.tile)).length;
      if (dragonTris === 2 && isDragon(decomp.pair)) {
        yaku.push({ id: 'shousangen', name: '小三元', han: 2 });
      }
    }
  }

  // 混老頭(七対子とも複合)
  if (allTilesList.every(isYaochuu) && allTilesList.some(isHonor) && allTilesList.some(isTerminal)) {
    yaku.push({ id: 'honroutou', name: '混老頭', han: 2 });
  }

  // ホンイツ / チンイツ
  {
    const suits = new Set(allTilesList.filter(isSuited).map(suitOf));
    const hasHonor = allTilesList.some(isHonor);
    if (suits.size === 1) {
      if (hasHonor) yaku.push({ id: 'honitsu', name: 'ホンイツ(混一色)', han: menzen ? 3 : 2 });
      else yaku.push({ id: 'chinitsu', name: 'チンイツ(清一色)', han: menzen ? 6 : 5 });
    }
  }

  // 役なしなら終了(ドラは役にならない)
  if (yaku.length === 0) {
    return { yaku: [], han: 0, fu: 0, yakumanCount: 0 };
  }

  // ---------- ドラ ----------
  const doraTiles = ctx.doraIndicators.map(doraFromIndicator);
  let doraCount = 0;
  for (const t of allTilesList) if (doraTiles.includes(t)) doraCount++;
  if (doraCount > 0) yaku.push({ id: 'dora', name: 'ドラ', han: doraCount });
  if (ctx.riichi || ctx.doubleRiichi) {
    const uraTiles = ctx.uraIndicators.map(doraFromIndicator);
    let uraCount = 0;
    for (const t of allTilesList) if (uraTiles.includes(t)) uraCount++;
    if (uraCount > 0) yaku.push({ id: 'ura-dora', name: '裏ドラ', han: uraCount });
  }

  // ---------- 符 ----------
  let fu: number;
  if (decomp.kind === 'chiitoi') {
    fu = 25;
  } else if (pinfu) {
    fu = ctx.tsumo ? 20 : 30;
  } else {
    fu = 20;
    if (menzen && !ctx.tsumo) fu += 10;
    if (ctx.tsumo) fu += 2;
    for (let i = 0; i < decomp.sets.length; i++) {
      const s = decomp.sets[i];
      if (s.kind !== 'triplet') continue;
      const yao = isYaochuu(s.tile);
      let openTriplet = s.open;
      if (!ctx.tsumo && wait.kind === 'shanpon' && i === wait.setIndex) openTriplet = true;
      if (s.kan) {
        fu += (s.open ? 8 : 16) * (yao ? 2 : 1);
      } else {
        fu += (openTriplet ? 2 : 4) * (yao ? 2 : 1);
      }
    }
    fu += isYakuhaiPair(decomp.pair, ctx);
    if (wait.kind === 'kanchan' || wait.kind === 'penchan' || wait.kind === 'tanki') fu += 2;
    if (!menzen && fu === 20) fu = 30; // 喰いピンフ形は30符
    fu = roundUpFu(fu);
  }

  const han = yaku.reduce((sum, y) => sum + y.han, 0);
  return { yaku, han, fu, yakumanCount: 0 };
}

/**
 * 和了評価の入口。全分解×全待ち解釈から最高得点を選ぶ。
 * 役がない(ドラのみ含む)場合は null。
 */
export function evaluateWin(ctx: WinContext, dealer: boolean): ScoreResult | null {
  const decomps = allDecompositions(ctx.concealed, ctx.melds);
  if (decomps.length === 0) return null;

  let best: EvalOne | null = null;
  let bestPoints = -1;
  for (const d of decomps) {
    for (const w of waitOptions(d, ctx.winTile, ctx.melds.length)) {
      const e = evaluateDecomp(ctx, d, w);
      if (e.yaku.length === 0) continue;
      const pts = computePoints(e.han, e.fu, dealer, ctx.tsumo, e.yakumanCount).total;
      if (
        pts > bestPoints ||
        (pts === bestPoints && best !== null && (e.han > best.han || (e.han === best.han && e.fu > best.fu)))
      ) {
        best = e;
        bestPoints = pts;
      }
    }
  }
  if (!best) return null;

  const pts = computePoints(best.han, best.fu, dealer, ctx.tsumo, best.yakumanCount);
  return {
    yaku: best.yaku,
    han: best.han,
    fu: best.fu,
    yakumanCount: best.yakumanCount,
    total: pts.total,
    payments: pts.payments,
    limitName: pts.limitName,
  };
}

/**
 * 「この牌であがれるか+役があるか」の簡易チェック(engine のロン/ツモ可否判定用)
 */
export function canWin(ctx: WinContext, dealer: boolean): ScoreResult | null {
  return evaluateWin(ctx, dealer);
}
