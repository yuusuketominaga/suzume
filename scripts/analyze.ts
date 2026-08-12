/**
 * CLI デバッグ: 手牌文字列を渡すとシャンテン数・待ち・成立しうる役を表示
 *   例: npx tsx scripts/analyze.ts "123m456p789s1122z"
 */
import { parseTiles, tileName, toCounts } from '../src/core/tiles';
import { shanten, waitTiles, analyzeDiscards } from '../src/core/shanten';
import { evaluateWin } from '../src/core/yaku';

const input = process.argv[2];
if (!input) {
  console.log('使い方: tsx scripts/analyze.ts "123m456p789s1122z"');
  process.exit(1);
}

const tiles = parseTiles(input);
const counts = toCounts(tiles);
console.log(`手牌: ${tiles.map(tileName).join(' ')}(${tiles.length}枚)`);

const s = shanten(counts);
console.log(`シャンテン数: ${s}${s === -1 ? '(和了形)' : s === 0 ? '(テンパイ)' : ''}`);

if (tiles.length % 3 === 1) {
  const waits = waitTiles(counts);
  if (waits.length > 0) console.log(`待ち: ${waits.map(tileName).join(' ')}`);
} else if (tiles.length % 3 === 2) {
  if (s === -1) {
    const result = evaluateWin(
      {
        concealed: tiles,
        melds: [],
        winTile: tiles[tiles.length - 1],
        tsumo: true,
        riichi: false,
        doubleRiichi: false,
        ippatsu: false,
        seatWind: 0,
        roundWind: 0,
        lastTile: false,
        rinshan: false,
        chankan: false,
        doraIndicators: [],
        uraIndicators: [],
      },
      false
    );
    if (result) {
      console.log(`役: ${result.yaku.map((y) => `${y.name}(${y.han}翻)`).join(' ')}`);
      console.log(`${result.han}翻 ${result.fu}符 → ${result.total}点`);
    } else {
      console.log('役なし(あがれません)');
    }
  } else {
    console.log('打牌候補(上位5件):');
    const options = analyzeDiscards(counts).sort(
      (a, b) => a.shantenAfter - b.shantenAfter || b.usefulCount - a.usefulCount
    );
    for (const o of options.slice(0, 5)) {
      console.log(
        `  ${tileName(o.discard)} 切り → ${o.shantenAfter}シャンテン 受け入れ ${o.usefulCount}枚 (${o.usefulTiles.map(tileName).join(' ')})`
      );
    }
  }
}
