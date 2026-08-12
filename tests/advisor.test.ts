import { describe, it, expect } from 'vitest';
import { applyAction, createGame, getLegalActions } from '../src/engine/game';
import { decideTurnAction } from '../src/ai/cpu';
import { advanceUntilHuman } from '../src/engine/runner';
import { DEFAULT_RULES } from '../src/engine/rules';
import { detectTargetYaku, getReactionAdvice, getTurnAdvice, getWarnings } from '../src/advisor/advisor';
import { generateReview } from '../src/advisor/review';
import { glossaryEntry } from '../src/data/glossary';
import { yakuInfo } from '../src/data/yakuList';
import { parseTiles } from '../src/core/tiles';
import type { AdviceItem } from '../src/advisor/templates';

/** 根拠ルールIDが用語集か役図鑑に必ず存在すること */
function expectValidItem(item: AdviceItem) {
  expect(item.proposal.length).toBeGreaterThan(0);
  expect(item.reason.length).toBeGreaterThan(3);
  expect(item.ruleId.length).toBeGreaterThan(0);
  const resolvable = glossaryEntry(item.ruleId) !== undefined || yakuInfo(item.ruleId) !== undefined;
  if (!resolvable) throw new Error(`根拠ルールIDが解決できない: ${item.ruleId}`);
}

describe('advisor: 3点セット構造(提案+理由+根拠)', () => {
  it('手番アドバイスの全項目が理由と根拠を持つ', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const g = createGame(DEFAULT_RULES, seed * 17);
      advanceUntilHuman(g, 0);
      const advice = getTurnAdvice(g, 0);
      expect(advice.items.length).toBeGreaterThan(0);
      for (const item of advice.items) expectValidItem(item);
    }
  });

  it('推奨打牌は必ず合法手に含まれる', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const g = createGame(DEFAULT_RULES, seed * 29);
      advanceUntilHuman(g, 0);
      const advice = getTurnAdvice(g, 0);
      if (advice.recommendedDiscard !== null) {
        const legal = getLegalActions(g, 0).turn;
        const ok = legal.some((a) => a.type === 'discard' && a.tile === advice.recommendedDiscard);
        expect(ok).toBe(true);
      }
    }
  });

  it('アドバイスはゲーム状態を変更しない(読み取り専用)', () => {
    const g = createGame(DEFAULT_RULES, 99);
    advanceUntilHuman(g, 0);
    const before = JSON.stringify({
      hand: g.players[0].hand,
      wall: g.wall.live.length,
      turn: g.turn,
      phase: g.phase,
    });
    getTurnAdvice(g, 0);
    getWarnings(g, 0);
    detectTargetYaku(g, 0);
    generateReview(g, 0);
    const after = JSON.stringify({
      hand: g.players[0].hand,
      wall: g.wall.live.length,
      turn: g.turn,
      phase: g.phase,
    });
    expect(after).toBe(before);
  });
});

describe('advisor: 狙える役の検出', () => {
  it('役牌の対子があれば役牌を提案', () => {
    const g = createGame(DEFAULT_RULES, 1);
    // 手牌を直接差し替えて検証(advisor は読むだけなので安全)
    g.players[0].hand.concealed = parseTiles('123m456p78s55z19m37s'); // 14枚
    const targets = detectTargetYaku(g, 0);
    expect(targets.some((t) => t.id === 'yakuhai-haku')).toBe(true);
  });
  it('中張牌ばかりならタンヤオを提案', () => {
    const g = createGame(DEFAULT_RULES, 1);
    g.players[0].hand.concealed = parseTiles('23456m345678p456s');
    const targets = detectTargetYaku(g, 0);
    expect(targets.some((t) => t.id === 'tanyao')).toBe(true);
  });
  it('一色に寄っていればホンイツを提案', () => {
    const g = createGame(DEFAULT_RULES, 1);
    g.players[0].hand.concealed = parseTiles('12345678m11z55z66z');
    const targets = detectTargetYaku(g, 0);
    expect(targets.some((t) => t.id === 'honitsu')).toBe(true);
  });
  it('対子が多ければ七対子を提案', () => {
    const g = createGame(DEFAULT_RULES, 1);
    g.players[0].hand.concealed = parseTiles('1122m3344p5566s77z');
    const targets = detectTargetYaku(g, 0);
    expect(targets.some((t) => t.id === 'chiitoi')).toBe(true);
  });
  it('門前ならリーチが必ず選択肢に入る', () => {
    const g = createGame(DEFAULT_RULES, 5);
    advanceUntilHuman(g, 0);
    const targets = detectTargetYaku(g, 0);
    expect(targets.some((t) => t.id === 'riichi')).toBe(true);
  });
});

describe('advisor: ふりかえり', () => {
  it('局終了後に1〜3件、全て3点セットで返す', () => {
    for (let seed = 1; seed <= 8; seed++) {
      const g = createGame(DEFAULT_RULES, seed * 41);
      for (;;) {
        const r = advanceUntilHuman(g, -1);
        if (r === 'handEnd' || r === 'end') break;
      }
      const review = generateReview(g, 0);
      expect(review.length).toBeGreaterThanOrEqual(1);
      expect(review.length).toBeLessThanOrEqual(3);
      for (const item of review) expectValidItem(item);
    }
  });
});

describe('advisor: 反応時のアドバイス', () => {
  it('反応候補があるとき、項目は3点セットで返る', () => {
    // 人間に反応候補が来る局面まで自動で進める
    let checked = 0;
    for (let seed = 1; seed <= 40 && checked < 3; seed++) {
      const g = createGame(DEFAULT_RULES, seed * 53);
      let guard = 0;
      for (;;) {
        const r = advanceUntilHuman(g, 0);
        if (r === 'handEnd' || r === 'end') break;
        if (r === 'humanReaction') {
          const advice = getReactionAdvice(g, 0);
          for (const item of advice.items) expectValidItem(item);
          checked++;
          break;
        }
        if (r === 'humanTurn') {
          // 人間もCPUロジックで打つ
          applyAction(g, 0, decideTurnAction(g, 0));
        }
        if (++guard > 400) break;
      }
    }
    expect(checked).toBeGreaterThan(0);
  });
});

