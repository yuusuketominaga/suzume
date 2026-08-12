/**
 * core/agari.ts — 和了形判定と面子分解
 */
import type { Counts, Decomposition, DecompSet, Meld, Tile } from './types';
import { isSuited, numOf, toCounts } from './tiles';

/** 標準形(4面子1雀頭 - 副露分)として和了か。counts は門前部分のみ。 */
export function isStandardAgari(counts: Counts, meldCount = 0): boolean {
  return decomposeStandard(counts, meldCount).length > 0;
}

/** 七対子か(門前14枚のみ) */
export function isChiitoi(counts: Counts): boolean {
  let pairs = 0;
  for (let t = 0; t < 34; t++) {
    if (counts[t] === 2) pairs++;
    else if (counts[t] !== 0) return false; // 同一牌4枚(2対子扱い)は不可
  }
  return pairs === 7;
}

const YAO_TILES: Tile[] = [0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33];

/** 国士無双か(門前14枚のみ) */
export function isKokushi(counts: Counts): boolean {
  let pair = false;
  let kinds = 0;
  let total = 0;
  for (let t = 0; t < 34; t++) total += counts[t];
  if (total !== 14) return false;
  for (const t of YAO_TILES) {
    if (counts[t] === 0) return false;
    if (counts[t] === 2) pair = true;
    if (counts[t] > 2) return false;
    kinds++;
  }
  // 么九牌以外を含まないこと
  for (let t = 0; t < 34; t++) {
    if (counts[t] > 0 && !YAO_TILES.includes(t)) return false;
  }
  return kinds === 13 && pair;
}

/** 和了形か(標準・七対子・国士のいずれか) */
export function isAgari(counts: Counts, meldCount = 0): boolean {
  if (isStandardAgari(counts, meldCount)) return true;
  if (meldCount === 0 && (isChiitoi(counts) || isKokushi(counts))) return true;
  return false;
}

/** 門前部分の counts を 4-meldCount 面子 + 1雀頭 に分解(全パターン列挙) */
export function decomposeStandard(counts: Counts, meldCount = 0): { sets: DecompSet[]; pair: Tile }[] {
  const need = 4 - meldCount;
  const results: { sets: DecompSet[]; pair: Tile }[] = [];
  const c = [...counts];

  const extract = (idx: number, sets: DecompSet[], pair: Tile) => {
    let i = idx;
    while (i < 34 && c[i] === 0) i++;
    if (i >= 34) {
      if (sets.length === need) results.push({ sets: [...sets], pair });
      return;
    }
    if (sets.length >= need) {
      // 面子は揃った。残りが全部消えていなければ失敗
      return;
    }
    // 刻子
    if (c[i] >= 3) {
      c[i] -= 3;
      sets.push({ kind: 'triplet', tile: i, open: false, kan: false });
      extract(i, sets, pair);
      sets.pop();
      c[i] += 3;
    }
    // 順子
    if (isSuited(i) && numOf(i) <= 7 && c[i + 1] > 0 && c[i + 2] > 0) {
      c[i]--;
      c[i + 1]--;
      c[i + 2]--;
      sets.push({ kind: 'run', tile: i, open: false, kan: false });
      extract(i, sets, pair);
      sets.pop();
      c[i]++;
      c[i + 1]++;
      c[i + 2]++;
    }
  };

  // 雀頭を先に選ぶ
  for (let p = 0; p < 34; p++) {
    if (c[p] >= 2) {
      c[p] -= 2;
      extract(0, [], p);
      c[p] += 2;
    }
  }
  // 重複除去(同一分解が複数経路で出うる)
  const seen = new Set<string>();
  return results.filter((r) => {
    const key =
      r.pair + '|' + r.sets.map((s) => `${s.kind}${s.tile}`).sort().join(',');
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** 副露も含めた完全な分解一覧を返す(役判定用) */
export function allDecompositions(concealed: Tile[], melds: Meld[]): Decomposition[] {
  const counts = toCounts(concealed);
  const out: Decomposition[] = [];

  const meldSets: DecompSet[] = melds.map((m) => {
    if (m.type === 'chi') return { kind: 'run', tile: Math.min(...m.tiles), open: true, kan: false };
    const open = m.type !== 'ankan';
    const kan = m.type === 'ankan' || m.type === 'minkan' || m.type === 'kakan';
    return { kind: 'triplet', tile: m.tiles[0], open, kan };
  });

  for (const d of decomposeStandard(counts, melds.length)) {
    out.push({ kind: 'standard', sets: [...d.sets, ...meldSets], pair: d.pair });
  }
  if (melds.length === 0) {
    if (isChiitoi(counts)) {
      const pairs: Tile[] = [];
      for (let t = 0; t < 34; t++) if (counts[t] === 2) pairs.push(t);
      out.push({ kind: 'chiitoi', sets: [], pair: pairs[0], pairs });
    }
    if (isKokushi(counts)) {
      let pair: Tile = 0;
      for (let t = 0; t < 34; t++) if (counts[t] === 2) pair = t;
      out.push({ kind: 'kokushi', sets: [], pair });
    }
  }
  return out;
}
