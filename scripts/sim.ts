/**
 * 自動対局シミュレーション(エンジンの安定性検証)
 *   bun scripts/sim.ts [対局数=1000] [seed開始=1]
 * クラッシュ・点数不整合・終局しない対局を検出する。
 */
import { createGame, startNextHand } from '../src/engine/game';
import { advanceUntilHuman } from '../src/engine/runner';
import { DEFAULT_RULES } from '../src/engine/rules';

const games = Number(process.argv[2] ?? 1000);
const seedStart = Number(process.argv[3] ?? 1);

const t0 = Date.now();
let hands = 0;
let wins = 0;
let ryuukyoku = 0;
let riichis = 0;
let calls = 0;
let errors = 0;

for (let i = 0; i < games; i++) {
  const seed = seedStart + i;
  try {
    const g = createGame(DEFAULT_RULES, seed * 2654435761 % 2 ** 31);
    let guard = 0;
    for (;;) {
      const r = advanceUntilHuman(g, -1);
      if (r === 'end') break;
      if (r === 'handEnd') {
        if (g.handResult!.type === 'win') wins++;
        else ryuukyoku++;
        if (g.gameOver) break;
        startNextHand(g);
      }
      if (++guard > 300) throw new Error('対局が終わらない');
    }
    hands += g.handCount;
    for (const ev of g.events) {
      if (ev.kind === 'discard' && ev.riichi) riichis++;
      if (ev.kind === 'call') calls++;
    }
    const sum = g.players.reduce((s, p) => s + p.score, 0) + g.riichiSticks * 1000;
    if (sum !== 100000) throw new Error(`点数総和 ${sum}`);
  } catch (e) {
    errors++;
    console.error(`seed=${seed}: ${(e as Error).message}`);
  }
}

console.log(
  `${games}戦 / ${hands}局 / ${Date.now() - t0}ms\n` +
    `和了${wins} 流局${ryuukyoku} リーチ${riichis} 鳴き${calls} エラー${errors}`
);
process.exit(errors > 0 ? 1 : 0);
