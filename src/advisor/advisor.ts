/**
 * advisor/advisor.ts — 手牌解析と助言生成(読み取り専用)
 * ゲーム状態は一切変更しない。すべての出力は AdviceItem(提案+理由+根拠ルールID)。
 */
import type { Tile } from '../core/types';
import {
  isDragon, isHonor, isSuited, isYaochuu, suitOf, tileName, toCounts, windTile,
} from '../core/tiles';
import { analyzeDiscards, shanten, waitTiles } from '../core/shanten';
import { evaluateWin } from '../core/yaku';
import type { GameState } from '../engine/game';
import { getLegalActions, isFuriten, playerWaits, seatWind, visibleCounts } from '../engine/game';
import { t, type AdviceItem } from './templates';

export interface Advice {
  items: AdviceItem[];
  /** ハイライトすべき打牌候補 */
  recommendedDiscard: Tile | null;
  /** いま狙える役の id(役図鑑ハイライト用) */
  targetYakuIds: string[];
}

const NAMES = ['あなた', 'CPU 壱', 'CPU 弐', 'CPU 参'];

/** 手番時の助言(Lv1 常時 / Lv2 ボタン押下時) */
export function getTurnAdvice(state: GameState, player: number): Advice {
  const items: AdviceItem[] = [];
  const p = state.players[player];
  const legal = getLegalActions(state, player);
  const counts = toCounts(p.hand.concealed);
  const meldCount = p.hand.melds.length;

  // ツモあがれる?
  const canTsumo = legal.turn.some((a) => a.type === 'tsumo');
  if (canTsumo) {
    const ctx = makeCtx(state, player);
    const win = evaluateWin(ctx, player === state.dealer);
    items.push(t.tsumoWin(win ? win.yaku.map((y) => y.name) : []));
    return { items, recommendedDiscard: null, targetYakuIds: [] };
  }

  // 狙える役
  const targets = detectTargetYaku(state, player);
  for (const target of targets.slice(0, 2)) {
    items.push(t.targetYaku(target.name, target.reason, target.id));
  }

  // 打牌候補
  const visible = visibleCounts(state, player);
  const analysis = analyzeDiscards(counts, meldCount, visible).sort(
    (a, b) => a.shantenAfter - b.shantenAfter || b.usefulCount - a.usefulCount
  );
  let recommended: Tile | null = null;
  if (analysis.length > 0) {
    const best = analysis[0];
    recommended = best.discard;
    const why = discardWhy(counts, best.discard);
    items.push(
      t.discardBest(best.discard, best.shantenAfter, best.usefulTiles.length, best.usefulCount, why.text, why.ruleId)
    );
  }

  // リーチできる?
  const riichiDiscards = legal.turn.filter((a) => a.type === 'discard' && a.riichi);
  if (riichiDiscards.length > 0) {
    if (isFuriten(state, player)) {
      items.push(t.riichiFuritenWarn());
    } else {
      const afterCounts = [...counts];
      const rd = riichiDiscards.find((a) => a.type === 'discard' && a.tile === recommended) ?? riichiDiscards[0];
      if (rd.type === 'discard') {
        afterCounts[rd.tile]--;
        items.push(t.riichiSuggest(waitTiles(afterCounts, meldCount)));
        afterCounts[rd.tile]++;
      }
    }
  }

  // テンパイ情報(待ちごとの役と点数)
  const waits13 = playerWaits(state, player);
  if (waits13.length > 0 && p.hand.drawn === null) {
    items.push(waitsAdvice(state, player, waits13));
  }

  // 他家のリーチ警告
  const riichiPlayers = state.players
    .map((pl, i) => ({ pl, i }))
    .filter((x) => x.i !== player && x.pl.riichi)
    .map((x) => NAMES[x.i]);
  if (riichiPlayers.length > 0) {
    items.push(t.dangerNote(riichiPlayers));
  }

  return { items, recommendedDiscard: recommended, targetYakuIds: targets.map((x) => x.id) };
}

/** 14枚時にテンパイへの警告だけ返す(Lv2 の自動警告用) */
export function getWarnings(state: GameState, player: number): AdviceItem[] {
  const items: AdviceItem[] = [];
  const legal = getLegalActions(state, player);
  const riichiPossible = legal.turn.some((a) => a.type === 'discard' && a.riichi);
  if (riichiPossible && isFuriten(state, player)) {
    items.push(t.riichiFuritenWarn());
  }
  // 役なしテンパイ(リーチしないとロンできない)
  const p = state.players[player];
  if (riichiPossible) {
    const counts = toCounts(p.hand.concealed);
    const best = analyzeDiscards(counts, p.hand.melds.length)
      .filter((a) => a.shantenAfter === 0)
      .sort((a, b) => b.usefulCount - a.usefulCount)[0];
    if (best) {
      counts[best.discard]--;
      const waits = waitTiles(counts, p.hand.melds.length);
      const allNoYaku = waits.every((w) => {
        const ctx = makeCtx(state, player, w);
        return evaluateWin(ctx, player === state.dealer) === null;
      });
      counts[best.discard]++;
      if (allNoYaku && waits.length > 0) items.push(t.noYakuWarn());
    }
  }
  return items;
}

/** 反応(ロン・ポン・チー)時の助言 */
export function getReactionAdvice(state: GameState, player: number): Advice {
  const items: AdviceItem[] = [];
  const legal = getLegalActions(state, player).reaction;
  const r = state.reaction;
  if (!r) return { items, recommendedDiscard: null, targetYakuIds: [] };

  if (legal.some((a) => a.type === 'ron')) {
    const ctx = makeCtx(state, player, r.tile);
    const win = evaluateWin(ctx, player === state.dealer);
    items.push(t.ronWin(win ? win.yaku.map((y) => y.name) : []));
    return { items, recommendedDiscard: null, targetYakuIds: [] };
  }

  const canPon = legal.some((a) => a.type === 'pon');
  if (canPon) {
    const yn = yakuhaiName(state, player, r.tile);
    if (yn) {
      items.push(t.ponSuggest(r.tile, yn));
    } else {
      items.push(t.callSkipSuggest('ポン'));
    }
  }
  if (legal.some((a) => a.type === 'chi')) {
    items.push(t.callSkipSuggest('チー'));
  }
  return { items, recommendedDiscard: null, targetYakuIds: [] };
}

// ---------------------------------------------------------------- 内部

/** 役牌なら役の名前を返す(役牌でなければ null) */
function yakuhaiName(state: GameState, player: number, tile: Tile): string | null {
  if (isDragon(tile)) return `役牌(${tileName(tile)})`;
  if (tile === windTile(seatWind(state, player))) return `役牌(自風の${tileName(tile)})`;
  if (tile === windTile(state.roundWind)) return `役牌(場風の${tileName(tile)})`;
  return null;
}

function makeCtx(state: GameState, player: number, ronTile?: Tile) {
  const p = state.players[player];
  const tsumo = ronTile === undefined;
  const winTile = ronTile ?? p.hand.drawn ?? p.hand.concealed[p.hand.concealed.length - 1];
  return {
    concealed: tsumo ? [...p.hand.concealed] : [...p.hand.concealed, winTile],
    melds: p.hand.melds,
    winTile,
    tsumo,
    riichi: p.riichi,
    doubleRiichi: p.doubleRiichi,
    ippatsu: p.ippatsu,
    seatWind: seatWind(state, player),
    roundWind: state.roundWind,
    lastTile: false,
    rinshan: false,
    chankan: false,
    doraIndicators: state.wall.doraIndicators,
    uraIndicators: [],
    firstDraw: false,
    dealer: player === state.dealer,
  };
}

function discardWhy(counts: number[], tile: Tile): { text: string; ruleId: string } {
  if (isHonor(tile) && counts[tile] === 1) {
    return { text: t.reasonIsolatedHonor(tile), ruleId: 'rule-isolated' };
  }
  if (isSuited(tile)) {
    const n = tile % 9;
    let neighbors = 0;
    for (let d = -2; d <= 2; d++) {
      if (d === 0) continue;
      const m = n + d;
      if (m >= 0 && m <= 8 && counts[tile + d] > 0) neighbors++;
    }
    if (neighbors === 0 && counts[tile] === 1) {
      return { text: t.reasonIsolated(tile), ruleId: 'rule-isolated' };
    }
  }
  return { text: t.reasonKeepShape(), ruleId: 'rule-4sets1pair' };
}

function waitsAdvice(state: GameState, player: number, waits: Tile[]): AdviceItem {
  const infos = waits.map((w) => {
    const ctx = makeCtx(state, player, w);
    const win = evaluateWin(ctx, player === state.dealer);
    return {
      tile: w,
      yakuNames: win ? win.yaku.map((y) => y.name) : [],
      points: win ? win.total : null,
    };
  });
  return t.waitsInfo(infos);
}

interface TargetYaku {
  id: string;
  name: string;
  reason: string;
}

/** いまの手牌から現実的に狙える役(頻出・簡単なものから) */
export function detectTargetYaku(state: GameState, player: number): TargetYaku[] {
  const p = state.players[player];
  const counts = toCounts(p.hand.concealed);
  const allTiles = [...p.hand.concealed, ...p.hand.melds.flatMap((m) => m.tiles)];
  const menzen = p.hand.melds.every((m) => m.type === 'ankan');
  const out: TargetYaku[] = [];

  // 役牌
  const valueTiles: Tile[] = [31, 32, 33, windTile(seatWind(state, player)), windTile(state.roundWind)];
  for (const vt of [...new Set(valueTiles)]) {
    if (counts[vt] >= 2) {
      const id = vt === 31 ? 'yakuhai-haku' : vt === 32 ? 'yakuhai-hatsu' : vt === 33 ? 'yakuhai-chun'
        : vt === windTile(seatWind(state, player)) ? 'yakuhai-seat' : 'yakuhai-round';
      out.push({
        id,
        name: `役牌(${tileName(vt)})`,
        reason:
          `${tileName(vt)}が${counts[vt]}枚あります。もう${3 - counts[vt]}枚で、それだけであがれる役になります。` +
          'ポンで揃えてもよいので、いちばん手軽な役です。',
      });
    }
  }

  // タンヤオ
  const yaochuuCount = allTiles.filter(isYaochuu).length;
  if (yaochuuCount <= 3) {
    out.push({
      id: 'tanyao',
      name: 'タンヤオ',
      reason:
        `1・9・字牌が${yaochuuCount}枚しかありません。それらを捨てて2〜8だけにすれば、` +
        '鳴いても消えない役(タンヤオ)が付きます。',
    });
  }

  // ホンイツ
  for (const su of ['m', 'p', 's'] as const) {
    const suitCount = allTiles.filter((x) => isSuited(x) && suitOf(x) === su).length;
    const honorCount = allTiles.filter(isHonor).length;
    if (suitCount + honorCount >= 10 && suitCount >= 6) {
      const suitName = su === 'm' ? '萬子' : su === 'p' ? '筒子' : '索子';
      out.push({
        id: 'honitsu',
        name: 'ホンイツ',
        reason:
          `${suitName}と字牌に寄っています(${suitCount + honorCount}枚)。` +
          `他の種類を捨てて${suitName}+字牌だけにすると3翻の大きな役になります。`,
      });
      break;
    }
  }

  // 七対子・トイトイ
  let pairs = 0;
  let triples = 0;
  for (let x = 0; x < 34; x++) {
    if (counts[x] >= 3) triples++;
    else if (counts[x] === 2) pairs++;
  }
  if (menzen && pairs + triples >= 4 && p.hand.melds.length === 0) {
    out.push({
      id: 'chiitoi',
      name: '七対子',
      reason:
        `對子(2枚組)が${pairs + triples}組あります。7組そろえる特殊な形(七対子)が狙えます。` +
        '3枚目を引いた牌は使えないので注意。',
    });
  }
  if (pairs + triples >= 4 && triples >= 1) {
    out.push({
      id: 'toitoi',
      name: 'トイトイ',
      reason:
        '同じ牌のペアが多い手です。すべて刻子(3枚組)でそろえるとトイトイ(2翻)。ポンを使って進められます。',
    });
  }

  // 基本方針: リーチ(門前なら常に最後の選択肢として)
  if (menzen) {
    out.push({
      id: 'riichi',
      name: 'リーチ',
      reason:
        '鳴かずに進めれば、テンパイした時に「リーチ」と宣言するだけで役が付きます。' +
        '特別な役を狙わなくても、これがいちばん確実なあがり方です。',
    });
  }

  return out;
}

/** いまの手で成立している/狙える役 id(役図鑑のハイライト用) */
export function achievableYakuIds(state: GameState, player: number): string[] {
  return detectTargetYaku(state, player).map((x) => x.id);
}

/** 何待ち表示(Lv1): 待ち牌ごとの役と概算点数(読み取り専用) */
export function getWaitsInfo(state: GameState, player: number): AdviceItem | null {
  const waits = playerWaits(state, player);
  if (waits.length === 0) return null;
  return waitsAdvice(state, player, waits);
}

/** シャンテン数(UI 表示用の薄いラッパ) */
export function playerShanten(state: GameState, player: number): number {
  const p = state.players[player];
  return shanten(toCounts(p.hand.concealed), p.hand.melds.length);
}
