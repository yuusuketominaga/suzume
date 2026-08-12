/**
 * ui/Home.tsx — ホーム画面(対局開始・アシストレベル・習得状況)
 */
import type { Progress } from '../data/progress';
import { graduationStatus } from '../data/progress';
import { YAKU_LIST } from '../data/yakuList';

export function Home(props: {
  assistLevel: 1 | 2 | 3;
  setAssistLevel: (lv: 1 | 2 | 3) => void;
  gameLength: 'tonpuu' | 'hanchan';
  setGameLength: (m: 'tonpuu' | 'hanchan') => void;
  progress: Progress;
  onStart: () => void;
  onOpenYakuDex: () => void;
}) {
  const { assistLevel, setAssistLevel, gameLength, setGameLength, progress } = props;
  const grad = graduationStatus(progress);
  const learnedCount = Object.keys(progress.learnedYaku).length;
  const group12 = YAKU_LIST.filter((y) => y.group <= 2);
  const learned12 = group12.filter((y) => progress.learnedYaku[y.id]).length;

  return (
    <div className="home">
      <div className="home-card">
        <h1>
          スズメ<span className="sub">— 麻雀学習ゲーム</span>
        </h1>
        <p className="tagline">
          役をひとつも知らなくて大丈夫。CPU 3人と打ちながら、手引きなしで麻雀が打てるようになるまで練習しましょう。
        </p>

        <div className="home-section">
          <h3>アシストレベル</h3>
          <div className="level-select">
            <button className={assistLevel === 1 ? 'selected' : ''} onClick={() => setAssistLevel(1)}>
              <strong>Lv1 フルガイド</strong>
              切る牌の候補と理由、狙える役、待ちを常に表示します。初めてはこちら。
            </button>
            <button className={assistLevel === 2 ? 'selected' : ''} onClick={() => setAssistLevel(2)}>
              <strong>Lv2 聞けば教える</strong>
              普段はシャンテン数だけ。「どうすれば?」を押したときだけ解説します。
            </button>
            <button className={assistLevel === 3 ? 'selected' : ''} onClick={() => setAssistLevel(3)}>
              <strong>Lv3 ノーヒント</strong>
              実物の雀卓と同じ。ふりかえりだけ残ります。卒業判定はこのレベルで。
            </button>
          </div>
        </div>

        <div className="home-section">
          <h3>対局の長さ</h3>
          <div className="mode-select">
            <button className={gameLength === 'tonpuu' ? 'selected' : ''} onClick={() => setGameLength('tonpuu')}>
              東風戦(4局・15分くらい)
            </button>
            <button className={gameLength === 'hanchan' ? 'selected' : ''} onClick={() => setGameLength('hanchan')}>
              半荘戦(8局・卒業判定用)
            </button>
          </div>
        </div>

        <div className="home-section">
          <h3>あなたの進み具合</h3>
          <div className="progress-box">
            <div>
              覚えた役(自力であがった役): <b>{learnedCount}</b> 種
              (第1群・第2群: {learned12}/{group12.length})
            </div>
            <div style={{ marginTop: 6 }}>卒業条件(ノーヒントで1戦完走しながら):</div>
            <ul>
              <li className={grad.selfWin ? 'check-ok' : 'check-no'}>
                {grad.selfWin ? '✔' : '□'} 自力で1回以上あがる(達成回数: {progress.lv3Wins})
              </li>
              <li className={grad.noHelp ? 'check-ok' : 'check-no'}>
                {grad.noHelp ? '✔' : '□'} ヘルプ・図鑑を開かずに完走
              </li>
              <li className={grad.completed ? 'check-ok' : 'check-no'}>
                {grad.completed ? '✔' : '□'} 最後まで完走(完走回数: {progress.lv3Completed})
              </li>
            </ul>
            {grad.graduated && (
              <div style={{ marginTop: 8, fontWeight: 700, color: '#2e7d46' }}>
                🎉 卒業おめでとう!もう手引きなしで麻雀が打てます。
              </div>
            )}
          </div>
        </div>

        <div className="start-row">
          <button className="start-btn" onClick={props.onStart}>
            対局をはじめる
          </button>
          <button className="secondary" onClick={props.onOpenYakuDex}>
            役図鑑を見る
          </button>
        </div>
      </div>
    </div>
  );
}
