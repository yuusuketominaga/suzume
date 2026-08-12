import { describe, it, expect } from 'vitest';
import { parseTiles } from '../src/core/tiles';
import { evaluateWin } from '../src/core/yaku';
import type { Meld, WinContext } from '../src/core/types';

/** テスト用 WinContext ビルダー(concealed は和了牌込み) */
function ctx(
  concealed: string,
  winTile: string,
  opts: Partial<WinContext> = {},
  melds: Meld[] = []
): WinContext {
  return {
    concealed: parseTiles(concealed),
    melds,
    winTile: parseTiles(winTile)[0],
    tsumo: false,
    riichi: false,
    doubleRiichi: false,
    ippatsu: false,
    seatWind: 1, // 南家(役牌の誤爆を避けるデフォルト)
    roundWind: 0, // 東場
    lastTile: false,
    rinshan: false,
    chankan: false,
    doraIndicators: [],
    uraIndicators: [],
    ...opts,
  };
}

const pon = (s: string): Meld => ({
  type: 'pon',
  tiles: parseTiles(s),
  calledTile: parseTiles(s)[0],
  from: 0,
});
const chi = (s: string): Meld => ({
  type: 'chi',
  tiles: parseTiles(s),
  calledTile: parseTiles(s)[0],
  from: 3,
});

const ids = (r: ReturnType<typeof evaluateWin>) => (r ? r.yaku.map((y) => y.id) : []);

describe('基本役', () => {
  it('ピンフ+タンヤオ(両面・役なし雀頭・門前ロン30符)', () => {
    const r = evaluateWin(ctx('234m22456678p567s', '6p', {}), false);
    expect(ids(r)).toContain('pinfu');
    expect(ids(r)).toContain('tanyao');
    expect(r!.fu).toBe(30);
    expect(r!.han).toBe(2);
  });
  it('ピンフツモは20符', () => {
    const r = evaluateWin(ctx('234m22456678p567s', '6p', { tsumo: true }), false);
    expect(ids(r)).toContain('pinfu');
    expect(ids(r)).toContain('tsumo');
    expect(r!.fu).toBe(20);
  });
  it('カンチャン待ちはピンフにならない', () => {
    const r = evaluateWin(ctx('234m22456678p567s', '7p', {}), false);
    expect(r).toBeTruthy();
    expect(ids(r)).not.toContain('pinfu');
  });
  it('役牌雀頭はピンフにならない', () => {
    const r = evaluateWin(ctx('234m456p567789s55z', '9s', { riichi: true }), false);
    expect(ids(r)).not.toContain('pinfu');
    expect(ids(r)).toContain('riichi');
  });
  it('役牌(白)', () => {
    const r = evaluateWin(ctx('234m456p66789s555z', '9s', {}), false);
    expect(ids(r)).toContain('yakuhai-haku');
  });
  it('ダブ東は2翻', () => {
    const r = evaluateWin(ctx('234m456p789s66z111z', '9s', { seatWind: 0, roundWind: 0 }), true);
    expect(ids(r)).toContain('yakuhai-seat');
    expect(ids(r)).toContain('yakuhai-round');
    expect(r!.han).toBe(2);
  });
  it('タンヤオのみ(食い断)', () => {
    const r = evaluateWin(ctx('22456888p567s', '8p', {}, [pon('333m')]), false);
    expect(ids(r)).toContain('tanyao');
    expect(r!.han).toBe(1);
  });
  it('役なしは null', () => {
    const r = evaluateWin(ctx('22456888p789s', '8p', {}, [chi('123m')]), false);
    expect(r).toBeNull();
  });
  it('ドラだけでは和了できない(役なし null)', () => {
    const r = evaluateWin(
      ctx('22456888p789s', '8p', { doraIndicators: parseTiles('7p') }, [chi('123m')]),
      false
    );
    expect(r).toBeNull();
  });
});

describe('リーチ系・状況役', () => {
  const HAND = '234m456p789s22233s';
  it('リーチ+一発+ツモ', () => {
    const r = evaluateWin(ctx(HAND, '2s', { riichi: true, ippatsu: true, tsumo: true }), false);
    expect(ids(r)).toEqual(expect.arrayContaining(['riichi', 'ippatsu', 'tsumo']));
  });
  it('ダブルリーチ', () => {
    const r = evaluateWin(ctx(HAND, '2s', { riichi: true, doubleRiichi: true }), false);
    expect(ids(r)).toContain('double-riichi');
    expect(ids(r)).not.toContain('riichi');
  });
  it('海底ツモ・河底ロン', () => {
    const rt = evaluateWin(ctx(HAND, '2s', { tsumo: true, lastTile: true }), false);
    expect(ids(rt)).toContain('haitei');
    const rr = evaluateWin(ctx(HAND, '2s', { lastTile: true, riichi: true }), false);
    expect(ids(rr)).toContain('houtei');
  });
  it('裏ドラはリーチ時のみ(リーチなし役なしは null)', () => {
    const base = ctx(HAND, '2s', { uraIndicators: parseTiles('1s') });
    expect(evaluateWin(base, false)).toBeNull();
    const withRiichi = evaluateWin({ ...base, riichi: true }, false);
    expect(ids(withRiichi)).toContain('ura-dora');
  });
});

describe('手役', () => {
  it('七対子(2翻25符)', () => {
    const r = evaluateWin(ctx('1122m3344p55s1177z', '7z', { riichi: true }), false);
    expect(ids(r)).toContain('chiitoi');
    expect(r!.fu).toBe(25);
  });
  it('二盃口は七対子より優先(高点法)', () => {
    const r = evaluateWin(ctx('22334455667788m', '8m', { riichi: true }), false);
    expect(ids(r)).toContain('ryanpeikou');
    expect(ids(r)).not.toContain('chiitoi');
  });
  it('一盃口', () => {
    const r = evaluateWin(ctx('112233m456p789s44z', '4z', {}), false);
    expect(ids(r)).toContain('iipeiko');
  });
  it('一盃口は門前のみ', () => {
    const r = evaluateWin(ctx('112233m456p77s', '7s', { seatWind: 3 }, [pon('444z')]), false);
    expect(r).toBeTruthy();
    expect(ids(r)).not.toContain('iipeiko');
  });
  it('三色同順(門前2翻)', () => {
    const r = evaluateWin(ctx('234m11234p234678s', '8s', {}), false);
    expect(r!.yaku.find((y) => y.id === 'sanshoku')!.han).toBe(2);
  });
  it('三色同順(食い下がり1翻)', () => {
    const r = evaluateWin(ctx('11234p234678s', '8s', {}, [chi('234m')]), false);
    expect(r!.yaku.find((y) => y.id === 'sanshoku')!.han).toBe(1);
  });
  it('一気通貫', () => {
    const r = evaluateWin(ctx('123456789m567p11z', '7p', {}), false);
    expect(ids(r)).toContain('ittsuu');
  });
  it('チャンタ', () => {
    const r = evaluateWin(ctx('123m789p123999s11z', '9s', {}), false);
    expect(ids(r)).toContain('chanta');
  });
  it('純チャン(字牌なし)', () => {
    const r = evaluateWin(ctx('123789m789p12399s', '9m', {}), false);
    expect(ids(r)).toContain('junchan');
    expect(ids(r)).not.toContain('chanta');
  });
  it('トイトイ+三暗刻(ツモ)', () => {
    const r = evaluateWin(ctx('222m333444s55z', '5z', { tsumo: true }, [pon('999p')]), false);
    expect(ids(r)).toEqual(expect.arrayContaining(['toitoi', 'sanankou']));
  });
  it('ロンで完成した刻子は暗刻に数えない', () => {
    const r = evaluateWin(ctx('222m333444s55z', '4s', {}, [pon('999p')]), false);
    expect(ids(r)).toContain('toitoi');
    expect(ids(r)).not.toContain('sanankou');
  });
  it('混老頭+トイトイ', () => {
    const r = evaluateWin(ctx('111m999p11s777z', '1s', {}, [pon('111z')]), false);
    expect(ids(r)).toEqual(expect.arrayContaining(['honroutou', 'toitoi']));
  });
  it('小三元', () => {
    const r = evaluateWin(ctx('123m456p555666z77z', '7z', {}), false);
    expect(ids(r)).toEqual(expect.arrayContaining(['shousangen', 'yakuhai-haku', 'yakuhai-hatsu']));
  });
  it('ホンイツ(門前3翻)', () => {
    const r = evaluateWin(ctx('123456789m11222z', '2z', {}), false);
    expect(r!.yaku.find((y) => y.id === 'honitsu')!.han).toBe(3);
  });
  it('ホンイツ(食い下がり2翻)', () => {
    const r = evaluateWin(ctx('456789m11222z', '2z', {}, [chi('123m')]), false);
    expect(r!.yaku.find((y) => y.id === 'honitsu')!.han).toBe(2);
  });
  it('チンイツ(門前6翻)', () => {
    const r = evaluateWin(ctx('11122233344555m', '5m', {}), false);
    expect(r!.yaku.find((y) => y.id === 'chinitsu')!.han).toBe(6);
  });
});

describe('ドラ', () => {
  it('ドラは翻に足すが役ではない', () => {
    const r = evaluateWin(ctx('234m22456678p567s', '6p', { doraIndicators: parseTiles('1m') }), false);
    expect(r!.yaku.find((y) => y.id === 'dora')!.han).toBe(1); // 2m が1枚
  });
  it('ドラ表示牌9pのドラは1p(3枚)', () => {
    const r = evaluateWin(
      ctx('234m111456p567s88s', '8s', { doraIndicators: parseTiles('9p'), riichi: true }),
      false
    );
    expect(r!.yaku.find((y) => y.id === 'dora')!.han).toBe(3);
  });
});

describe('役満', () => {
  it('国士無双(子ロン32000)', () => {
    const r = evaluateWin(ctx('119m19p19s1234567z', '1m', {}), false);
    expect(ids(r)).toContain('kokushi');
    expect(r!.yakumanCount).toBe(1);
    expect(r!.total).toBe(32000);
  });
  it('四暗刻(ツモ・単騎)', () => {
    const r = evaluateWin(ctx('111m222p333444s55z', '5z', { tsumo: true }), false);
    expect(ids(r)).toContain('suuankou');
  });
  it('シャンポンロンだと四暗刻にならない(三暗刻+トイトイ)', () => {
    const r = evaluateWin(ctx('111m222p333444s55z', '4s', {}), false);
    expect(ids(r)).not.toContain('suuankou');
    expect(ids(r)).toEqual(expect.arrayContaining(['sanankou', 'toitoi']));
  });
  it('大三元', () => {
    const r = evaluateWin(ctx('123m44p555666z', '4p', {}, [pon('777z')]), false);
    expect(ids(r)).toContain('daisangen');
  });
  it('字一色(+大四喜で2倍役満)', () => {
    const r = evaluateWin(ctx('111222444z55z', '5z', {}, [pon('333z')]), false);
    expect(ids(r)).toContain('tsuuiisou');
    expect(ids(r)).toContain('daisuushii');
    expect(r!.yakumanCount).toBeGreaterThanOrEqual(2);
  });
  it('清老頭', () => {
    const r = evaluateWin(ctx('111999m111p99p', '9p', {}, [pon('999s')]), false);
    expect(ids(r)).toContain('chinroutou');
  });
  it('緑一色', () => {
    const r = evaluateWin(ctx('22334466688s666z', '6z', {}), false);
    expect(ids(r)).toContain('ryuuiisou');
  });
  it('九蓮宝燈', () => {
    const r = evaluateWin(ctx('11123455678999m', '5m', {}), false);
    expect(ids(r)).toContain('chuuren');
  });
  it('天和(親・配牌ツモ)', () => {
    const r = evaluateWin(
      ctx('123m456p789s11122z', '2z', { tsumo: true, firstDraw: true, dealer: true }),
      true
    );
    expect(ids(r)).toContain('tenhou');
  });
  it('役満成立時は通常役・ドラを数えない', () => {
    const r = evaluateWin(
      ctx('119m19p19s1234567z', '1m', { riichi: true, doraIndicators: parseTiles('1z') }),
      false
    );
    expect(ids(r)).toEqual(['kokushi']);
  });
});
