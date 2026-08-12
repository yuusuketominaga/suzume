import { describe, it, expect } from 'vitest';
import { parseTiles, toCounts, allTiles } from '../src/core/tiles';
import { shanten, shantenChiitoi, shantenKokushi, shantenStandard, waitTiles, analyzeDiscards } from '../src/core/shanten';
import { isAgari } from '../src/core/agari';
import { createRng } from '../src/core/wall';

const c = (s: string) => toCounts(parseTiles(s));

describe('シャンテン数(既知手牌のテーブル)', () => {
  const cases: [string, number][] = [
    // 和了形(14枚)= -1
    ['123m456p789s11122z', -1],
    ['1122m3344p5566s77z', -1],
    ['119m19p19s1234567z', -1],
    ['22334455667788m', -1],
    ['111222333444m55m', -1],
    // テンパイ = 0
    ['123m456p789s1122z', 0], // シャンポン
    ['123456789m1234p', 0], // 一気通貫形: 1p/4p 待ち
    ['123m456p789s111z2z', 0], // 2z 単騎
    ['1122m3344p5566s7z', 0], // 七対子テンパイ
    ['19m19p19s1234567z', 0], // 国士13面待ち
    ['123m456p78s11122z', 0], // 6s/9s 両面
    ['1112345678999m1z', 0], // 14枚: 1z切りで九蓮テンパイ
    // 1シャンテン
    ['123m456p789s113z2z', 1],
    ['123m456p788s1122z', 1],
    ['1122m3344p567s77z', 1], // 七対子ルートで1シャンテン
    ['123m456p789s12s45z', 1],
    // 2シャンテン
    ['123m456p1289s147z', 2],
    ['123m456p789s1234z', 2],
    // バラバラ
    ['147m258p369s1122z', 4],
    ['19m28p37s1234567z', 4], // 国士ルート: 4種+対子なし
  ];
  for (const [hand, expected] of cases) {
    it(`${hand} → ${expected}`, () => {
      expect(shanten(c(hand))).toBe(expected);
    });
  }
});

describe('シャンテン数(形式別)', () => {
  it('七対子: 対子数と種類数から', () => {
    expect(shantenChiitoi(c('1122m3344p5566s77z'))).toBe(-1);
    expect(shantenChiitoi(c('1122m3344p5566s7z'))).toBe(0);
    expect(shantenChiitoi(c('1122m3344p556677s'))).toBe(-1);
    // 同一牌4枚は1対子扱い
    expect(shantenChiitoi(c('11112233445566m'))).toBeGreaterThanOrEqual(0);
    // 副露があると七対子は不可
    expect(shantenChiitoi(c('112233m44p'), 1)).toBe(Infinity);
  });
  it('国士', () => {
    expect(shantenKokushi(c('19m19p19s1234567z'))).toBe(0);
    expect(shantenKokushi(c('119m19p19s123456z'))).toBe(0); // 7z 待ちテンパイ
    expect(shantenKokushi(c('1129m19p19s12345z'))).toBe(1);
    expect(shantenKokushi(c('123m456p789s1122z'))).toBeGreaterThanOrEqual(8);
  });
  it('標準形: 副露を考慮', () => {
    expect(shantenStandard(c('123m456p77z'), 2)).toBe(-1);
    expect(shantenStandard(c('123m456p7z'), 2)).toBe(0); // 7z 単騎待ち
    expect(shantenStandard(c('123m46p77z'), 2)).toBe(0); // 5p 嵌張待ち
  });
});

describe('待ち牌', () => {
  it('両面待ち', () => {
    const w = waitTiles(c('23m456p789s11z777z'));
    expect(w).toEqual(parseTiles('14m'));
  });
  it('シャンポン待ち', () => {
    const w = waitTiles(c('123m456p789s1122z'));
    expect(w).toEqual(parseTiles('12z'));
  });
  it('単騎待ち', () => {
    const w = waitTiles(c('123m456p789s1112z'));
    expect(w).toEqual(parseTiles('2z'));
  });
  it('多面待ち(一気通貫形)', () => {
    const w = waitTiles(c('123456789m1234p'));
    expect(w).toEqual(parseTiles('14p'));
  });
  it('国士13面', () => {
    expect(waitTiles(c('19m19p19s1234567z'))).toHaveLength(13);
  });
  it('ノーテンなら空', () => {
    expect(waitTiles(c('123m456p789s1234z'))).toEqual([]);
  });
});

describe('agari と shanten の相互整合(ランダム検証)', () => {
  it('ランダム14枚: isAgari ⟺ shanten === -1', () => {
    const rng = createRng(12345);
    for (let trial = 0; trial < 300; trial++) {
      const pool = allTiles();
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }
      const counts = toCounts(pool.slice(0, 14));
      expect(shanten(counts) === -1).toBe(isAgari(counts));
    }
  });
  it('ランダム13枚: 1枚ツモでシャンテン数は高々1しか変化しない', () => {
    const rng = createRng(999);
    for (let trial = 0; trial < 50; trial++) {
      const pool = allTiles();
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }
      const counts = toCounts(pool.slice(0, 13));
      const s = shanten(counts);
      const drawn = pool[13];
      counts[drawn]++;
      const s14 = shanten(counts);
      expect(s14).toBeLessThanOrEqual(s);
      expect(s14).toBeGreaterThanOrEqual(s - 1);
      counts[drawn]--;
    }
  });
});

describe('analyzeDiscards', () => {
  it('テンパイ維持の打牌を見つける', () => {
    const res = analyzeDiscards(c('123m456p789s11223z'));
    const best = [...res].sort((a, b) => a.shantenAfter - b.shantenAfter)[0];
    expect(best.shantenAfter).toBe(0);
    expect(best.discard).toBe(parseTiles('3z')[0]);
  });
  it('受け入れ枚数が計算される', () => {
    const res = analyzeDiscards(c('123m456p789s11234z'));
    expect(res.length).toBeGreaterThan(0);
    for (const r of res) {
      expect(r.usefulCount).toBeGreaterThanOrEqual(0);
    }
  });
});
