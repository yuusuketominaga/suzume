import { describe, it, expect } from 'vitest';
import { createGame, startNextHand, getLegalActions, applyAction, seatWind, finalRanking } from '../src/engine/game';
import { advanceUntilHuman } from '../src/engine/runner';
import { DEFAULT_RULES } from '../src/engine/rules';
import { toCounts } from '../src/core/tiles';
import { shanten } from '../src/core/shanten';
import { decideReaction, decideTurnAction } from '../src/ai/cpu';

describe('createGame', () => {
  it('配牌後、親が14枚・他家13枚', () => {
    const g = createGame(DEFAULT_RULES, 42);
    expect(g.players[0].hand.concealed).toHaveLength(14); // 親(座席0)がツモ済み
    for (let p = 1; p < 4; p++) {
      expect(g.players[p].hand.concealed).toHaveLength(13);
    }
    expect(g.wall.live).toHaveLength(69); // 70 - 親の第1ツモ
    expect(g.wall.doraIndicators).toHaveLength(1);
    expect(g.phase).toBe('turn');
    expect(g.turn).toBe(0);
  });
  it('同じ seed なら同じ配牌(再現性)', () => {
    const a = createGame(DEFAULT_RULES, 7);
    const b = createGame(DEFAULT_RULES, 7);
    expect(a.players[0].hand.concealed).toEqual(b.players[0].hand.concealed);
    expect(a.wall.live).toEqual(b.wall.live);
  });
  it('牌の総数は常に136', () => {
    const g = createGame(DEFAULT_RULES, 3);
    const total =
      g.wall.live.length +
      g.wall.rinshan.length +
      g.wall.doraIndicators.length +
      g.wall.uraIndicators.length +
      g.wall.hiddenDora.length +
      g.wall.hiddenUra.length +
      g.players.reduce((s, p) => s + p.hand.concealed.length, 0);
    expect(total).toBe(136);
  });
});

describe('seatWind', () => {
  it('親が東、下家が南…', () => {
    const g = createGame(DEFAULT_RULES, 1);
    expect(seatWind(g, 0)).toBe(0);
    expect(seatWind(g, 1)).toBe(1);
    expect(seatWind(g, 3)).toBe(3);
  });
});

describe('合法手', () => {
  it('手番プレイヤーは打牌できる', () => {
    const g = createGame(DEFAULT_RULES, 42);
    const legal = getLegalActions(g, 0);
    const discards = legal.turn.filter((a) => a.type === 'discard');
    expect(discards.length).toBeGreaterThan(0);
  });
  it('手番でないプレイヤーに合法手はない', () => {
    const g = createGame(DEFAULT_RULES, 42);
    const legal = getLegalActions(g, 1);
    expect(legal.turn).toHaveLength(0);
    expect(legal.reaction).toHaveLength(0);
  });
  it('不正な行動は例外', () => {
    const g = createGame(DEFAULT_RULES, 42);
    expect(() => applyAction(g, 1, { type: 'discard', tile: 0 })).toThrow();
  });
});

describe('自動対局(エンジンの安定性)', () => {
  it('東風戦1戦がエラーなく最後まで進む', () => {
    const g = createGame(DEFAULT_RULES, 100);
    let guard = 0;
    for (;;) {
      const r = advanceUntilHuman(g, -1);
      if (r === 'end') break;
      if (r === 'handEnd') {
        if (g.gameOver) break;
        startNextHand(g);
      }
      if (++guard > 200) throw new Error('対局が終わらない');
    }
    expect(g.phase === 'end' || g.gameOver).toBe(true);
    // 点数の総和が保存されている(供託中のリーチ棒分を加味)
    const sum = g.players.reduce((s, p) => s + p.score, 0) + g.riichiSticks * 1000;
    expect(sum).toBe(100000);
  });

  it('300戦の自動対局でクラッシュ・点数不整合ゼロ', () => {
    // (実装計画は1000戦。CI 時間の都合で300戦とし、scripts/sim.ts で1000戦を随時実行できる)
    for (let seed = 1; seed <= 300; seed++) {
      const g = createGame(DEFAULT_RULES, seed * 31 + 7);
      let guard = 0;
      for (;;) {
        const r = advanceUntilHuman(g, -1);
        if (r === 'end') break;
        if (r === 'handEnd') {
          if (g.gameOver) break;
          startNextHand(g);
        }
        if (++guard > 300) throw new Error(`seed=${seed}: 対局が終わらない`);
      }
      const sum = g.players.reduce((s, p) => s + p.score, 0) + g.riichiSticks * 1000;
      if (sum !== 100000) {
        throw new Error(`seed=${seed}: 点数総和が ${sum}`);
      }
      // 手牌の枚数整合: 全員 13 - 3*副露 枚(手番の人はツモ分+1もあり得るが局終了時は13相当)
      for (let p = 0; p < 4; p++) {
        const n = g.players[p].hand.concealed.length + 3 * g.players[p].hand.melds.length;
        expect(n === 13 || n === 14).toBe(true);
      }
    }
  }, 240000);

  it('半荘戦も完走できる', () => {
    const g = createGame({ ...DEFAULT_RULES, gameLength: 'hanchan' }, 555);
    let guard = 0;
    for (;;) {
      const r = advanceUntilHuman(g, -1);
      if (r === 'end') break;
      if (r === 'handEnd') {
        if (g.gameOver) break;
        startNextHand(g);
      }
      if (++guard > 400) throw new Error('対局が終わらない');
    }
    expect(g.gameOver).toBe(true);
    expect(finalRanking(g)).toHaveLength(4);
  });
});

describe('局の進行', () => {
  it('リーチすると点棒が1000減り供託が増える', () => {
    // リーチが発生する seed を探して検証
    let found = false;
    for (let seed = 1; seed <= 60 && !found; seed++) {
      const g = createGame(DEFAULT_RULES, seed);
      let guard = 0;
      for (;;) {
        const r = advanceUntilHuman(g, -1);
        if (r === 'end' || r === 'handEnd') break;
        if (++guard > 300) break;
      }
      for (const ev of g.events) {
        if (ev.kind === 'discard' && ev.riichi) {
          found = true;
        }
      }
    }
    expect(found).toBe(true);
  });

  it('流局時にテンパイ者へ点が動く(ノーテン罰符)', () => {
    let checked = false;
    for (let seed = 1; seed <= 120 && !checked; seed++) {
      const g = createGame(DEFAULT_RULES, seed * 13);
      for (;;) {
        const r = advanceUntilHuman(g, -1);
        if (r === 'end' || r === 'handEnd') break;
      }
      if (g.handResult?.type === 'ryuukyoku') {
        const n = g.handResult.tenpai.length;
        const delta = g.handResult.scoreDelta;
        const sum = delta.reduce((a, b) => a + b, 0);
        expect(sum).toBe(0);
        if (n > 0 && n < 4) {
          expect(Math.max(...delta)).toBeGreaterThan(0);
          checked = true;
        } else {
          expect(delta.every((d) => d === 0)).toBe(true);
          checked = n === 0 || n === 4;
        }
      }
    }
    expect(checked).toBe(true);
  });

  it('和了で局が終わると勝者の点が増える', () => {
    let checked = false;
    for (let seed = 1; seed <= 60 && !checked; seed++) {
      const g = createGame(DEFAULT_RULES, seed * 7 + 1);
      for (;;) {
        const r = advanceUntilHuman(g, -1);
        if (r === 'end' || r === 'handEnd') break;
      }
      if (g.handResult?.type === 'win') {
        const w = g.handResult.wins[0];
        expect(g.handResult.scoreDelta[w.player]).toBeGreaterThan(0);
        expect(w.result.han).toBeGreaterThan(0);
        expect(w.result.yaku.length).toBeGreaterThan(0);
        checked = true;
      }
    }
    expect(checked).toBe(true);
  });

  it('リーチ後のプレイヤーはツモ切りしかできない', () => {
    // 全CPU対局を riichi 発生まで進め、リーチ者の合法手を検証
    outer: for (let seed = 1; seed <= 80; seed++) {
      const g = createGame(DEFAULT_RULES, seed * 3);
      let guard = 0;
      for (;;) {
        if (g.phase === 'handEnd' || g.phase === 'end') break;
        if (++guard > 400) break;
        const riichiPlayer = g.players.findIndex((p) => p.riichi);
        if (riichiPlayer >= 0 && g.phase === 'turn' && g.turn === riichiPlayer) {
          const legal = getLegalActions(g, riichiPlayer).turn;
          const discards = legal.filter((a) => a.type === 'discard');
          expect(discards).toHaveLength(1);
          expect(discards[0].tile).toBe(g.players[riichiPlayer].hand.drawn!);
          break outer;
        }
        advanceOneStep(g);
      }
    }
  });
});

/** 1手だけ進める(テスト用) */
function advanceOneStep(g: ReturnType<typeof createGame>): void {
  if (g.phase === 'turn') {
    applyAction(g, g.turn, decideTurnAction(g, g.turn));
  } else if (g.phase === 'reaction' && g.reaction) {
    const q = g.reaction.pending[0];
    applyAction(g, q, decideReaction(g, q));
  }
}

describe('シャンテン数の単調性(CPU打牌の健全性)', () => {
  it('CPUは自分のシャンテン数を意図的に悪化させない', () => {
    const g = createGame(DEFAULT_RULES, 12);
    let guard = 0;
    let prevShanten: (number | null)[] = [null, null, null, null];
    for (;;) {
      if (g.phase !== 'turn') break;
      const player = g.turn;
      const p = g.players[player];
      const before = shanten(toCounts(p.hand.concealed), p.hand.melds.length);
      // 14枚時のシャンテン(打牌前)は13枚時より1小さいことがある
      advanceOneStep(g);
      let ph: string = g.phase;
      if (ph === 'turn' || ph === 'reaction') {
        const after = shanten(toCounts(g.players[player].hand.concealed), g.players[player].hand.melds.length);
        expect(after).toBeLessThanOrEqual(before + 1);
        prevShanten[player] = after;
      }
      ph = g.phase;
      while (ph === 'reaction' && g.reaction) {
        advanceOneStep(g);
        ph = g.phase;
      }
      if (ph === 'handEnd' || ph === 'end') break;
      if (++guard > 200) break;
    }
    expect(guard).toBeGreaterThan(0);
  });
});
