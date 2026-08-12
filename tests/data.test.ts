import { describe, it, expect } from 'vitest';
import { YAKU_LIST, yakuInfo } from '../src/data/yakuList';
import { GLOSSARY, glossaryEntry } from '../src/data/glossary';

/** エンジン(yaku.ts)が出力しうる役 id 一覧 */
const ENGINE_YAKU_IDS = [
  'riichi', 'double-riichi', 'ippatsu', 'tsumo', 'pinfu', 'tanyao',
  'yakuhai-haku', 'yakuhai-hatsu', 'yakuhai-chun', 'yakuhai-seat', 'yakuhai-round',
  'iipeiko', 'ryanpeikou', 'sanshoku', 'sanshoku-doukou', 'ittsuu',
  'chanta', 'junchan', 'toitoi', 'sanankou', 'sankantsu', 'honroutou',
  'shousangen', 'honitsu', 'chinitsu', 'chiitoi',
  'haitei', 'houtei', 'rinshan', 'chankan', 'dora', 'ura-dora',
  'kokushi', 'suuankou', 'daisangen', 'daisuushii', 'shousuushii',
  'tsuuiisou', 'chinroutou', 'ryuuiisou', 'chuuren', 'suukantsu', 'tenhou', 'chihou',
];

describe('役図鑑データ', () => {
  it('エンジンの全役 id が図鑑に載っている(junchan は chanta 内で解説)', () => {
    const exceptions = new Set(['junchan']); // チャンタの項に含む
    for (const id of ENGINE_YAKU_IDS) {
      if (exceptions.has(id)) continue;
      if (yakuInfo(id) === undefined) throw new Error(`役図鑑に ${id} がない`);
    }
  });
  it('図鑑の全エントリに名前・読み・形・コツがある', () => {
    for (const y of YAKU_LIST) {
      expect(y.name.length).toBeGreaterThan(0);
      expect(y.reading.length).toBeGreaterThan(0);
      expect(y.shape.length).toBeGreaterThan(5);
      expect(y.tips.length).toBeGreaterThan(3);
      expect([1, 2, 3, 4]).toContain(y.group);
      expect(y.rarity).toBeGreaterThanOrEqual(1);
      expect(y.rarity).toBeLessThanOrEqual(5);
    }
  });
  it('id の重複がない', () => {
    const ids = YAKU_LIST.map((y) => y.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
  it('第1群は企画書どおり(リーチ・役牌・タンヤオ・ピンフ)', () => {
    const g1 = YAKU_LIST.filter((y) => y.group === 1).map((y) => y.id);
    expect(g1).toContain('riichi');
    expect(g1).toContain('tanyao');
    expect(g1).toContain('pinfu');
    expect(g1).toContain('yakuhai-haku');
  });
});

describe('用語集データ', () => {
  it('id の重複がない', () => {
    const ids = GLOSSARY.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
  it('advisor が使う根拠ルール id が存在する', () => {
    for (const id of [
      'rule-4sets1pair', 'rule-yaku-needed', 'rule-furiten', 'rule-riichi-cond',
      'rule-menzen', 'rule-naki-tradeoff', 'rule-shanten', 'rule-ukeire',
      'rule-isolated', 'rule-safety', 'rule-dora', 'machi', 'noten',
    ]) {
      if (glossaryEntry(id) === undefined) throw new Error(`用語集に ${id} がない`);
    }
  });
  it('全エントリに用語と説明がある', () => {
    for (const e of GLOSSARY) {
      expect(e.term.length).toBeGreaterThan(0);
      expect(e.text.length).toBeGreaterThan(4);
    }
  });
});
