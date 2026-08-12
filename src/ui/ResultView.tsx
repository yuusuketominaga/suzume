/**
 * ui/ResultView.tsx — 局結果・最終結果の表示
 */
import type { GameState } from '../engine/game';
import { finalRanking, seatWind } from '../engine/game';
import { TileView } from './Tile';
import { tileName } from '../core/tiles';

const WIND_NAMES = ['東', '南', '西', '北'];
const NAMES = ['あなた', 'CPU 壱', 'CPU 弐', 'CPU 参'];

export function ResultView(props: {
  g: GameState;
  onNext: () => void;
  onHide: () => void;
  extra?: React.ReactNode;
}) {
  const { g, onNext, onHide } = props;
  const res = g.handResult;
  if (!res) return null;
  const isGameEnd = g.phase === 'end';

  return (
    <div className="overlay">
      <div className="modal">
        {res.type === 'win' ? (
          res.wins.map((w, i) => (
            <div key={i}>
              <h2>
                {NAMES[w.player]} の{w.from === null ? 'ツモ' : `ロン(${NAMES[w.from]} から)`}
                あがり
              </h2>
              <div className="result-hand">
                {[...w.hand.concealed].sort((a, b) => a - b).map((t, j) => (
                  <TileView key={j} tile={t} size="sm" />
                ))}
                {w.from !== null && <TileView tile={w.winTile} size="sm" className="recommended" />}
                {w.hand.melds.map((m, j) => (
                  <span key={j} style={{ marginLeft: 10, display: 'inline-flex', gap: 1 }}>
                    {m.tiles.map((t, k) => (
                      <TileView key={k} tile={t} size="sm" />
                    ))}
                  </span>
                ))}
              </div>
              {w.from !== null && (
                <div style={{ fontSize: 12, color: '#888' }}>
                  あがり牌: {tileName(w.winTile)}(黄枠)
                </div>
              )}
              <table className="yaku-table">
                <tbody>
                  {w.result.yaku.map((y, j) => (
                    <tr key={j}>
                      <td>{y.name}</td>
                      <td className="han">{y.yakuman ? '役満' : `${y.han}翻`}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="result-points">
                {w.result.yakumanCount === 0 && (
                  <span style={{ fontSize: 15, marginRight: 10 }}>
                    {w.result.han}翻 {w.result.fu > 0 ? `${w.result.fu}符` : ''}
                  </span>
                )}
                {w.totalWithBonus} 点
                {w.result.limitName && <span className="result-limit">{w.result.limitName}</span>}
              </div>
            </div>
          ))
        ) : (
          <div>
            <h2>流局</h2>
            <p style={{ fontSize: 14 }}>
              山が尽きました。テンパイ:{' '}
              {res.tenpai.length === 0 ? '全員ノーテン' : res.tenpai.map((p) => NAMES[p]).join('、')}
            </p>
          </div>
        )}

        <h3>点数の動き</h3>
        <table className="score-delta-table">
          <tbody>
            {g.players.map((p, i) => (
              <tr key={i}>
                <td>
                  {WIND_NAMES[seatWind(g, i)]} {NAMES[i]}
                </td>
                <td>{p.score} 点</td>
                <td className={res.scoreDelta[i] > 0 ? 'delta-plus' : res.scoreDelta[i] < 0 ? 'delta-minus' : ''}>
                  {res.scoreDelta[i] > 0 ? '+' : ''}
                  {res.scoreDelta[i] !== 0 ? res.scoreDelta[i] : ''}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {props.extra}

        {isGameEnd && (
          <>
            <h3>最終結果</h3>
            <table className="score-delta-table">
              <tbody>
                {finalRanking(g).map((p, rank) => (
                  <tr key={p}>
                    <td>{rank + 1} 位</td>
                    <td>{NAMES[p]}</td>
                    <td>{g.players[p].score} 点</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}

        <div className="close-row">
          <button onClick={onHide}>卓を見る</button>
          <button className="primary" onClick={onNext}>
            {isGameEnd ? '結果を確定してホームへ' : '次の局へ'}
          </button>
        </div>
      </div>
    </div>
  );
}
