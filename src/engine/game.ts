/**
 * engine/game.ts — ゲーム進行の状態機械
 *
 * 唯一の真実。UI・CPU・advisor は getLegalActions() の結果を消費するだけで、
 * ルール判定をここ以外に書かない。
 */
import type { Meld, ScoreResult, Tile, Wind, WinContext } from '../core/types';
import { toCounts, windTile } from '../core/tiles';
import { buildWall, createRng, revealKanDora, type Wall } from '../core/wall';
import {
  addAnkan, addChi, addKakan, addMinkan, addPon, createHand, discard as handDiscard,
  draw as handDraw, isMenzen, removeTile, type Hand,
} from '../core/hand';
import { shanten, waitTiles } from '../core/shanten';
import { evaluateWin } from '../core/yaku';
import type { LegalActions, ReactionAction, TurnAction } from './actions';
import { DEFAULT_RULES, type Rules } from './rules';

// ---------------------------------------------------------------- 型

export interface PlayerState {
  hand: Hand;
  /** 河(捨て牌。鳴かれた牌も表示用に残し claimed でマーク) */
  discards: Tile[];
  /** 鳴かれて河から消えた捨て牌 index */
  claimed: number[];
  /** ツモ切りだった捨て牌 index(ふりかえり用) */
  tsumogiri: number[];
  riichi: boolean;
  doubleRiichi: boolean;
  /** リーチ宣言牌の discards index(-1: 未リーチ) */
  riichiIndex: number;
  ippatsu: boolean;
  score: number;
  /** リーチ後の見逃しによる永続フリテン */
  riichiFuriten: boolean;
  /** 同巡フリテン(次の自分のツモまで) */
  tempFuriten: boolean;
  /** この局で一度でもツモったか(地和判定用) */
  hasDrawn: boolean;
}

export interface WinDecl {
  player: number;
  /** ロンなら放銃者。ツモなら null */
  from: number | null;
  result: ScoreResult;
  winTile: Tile;
  /** 和了時の手牌スナップショット(結果表示用) */
  hand: Hand;
  uraIndicators: Tile[];
  /** 供託・本場込みの最終獲得点 */
  totalWithBonus: number;
}

export interface HandResult {
  type: 'win' | 'ryuukyoku';
  wins: WinDecl[];
  /** 流局時のテンパイ者 */
  tenpai: number[];
  /** この局での点数変動(index=座席) */
  scoreDelta: number[];
}

export type GameEvent =
  | { kind: 'deal'; dealer: number }
  | { kind: 'draw'; player: number; tile: Tile; live: number }
  | { kind: 'discard'; player: number; tile: Tile; riichi: boolean; tsumogiri: boolean; shantenAfter: number }
  | { kind: 'call'; player: number; meldType: string; tile: Tile; from: number }
  | { kind: 'kan'; player: number; tile: Tile; kanType: string }
  | { kind: 'win'; player: number; from: number | null; result: ScoreResult; winTile: Tile }
  | { kind: 'ryuukyoku'; tenpai: number[] }
  | { kind: 'skippedRon'; player: number; tile: Tile };

export type Phase = 'turn' | 'reaction' | 'handEnd' | 'end';

export interface ReactionState {
  /** 打牌者(加槓なら加槓者) */
  from: number;
  tile: Tile;
  /** 加槓への槍槓ロン待ちか */
  chankan: boolean;
  /** まだ応答していないプレイヤー */
  pending: number[];
  /** 応答済みの選択 */
  responses: { player: number; action: ReactionAction }[];
  /** 打牌にリーチ宣言が付いていたか */
  riichiDeclared: boolean;
}

export interface GameState {
  rules: Rules;
  seed: number;
  /** 場風 */
  roundWind: Wind;
  /** 局番号(1-4) */
  handNumber: number;
  honba: number;
  riichiSticks: number;
  /** 親の座席 */
  dealer: number;
  /** 手番 */
  turn: number;
  phase: Phase;
  players: PlayerState[];
  wall: Wall;
  reaction: ReactionState | null;
  /** 直近のツモが海底牌か */
  isLastDraw: boolean;
  /** 直近のツモが嶺上牌か */
  rinshanDraw: boolean;
  /** この局に鳴き(カン含む)が発生したか */
  anyCall: boolean;
  /** 局の通し番号(1始まり) */
  handCount: number;
  /** 局結果(phase='handEnd'/'end' のとき) */
  handResult: HandResult | null;
  /** 最終順位が確定したか */
  gameOver: boolean;
  events: GameEvent[];
  /** 乱数状態(次局の山生成用シード) */
  nextSeed: number;
}

// ---------------------------------------------------------------- 生成

function createPlayer(tiles: Tile[], score: number): PlayerState {
  return {
    hand: createHand(tiles),
    discards: [],
    claimed: [],
    tsumogiri: [],
    riichi: false,
    doubleRiichi: false,
    riichiIndex: -1,
    ippatsu: false,
    score,
    riichiFuriten: false,
    tempFuriten: false,
    hasDrawn: false,
  };
}

export function createGame(rules: Rules = DEFAULT_RULES, seed = 1): GameState {
  const rng = createRng(seed);
  const { wall, hands } = buildWall(rng);
  const state: GameState = {
    rules,
    seed,
    roundWind: 0,
    handNumber: 1,
    honba: 0,
    riichiSticks: 0,
    dealer: 0,
    turn: 0,
    phase: 'turn',
    players: hands.map((h) => createPlayer(h, rules.startScore)),
    wall,
    reaction: null,
    isLastDraw: false,
    rinshanDraw: false,
    anyCall: false,
    handCount: 1,
    handResult: null,
    gameOver: false,
    events: [{ kind: 'deal', dealer: 0 }],
    nextSeed: Math.floor(rng() * 2 ** 31),
  };
  drawTile(state, 0);
  return state;
}

/** 次の局を開始(phase='handEnd' から呼ぶ) */
export function startNextHand(state: GameState): void {
  if (state.phase !== 'handEnd' || !state.handResult) throw new Error('handEnd 以外で次局は開始できない');
  const res = state.handResult;
  const dealerWon = res.wins.some((w) => w.player === state.dealer);
  const dealerTenpai = res.tenpai.includes(state.dealer);
  const renchan = res.type === 'win' ? dealerWon : dealerTenpai;

  if (res.type === 'win') {
    state.honba = dealerWon ? state.honba + 1 : 0;
  } else {
    state.honba++;
  }
  if (!renchan) {
    state.dealer = (state.dealer + 1) % 4;
    state.handNumber++;
    if (state.handNumber > 4 && state.rules.gameLength === 'hanchan' && state.roundWind === 0) {
      state.roundWind = 1;
      state.handNumber = 1;
    }
  }

  const rng = createRng(state.nextSeed);
  const { wall, hands } = buildWall(rng);
  state.nextSeed = Math.floor(rng() * 2 ** 31);
  state.wall = wall;
  for (let p = 0; p < 4; p++) {
    const score = state.players[p].score;
    state.players[p] = createPlayer(hands[p], score);
  }
  state.turn = state.dealer;
  state.phase = 'turn';
  state.reaction = null;
  state.isLastDraw = false;
  state.rinshanDraw = false;
  state.anyCall = false;
  state.handCount++;
  state.handResult = null;
  state.events = [{ kind: 'deal', dealer: state.dealer }];
  drawTile(state, state.dealer);
}

/** 局が終わったあと、対局全体が終了かどうか判定してフラグを立てる */
function checkGameEnd(state: GameState): void {
  // トビ
  if (state.players.some((p) => p.score < 0)) {
    state.gameOver = true;
    return;
  }
  if (state.handCount >= state.rules.maxHands) {
    state.gameOver = true;
    return;
  }
  const res = state.handResult!;
  const dealerWon = res.wins.some((w) => w.player === state.dealer);
  const dealerTenpai = res.tenpai.includes(state.dealer);
  const renchan = res.type === 'win' ? dealerWon : dealerTenpai;
  const isFinalHand =
    state.handNumber === 4 &&
    (state.rules.gameLength === 'tonpuu' || state.roundWind === 1);
  if (isFinalHand && !renchan) {
    state.gameOver = true;
  }
}

// ---------------------------------------------------------------- 風・座席

export function seatWind(state: GameState, player: number): Wind {
  return (((player - state.dealer) % 4) + 4) % 4 as Wind;
}

// ---------------------------------------------------------------- 内部ヘルパ

function drawTile(state: GameState, player: number): void {
  const tile = state.wall.live.shift();
  if (tile === undefined) throw new Error('山が空の状態でツモした');
  state.isLastDraw = state.wall.live.length === 0;
  state.rinshanDraw = false;
  const p = state.players[player];
  p.hand = handDraw(p.hand, tile);
  p.tempFuriten = false;
  p.hasDrawn = true;
  state.turn = player;
  state.phase = 'turn';
  state.events.push({ kind: 'draw', player, tile, live: state.wall.live.length });
}

function drawRinshan(state: GameState, player: number): void {
  const tile = state.wall.rinshan.shift();
  if (tile === undefined) throw new Error('嶺上牌がない');
  // 嶺上ツモの分、山の最後尾を王牌に回す(海底が1枚早まる)
  state.wall.live.pop();
  state.isLastDraw = state.wall.live.length === 0;
  state.rinshanDraw = true;
  const p = state.players[player];
  p.hand = handDraw(p.hand, tile);
  p.tempFuriten = false;
  p.hasDrawn = true;
  state.turn = player;
  state.phase = 'turn';
  state.events.push({ kind: 'draw', player, tile, live: state.wall.live.length });
}

function isFirstDraw(state: GameState, player: number): boolean {
  // 誰も打牌しておらず、鳴きもなく、自分の河が空 = 最初の自分のツモ
  if (state.anyCall) return false;
  return state.players.every((pl) => pl.discards.length === 0);
}

function makeWinContext(state: GameState, player: number, winTile: Tile, tsumo: boolean, chankan = false): WinContext {
  const p = state.players[player];
  const concealed = tsumo ? [...p.hand.concealed] : [...p.hand.concealed, winTile];
  return {
    concealed,
    melds: p.hand.melds,
    winTile,
    tsumo,
    riichi: p.riichi,
    doubleRiichi: p.doubleRiichi,
    ippatsu: p.ippatsu,
    seatWind: seatWind(state, player),
    roundWind: state.roundWind,
    lastTile: tsumo ? state.isLastDraw : state.wall.live.length === 0,
    rinshan: tsumo && state.rinshanDraw,
    chankan,
    doraIndicators: state.wall.doraIndicators,
    uraIndicators: p.riichi || p.doubleRiichi ? state.wall.uraIndicators : [],
    firstDraw: tsumo && isFirstDraw(state, player),
    dealer: player === state.dealer,
  };
}

/** プレイヤーの現在の待ち(13枚相当時) */
export function playerWaits(state: GameState, player: number): Tile[] {
  const p = state.players[player];
  const counts = toCounts(p.hand.concealed);
  return waitTiles(counts, p.hand.melds.length);
}

/** フリテンか(自分の河に待ち牌がある/同巡/リーチ後見逃し) */
export function isFuriten(state: GameState, player: number): boolean {
  const p = state.players[player];
  if (p.riichiFuriten || p.tempFuriten) return true;
  const waits = playerWaits(state, player);
  return waits.some((w) => p.discards.includes(w));
}

/** ロン可能か(待ち・フリテン・役の全条件) */
export function canRon(state: GameState, player: number, tile: Tile, chankan = false): boolean {
  const p = state.players[player];
  const waits = playerWaits(state, player);
  if (!waits.includes(tile)) return false;
  if (isFuriten(state, player)) return false;
  const ctx = makeWinContext(state, player, tile, false, chankan);
  return evaluateWin(ctx, player === state.dealer) !== null;
}

// ---------------------------------------------------------------- 合法手

export function getLegalActions(state: GameState, player: number): LegalActions {
  const none: LegalActions = { turn: [], reaction: [] };
  if (state.phase === 'turn') {
    if (player !== state.turn) return none;
    return { turn: legalTurnActions(state, player), reaction: [] };
  }
  if (state.phase === 'reaction' && state.reaction) {
    if (!state.reaction.pending.includes(player)) return none;
    return { turn: [], reaction: legalReactions(state, player) };
  }
  return none;
}

function legalTurnActions(state: GameState, player: number): TurnAction[] {
  const p = state.players[player];
  const actions: TurnAction[] = [];
  const counts = toCounts(p.hand.concealed);

  // ツモ和了(ツモ牌がある場合のみ)
  if (p.hand.drawn !== null && shanten(counts, p.hand.melds.length) === -1) {
    const ctx = makeWinContext(state, player, p.hand.drawn, true);
    if (evaluateWin(ctx, player === state.dealer) !== null) {
      actions.push({ type: 'tsumo' });
    }
  }

  const canKan = state.wall.live.length > 0 && state.wall.rinshan.length > 0;

  // 暗槓
  if (canKan) {
    for (let t = 0; t < 34; t++) {
      if (counts[t] === 4) {
        if (p.riichi) {
          // リーチ後は待ちが変わらない暗槓のみ
          const before = waitTiles(withoutDrawn(counts, p.hand.drawn), p.hand.melds.length);
          const after = [...counts];
          after[t] = 0;
          const afterWaits = waitTiles(after, p.hand.melds.length + 1);
          if (
            p.hand.drawn === t &&
            before.length === afterWaits.length &&
            before.every((w, i) => w === afterWaits[i])
          ) {
            actions.push({ type: 'ankan', tile: t });
          }
        } else {
          actions.push({ type: 'ankan', tile: t });
        }
      }
    }
    // 加槓
    if (!p.riichi) {
      for (const m of p.hand.melds) {
        if (m.type === 'pon' && counts[m.tiles[0]] >= 1) {
          actions.push({ type: 'kakan', tile: m.tiles[0] });
        }
      }
    }
  }

  // 打牌
  if (p.riichi) {
    if (p.hand.drawn !== null) {
      actions.push({ type: 'discard', tile: p.hand.drawn });
    }
  } else {
    const distinct = [...new Set(p.hand.concealed)];
    for (const t of distinct) {
      actions.push({ type: 'discard', tile: t });
    }
    // リーチ宣言打牌
    const menzen = isMenzen(p.hand);
    if (menzen && p.score >= state.rules.riichiCost && state.wall.live.length >= 1) {
      for (const t of distinct) {
        const after = [...counts];
        after[t]--;
        if (shanten(after, p.hand.melds.length) === 0) {
          actions.push({ type: 'discard', tile: t, riichi: true });
        }
      }
    }
  }
  return actions;
}

function withoutDrawn(counts: number[], drawn: Tile | null): number[] {
  const c = [...counts];
  if (drawn !== null) c[drawn]--;
  return c;
}

function legalReactions(state: GameState, player: number): ReactionAction[] {
  const r = state.reaction!;
  const actions: ReactionAction[] = [];
  const p = state.players[player];
  const counts = toCounts(p.hand.concealed);
  const t = r.tile;

  if (canRon(state, player, t, r.chankan)) {
    actions.push({ type: 'ron' });
  }

  if (!r.chankan && state.wall.live.length > 0 && !p.riichi) {
    if (counts[t] >= 2) actions.push({ type: 'pon' });
    if (counts[t] === 3 && state.wall.rinshan.length > 0) actions.push({ type: 'minkan' });
    // チーは上家(直前の打牌者の下家 = player が from+1)のみ
    if (player === (r.from + 1) % 4 && t < 27) {
      const n = (t % 9) + 1;
      for (const start of [t - 2, t - 1, t]) {
        const sn = n - (t - start);
        if (sn < 1 || sn > 7) continue;
        if (Math.floor(start / 9) !== Math.floor(t / 9)) continue;
        let ok = true;
        for (let x = start; x <= start + 2; x++) {
          if (x === t) continue;
          if ((counts[x] ?? 0) < 1) ok = false;
        }
        if (ok) actions.push({ type: 'chi', runStart: start });
      }
    }
  }

  actions.push({ type: 'pass' });
  return actions;
}

// ---------------------------------------------------------------- 行動適用

export function applyAction(
  state: GameState,
  player: number,
  action: TurnAction | ReactionAction
): void {
  if (state.phase === 'turn') {
    if (player !== state.turn) throw new Error('手番ではない');
    applyTurnAction(state, player, action as TurnAction);
    return;
  }
  if (state.phase === 'reaction') {
    applyReaction(state, player, action as ReactionAction);
    return;
  }
  throw new Error(`phase=${state.phase} では行動できない`);
}

function assertLegalTurn(state: GameState, player: number, action: TurnAction): void {
  const legal = legalTurnActions(state, player);
  const ok = legal.some((a) => {
    if (a.type !== action.type) return false;
    if (a.type === 'discard' && action.type === 'discard') {
      return a.tile === action.tile && !!a.riichi === !!action.riichi;
    }
    if ((a.type === 'ankan' || a.type === 'kakan') && (action.type === 'ankan' || action.type === 'kakan')) {
      return a.tile === (action as { tile: Tile }).tile;
    }
    return true;
  });
  if (!ok) throw new Error(`不正な行動: ${JSON.stringify(action)}`);
}

function applyTurnAction(state: GameState, player: number, action: TurnAction): void {
  assertLegalTurn(state, player, action);
  const p = state.players[player];

  if (action.type === 'tsumo') {
    if (p.hand.drawn === null) throw new Error('ツモ牌がない');
    const winTile = p.hand.drawn;
    const ctx = makeWinContext(state, player, winTile, true);
    const result = evaluateWin(ctx, player === state.dealer)!;
    finishWithWins(state, [{ player, from: null, result, winTile }]);
    return;
  }

  if (action.type === 'ankan') {
    p.hand = addAnkan(p.hand, action.tile);
    state.anyCall = true;
    clearAllIppatsu(state);
    revealKanDora(state.wall);
    state.events.push({ kind: 'kan', player, tile: action.tile, kanType: 'ankan' });
    drawRinshan(state, player);
    return;
  }

  if (action.type === 'kakan') {
    // 槍槓チェック: 他家がこの牌でロンできるか
    p.hand = addKakan(p.hand, action.tile);
    state.anyCall = true;
    clearAllIppatsu(state);
    state.events.push({ kind: 'kan', player, tile: action.tile, kanType: 'kakan' });
    const claimers: number[] = [];
    for (let q = 0; q < 4; q++) {
      if (q === player) continue;
      if (canRon(state, q, action.tile, true)) claimers.push(q);
    }
    if (claimers.length > 0) {
      state.phase = 'reaction';
      state.reaction = {
        from: player,
        tile: action.tile,
        chankan: true,
        pending: claimers,
        responses: [],
        riichiDeclared: false,
      };
      return;
    }
    revealKanDora(state.wall);
    drawRinshan(state, player);
    return;
  }

  // 打牌
  const { tile, riichi } = action;
  const tsumogiri = p.hand.drawn === tile;
  p.hand = handDiscard(p.hand, tile);
  p.discards.push(tile);
  if (tsumogiri) p.tsumogiri.push(p.discards.length - 1);
  p.ippatsu = false;

  const shantenAfter = shanten(toCounts(p.hand.concealed), p.hand.melds.length);
  state.events.push({
    kind: 'discard', player, tile, riichi: !!riichi, tsumogiri, shantenAfter,
  });

  // 他家の反応候補
  const claimers: number[] = [];
  for (let q = 0; q < 4; q++) {
    if (q === player) continue;
    const acts = collectReactions(state, q, player, tile);
    if (acts.length > 0) claimers.push(q);
  }

  if (claimers.length > 0) {
    state.phase = 'reaction';
    state.reaction = {
      from: player,
      tile,
      chankan: false,
      pending: claimers,
      responses: [],
      riichiDeclared: !!riichi,
    };
    return;
  }
  resolveDiscardPassed(state, player, !!riichi);
}

function collectReactions(state: GameState, q: number, from: number, tile: Tile): ReactionAction[] {
  const saved = state.reaction;
  state.reaction = { from, tile, chankan: false, pending: [q], responses: [], riichiDeclared: false };
  const savedPhase = state.phase;
  state.phase = 'reaction';
  const acts = legalReactions(state, q).filter((a) => a.type !== 'pass');
  state.reaction = saved;
  state.phase = savedPhase;
  return acts;
}

/** 打牌が誰にも鳴かれず通った */
function resolveDiscardPassed(state: GameState, player: number, riichiDeclared: boolean): void {
  const p = state.players[player];
  if (riichiDeclared) {
    p.riichi = true;
    p.doubleRiichi = !state.anyCall && p.discards.length === 1;
    p.riichiIndex = p.discards.length - 1;
    p.ippatsu = true;
    p.score -= state.rules.riichiCost;
    state.riichiSticks++;
  }
  // 見逃しフリテン: この打牌でロンできたのに(pending に入らなかった場合はここには来ない)
  if (state.wall.live.length === 0) {
    ryuukyoku(state);
    return;
  }
  drawTile(state, (player + 1) % 4);
}

function clearAllIppatsu(state: GameState): void {
  for (const p of state.players) p.ippatsu = false;
}

function applyReaction(state: GameState, player: number, action: ReactionAction): void {
  const r = state.reaction;
  if (!r) throw new Error('reaction がない');
  if (!r.pending.includes(player)) throw new Error('応答対象ではない');
  const legal = legalReactions(state, player);
  const ok = legal.some((a) => {
    if (a.type !== action.type) return false;
    if (a.type === 'chi' && action.type === 'chi') return a.runStart === action.runStart;
    return true;
  });
  if (!ok) throw new Error(`不正な反応: ${JSON.stringify(action)}`);

  r.responses.push({ player, action });
  r.pending = r.pending.filter((q) => q !== player);
  if (r.pending.length === 0) {
    resolveReactions(state);
  }
}

function resolveReactions(state: GameState): void {
  const r = state.reaction!;
  state.reaction = null;
  state.phase = 'turn';

  // 優先度: ロン > ポン/カン > チー。複数ロンは頭ハネ。
  const rons = r.responses.filter((x) => x.action.type === 'ron');
  if (rons.length > 0) {
    // 頭ハネ: 打牌者から反時計回りで最も近い1人
    rons.sort(
      (a, b) =>
        (((a.player - r.from) % 4) + 4) % 4 - (((b.player - r.from) % 4) + 4) % 4
    );
    const winner = rons[0].player;
    if (r.chankan) {
      // 槍槓: カンは不成立(ドラもめくらない)
    }
    const ctx = makeWinContext(state, winner, r.tile, false, r.chankan);
    const result = evaluateWin(ctx, winner === state.dealer)!;
    finishWithWins(state, [{ player: winner, from: r.from, result, winTile: r.tile }]);
    return;
  }

  // ロンを見逃したプレイヤーはフリテン
  for (const x of r.responses) {
    if (x.action.type === 'pass') {
      const p = state.players[x.player];
      const waits = playerWaits(state, x.player);
      if (waits.includes(r.tile)) {
        if (p.riichi) p.riichiFuriten = true;
        else p.tempFuriten = true;
        state.events.push({ kind: 'skippedRon', player: x.player, tile: r.tile });
      }
    }
  }

  if (r.chankan) {
    // 槍槓ロンなし → カン成立
    revealKanDora(state.wall);
    drawRinshan(state, r.from);
    return;
  }

  const calls = r.responses.filter((x) => x.action.type !== 'pass');
  const ponkan = calls.find((x) => x.action.type === 'pon' || x.action.type === 'minkan');
  const chiCall = calls.find((x) => x.action.type === 'chi');
  const chosen = ponkan ?? chiCall;

  if (!chosen) {
    resolveDiscardPassed(state, r.from, r.riichiDeclared);
    return;
  }

  // 鳴き成立: 打牌者のリーチ宣言はそのまま成立(宣言牌が鳴かれてもリーチは有効)
  if (r.riichiDeclared) {
    const dp = state.players[r.from];
    dp.riichi = true;
    dp.doubleRiichi = false;
    dp.riichiIndex = dp.discards.length - 1;
    dp.ippatsu = false;
    dp.score -= state.rules.riichiCost;
    state.riichiSticks++;
  }

  const caller = chosen.player;
  const p = state.players[caller];
  const dp = state.players[r.from];
  dp.claimed.push(dp.discards.length - 1);
  state.anyCall = true;
  clearAllIppatsu(state);

  if (chosen.action.type === 'pon') {
    p.hand = addPon(p.hand, r.tile, r.from);
    state.events.push({ kind: 'call', player: caller, meldType: 'pon', tile: r.tile, from: r.from });
    state.turn = caller;
    state.phase = 'turn';
  } else if (chosen.action.type === 'minkan') {
    p.hand = addMinkan(p.hand, r.tile, r.from);
    state.events.push({ kind: 'call', player: caller, meldType: 'minkan', tile: r.tile, from: r.from });
    revealKanDora(state.wall);
    drawRinshan(state, caller);
  } else if (chosen.action.type === 'chi') {
    p.hand = addChi(p.hand, r.tile, chosen.action.runStart, r.from);
    state.events.push({ kind: 'call', player: caller, meldType: 'chi', tile: r.tile, from: r.from });
    state.turn = caller;
    state.phase = 'turn';
  }
}

// ---------------------------------------------------------------- 局の終了

function finishWithWins(
  state: GameState,
  wins: { player: number; from: number | null; result: ScoreResult; winTile: Tile }[]
): void {
  const delta = [0, 0, 0, 0];
  const decls: WinDecl[] = [];
  for (const w of wins) {
    const p = state.players[w.player];
    let gain = w.result.total;
    if (w.from === null) {
      // ツモ
      for (let q = 0; q < 4; q++) {
        if (q === w.player) continue;
        const isDealerPayer = q === state.dealer;
        const pay =
          w.player === state.dealer
            ? w.result.payments.fromNonDealer!
            : isDealerPayer
              ? w.result.payments.fromDealer!
              : w.result.payments.fromNonDealer!;
        const withHonba = pay + 100 * state.honba;
        delta[q] -= withHonba;
        gain += 100 * state.honba;
      }
    } else {
      const withHonba = w.result.payments.ron! + 300 * state.honba;
      delta[w.from] -= withHonba;
      gain = withHonba;
    }
    // 供託
    gain += state.riichiSticks * 1000;
    delta[w.player] += gain;
    decls.push({
      player: w.player,
      from: w.from,
      result: w.result,
      winTile: w.winTile,
      hand: state.players[w.player].hand,
      uraIndicators: p.riichi ? state.wall.uraIndicators : [],
      totalWithBonus: gain,
    });
    state.events.push({ kind: 'win', player: w.player, from: w.from, result: w.result, winTile: w.winTile });
  }
  state.riichiSticks = 0;
  for (let q = 0; q < 4; q++) state.players[q].score += delta[q];
  state.handResult = { type: 'win', wins: decls, tenpai: [], scoreDelta: delta };
  state.phase = 'handEnd';
  checkGameEnd(state);
  if (state.gameOver) state.phase = 'end';
}

function ryuukyoku(state: GameState): void {
  const tenpai: number[] = [];
  for (let q = 0; q < 4; q++) {
    const p = state.players[q];
    if (shanten(toCounts(p.hand.concealed), p.hand.melds.length) === 0) tenpai.push(q);
  }
  const delta = [0, 0, 0, 0];
  const n = tenpai.length;
  if (n > 0 && n < 4) {
    const receive = 3000 / n;
    const pay = 3000 / (4 - n);
    for (let q = 0; q < 4; q++) {
      if (tenpai.includes(q)) delta[q] += receive;
      else delta[q] -= pay;
    }
  }
  for (let q = 0; q < 4; q++) state.players[q].score += delta[q];
  state.events.push({ kind: 'ryuukyoku', tenpai });
  state.handResult = { type: 'ryuukyoku', wins: [], tenpai, scoreDelta: delta };
  state.phase = 'handEnd';
  checkGameEnd(state);
  if (state.gameOver) state.phase = 'end';
}

// ---------------------------------------------------------------- 便利関数(UI/advisor 用・読み取り専用)

/** ある牌が現在何枚見えているか(自分の手牌+全員の河+副露+ドラ表示) */
export function visibleCounts(state: GameState, forPlayer: number): number[] {
  const c = new Array(34).fill(0);
  const me = state.players[forPlayer];
  for (const t of me.hand.concealed) c[t]++;
  for (const pl of state.players) {
    for (const t of pl.discards) c[t]++;
    for (const m of pl.hand.melds) for (const t of m.tiles) c[t]++;
  }
  for (const t of state.wall.doraIndicators) c[t]++;
  // 自分の副露中の鳴いた牌は discard 側と二重に数えない(claimed を discards に残しているため調整)
  for (const pl of state.players) {
    for (const i of pl.claimed) c[pl.discards[i]]--;
  }
  return c;
}

/** 最終順位(score 降順, 同点は座席順) */
export function finalRanking(state: GameState): number[] {
  return [0, 1, 2, 3].sort(
    (a, b) => state.players[b].score - state.players[a].score || a - b
  );
}
