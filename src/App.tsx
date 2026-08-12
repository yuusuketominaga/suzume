/**
 * App.tsx — 画面遷移と習得状況の管理
 */
import { useRef, useState } from 'react';
import { Home } from './ui/Home';
import { GameScreen } from './ui/GameScreen';
import { YakuDex } from './ui/YakuDex';
import type { GameState } from './engine/game';
import { DEFAULT_RULES, type Rules } from './engine/rules';
import {
  loadProgress, recordGameEnd, recordWin, saveProgress, type Progress,
} from './data/progress';

type Screen = 'home' | 'game';

export function App() {
  const [screen, setScreen] = useState<Screen>('home');
  const [assistLevel, setAssistLevel] = useState<1 | 2 | 3>(1);
  const [gameLength, setGameLength] = useState<'tonpuu' | 'hanchan'>('tonpuu');
  const [progress, setProgress] = useState<Progress>(() => loadProgress());
  const [seed, setSeed] = useState(1);
  const [homeDexOpen, setHomeDexOpen] = useState(false);
  const [levelUpSuggestion, setLevelUpSuggestion] = useState<2 | 3 | null>(null);

  // 対局中の一時トラッキング(卒業判定用)
  const helpUsedRef = useRef(false);
  const winsThisGameRef = useRef(0);
  const countedHands = useRef<Set<number>>(new Set());

  const updateProgress = (p: Progress) => {
    setProgress(p);
    saveProgress(p);
  };

  const startGame = () => {
    // チュートリアル中は毎回同じ配牌(seed固定)で安心して学べるようにする
    const s = progress.tutorialDone ? Math.floor(Math.random() * 2 ** 31) : 20260812;
    setSeed(s);
    helpUsedRef.current = false;
    winsThisGameRef.current = 0;
    countedHands.current = new Set();
    setScreen('game');
  };

  const rules: Rules = { ...DEFAULT_RULES, gameLength };

  const handleHandEnd = (g: GameState) => {
    if (countedHands.current.has(g.handCount)) return;
    countedHands.current.add(g.handCount);
    const res = g.handResult;
    if (res?.type === 'win') {
      const myWin = res.wins.find((w) => w.player === 0);
      if (myWin) {
        winsThisGameRef.current++;
        updateProgress(
          recordWin(
            loadProgress(),
            myWin.result.yaku.map((y) => y.id),
            assistLevel
          )
        );
      }
    }
  };

  const handleExit = (finished: boolean, _g: GameState | null) => {
    let p = loadProgress();
    if (finished) {
      p = recordGameEnd(p, assistLevel, {
        helpUsed: helpUsedRef.current,
        winsThisGame: winsThisGameRef.current,
      });
      // レベル昇格の提案
      if (assistLevel === 1 && p.lv1Wins >= 3 && !p.suggestedLv2) {
        p = { ...p, suggestedLv2: true };
        setLevelUpSuggestion(2);
      } else if (assistLevel === 2 && p.lv2Wins >= 3 && !p.suggestedLv3) {
        p = { ...p, suggestedLv3: true };
        setLevelUpSuggestion(3);
      }
    }
    updateProgress(p);
    setScreen('home');
  };

  if (screen === 'game') {
    return (
      <GameScreen
        rules={rules}
        seed={seed}
        assistLevel={assistLevel}
        progress={progress}
        tutorialActive={!progress.tutorialDone}
        onTutorialDone={() => updateProgress({ ...loadProgress(), tutorialDone: true })}
        onHelpUsed={() => {
          helpUsedRef.current = true;
        }}
        onHandEnd={handleHandEnd}
        onExit={handleExit}
      />
    );
  }

  return (
    <>
      <Home
        assistLevel={assistLevel}
        setAssistLevel={setAssistLevel}
        gameLength={gameLength}
        setGameLength={setGameLength}
        progress={progress}
        onStart={startGame}
        onOpenYakuDex={() => setHomeDexOpen(true)}
      />
      {homeDexOpen && (
        <YakuDex progress={progress} achievableIds={[]} onClose={() => setHomeDexOpen(false)} />
      )}
      {levelUpSuggestion && (
        <div className="overlay">
          <div className="modal" style={{ maxWidth: 460 }}>
            <h2>そろそろ次のレベルへ?</h2>
            <p style={{ fontSize: 14, lineHeight: 1.8 }}>
              {levelUpSuggestion === 2 ? (
                <>
                  Lv1 で3回以上あがれました!次は <b>Lv2(聞けば教える)</b> に上げてみませんか?
                  普段はシャンテン数だけが表示され、困ったときだけ「どうすれば?」ボタンで解説が読めます。
                  自分で考える練習が、卒業への近道です。
                </>
              ) : (
                <>
                  Lv2 で3回以上あがれました!いよいよ <b>Lv3(ノーヒント)</b> に挑戦してみませんか?
                  実物の雀卓と同じ、支援なしの環境です。ここで1戦完走して自力であがれたら卒業です。
                </>
              )}
            </p>
            <div className="close-row">
              <button onClick={() => setLevelUpSuggestion(null)}>今のままでいい</button>
              <button
                className="primary"
                onClick={() => {
                  setAssistLevel(levelUpSuggestion);
                  setLevelUpSuggestion(null);
                }}
              >
                Lv{levelUpSuggestion} に上げる
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
