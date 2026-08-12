/**
 * data/progress.ts — 習得状況・卒業条件の記録(localStorage 保存)
 */

export interface Progress {
  /** 自力和了した役 id → 回数 */
  learnedYaku: Record<string, number>;
  /** レベル別の自力和了回数 */
  lv1Wins: number;
  lv2Wins: number;
  lv3Wins: number;
  /** Lv3 で最後まで完走した対局数 */
  lv3Completed: number;
  /** Lv3 でヘルプ(アドバイス・役図鑑)を開かず完走した対局数 */
  lv3CompletedNoHelp: number;
  /** 卒業(Lv3 完走+自力和了+ヘルプなし を1戦で同時達成) */
  graduated: boolean;
  totalGames: number;
  tutorialDone: boolean;
  /** レベル昇格の提案を表示済みか */
  suggestedLv2: boolean;
  suggestedLv3: boolean;
}

export const EMPTY_PROGRESS: Progress = {
  learnedYaku: {},
  lv1Wins: 0,
  lv2Wins: 0,
  lv3Wins: 0,
  lv3Completed: 0,
  lv3CompletedNoHelp: 0,
  graduated: false,
  totalGames: 0,
  tutorialDone: false,
  suggestedLv2: false,
  suggestedLv3: false,
};

const KEY = 'suzume-progress-v1';

export function loadProgress(): Progress {
  try {
    const raw = globalThis.localStorage?.getItem(KEY);
    if (!raw) return { ...EMPTY_PROGRESS };
    return { ...EMPTY_PROGRESS, ...(JSON.parse(raw) as Partial<Progress>) };
  } catch {
    return { ...EMPTY_PROGRESS };
  }
}

export function saveProgress(p: Progress): void {
  try {
    globalThis.localStorage?.setItem(KEY, JSON.stringify(p));
  } catch {
    // 保存できなくてもゲームは続行
  }
}

/** 自力和了を記録 */
export function recordWin(p: Progress, yakuIds: string[], level: 1 | 2 | 3): Progress {
  const learned = { ...p.learnedYaku };
  for (const id of yakuIds) {
    if (id === 'dora' || id === 'ura-dora') continue; // ドラは役ではない
    learned[id] = (learned[id] ?? 0) + 1;
  }
  const next = { ...p, learnedYaku: learned };
  if (level === 1) next.lv1Wins++;
  if (level === 2) next.lv2Wins++;
  if (level === 3) next.lv3Wins++;
  return next;
}

/** 対局完走を記録 */
export function recordGameEnd(
  p: Progress,
  level: 1 | 2 | 3,
  opts: { helpUsed: boolean; winsThisGame: number }
): Progress {
  const next = { ...p, totalGames: p.totalGames + 1 };
  if (level === 3) {
    next.lv3Completed++;
    if (!opts.helpUsed) {
      next.lv3CompletedNoHelp++;
      if (opts.winsThisGame > 0) next.graduated = true;
    }
  }
  return next;
}

export interface GraduationStatus {
  selfWin: boolean;
  noHelp: boolean;
  completed: boolean;
  graduated: boolean;
}

export function graduationStatus(p: Progress): GraduationStatus {
  return {
    selfWin: p.lv3Wins > 0,
    noHelp: p.lv3CompletedNoHelp > 0,
    completed: p.lv3Completed > 0,
    graduated: p.graduated,
  };
}
