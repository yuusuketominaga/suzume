/**
 * ui/GameScreen.tsx — 対局画面(進行コントローラ+学習支援)
 * エンジンの getLegalActions() の結果をボタン化するだけで、ルール判定は書かない。
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { GameState } from '../engine/game';
import {
  applyAction, createGame, getLegalActions, isFuriten, playerWaits, seatWind, startNextHand,
} from '../engine/game';
import type { Rules } from '../engine/rules';
import { decideReaction, decideTurnAction } from '../ai/cpu';
import type { Tile } from '../core/types';
import { tileName, toCounts } from '../core/tiles';
import { shanten } from '../core/shanten';
import { currentDora } from '../core/wall';
import { achievableYakuIds, getReactionAdvice, getTurnAdvice, getWaitsInfo, getWarnings } from '../advisor/advisor';
import { generateReview } from '../advisor/review';
import type { Progress } from '../data/progress';
import { TileBack, TileView } from './Tile';
import { ResultView } from './ResultView';
import { AdvicePanel, WarnBanner } from './AdvicePanel';
import { RuleModal } from './RuleModal';
import { YakuDex } from './YakuDex';
import { TUTORIAL_STEPS, TutorialBox } from './Tutorial';
import type { ReactionAction, TurnAction } from '../engine/actions';

const HUMAN = 0;
const WIND_NAMES = ['東', '南', '西', '北'];
const NAMES = ['あなた', 'CPU 壱', 'CPU 弐', 'CPU 参'];

export interface GameScreenProps {
  rules: Rules;
  seed: number;
  assistLevel: 1 | 2 | 3;
  progress: Progress;
  tutorialActive: boolean;
  onTutorialDone: () => void;
  onHelpUsed: () => void;
  onHandEnd: (g: GameState) => void;
  onExit: (finished: boolean, state: GameState | null) => void;
}

export function GameScreen(props: GameScreenProps) {
  const { rules, seed, assistLevel, onExit } = props;
  const stateRef = useRef<GameState | null>(null);
  if (stateRef.current === null) {
    stateRef.current = createGame(rules, seed);
  }
  const g = stateRef.current;
  const [version, setVersion] = useState(0);
  const [riichiArmed, setRiichiArmed] = useState(false);
  const [showResult, setShowResult] = useState(true);
  const [adviceOpen, setAdviceOpen] = useState(false); // Lv2: 「どうすれば?」
  const [ruleId, setRuleId] = useState<string | null>(null);
  const [dexOpen, setDexOpen] = useState(false);
  const [tutorialStep, setTutorialStep] = useState(0);
  const [fuDetail, setFuDetail] = useState(false);
  const bump = () => setVersion((x) => x + 1);

  const tutorialWaiting =
    props.tutorialActive &&
    tutorialStep < TUTORIAL_STEPS.length &&
    TUTORIAL_STEPS[tutorialStep].manualNext;

  // CPU の進行(演出用の短いウェイト)。チュートリアルの説明中は停止。
  useEffect(() => {
    if (tutorialWaiting) return;
    if (g.phase === 'turn' && g.turn !== HUMAN) {
      const t = setTimeout(() => {
        if (g.phase === 'turn' && g.turn !== HUMAN) {
          applyAction(g, g.turn, decideTurnAction(g, g.turn));
          bump();
        }
      }, 500);
      return () => clearTimeout(t);
    }
    if (g.phase === 'reaction' && g.reaction) {
      const cpuPending = g.reaction.pending.filter((q) => q !== HUMAN);
      if (cpuPending.length > 0) {
        const t = setTimeout(() => {
          for (const q of cpuPending) {
            if (g.phase === 'reaction' && g.reaction && g.reaction.pending.includes(q)) {
              applyAction(g, q, decideReaction(g, q));
            }
          }
          bump();
        }, 300);
        return () => clearTimeout(t);
      }
    }
    // リーチ済みの人間: ツモ和了・カンがなければ自動でツモ切り
    if (g.phase === 'turn' && g.turn === HUMAN && g.players[HUMAN].riichi) {
      const legal = getLegalActions(g, HUMAN).turn;
      if (legal.length === 1 && legal[0].type === 'discard') {
        const t = setTimeout(() => {
          if (g.phase === 'turn' && g.turn === HUMAN) {
            applyAction(g, HUMAN, legal[0]);
            bump();
          }
        }, 650);
        return () => clearTimeout(t);
      }
    }
  }, [version, tutorialWaiting]);

  // 局終了の通知(1回だけ)
  const notifiedHand = useRef(-1);
  useEffect(() => {
    if ((g.phase === 'handEnd' || g.phase === 'end') && notifiedHand.current !== g.handCount) {
      notifiedHand.current = g.handCount;
      setShowResult(true);
      setFuDetail(false);
      props.onHandEnd(g);
    }
  }, [version]);

  // チュートリアル: 操作待ちステップの完了検知
  useEffect(() => {
    if (!props.tutorialActive) return;
    const def = TUTORIAL_STEPS[tutorialStep];
    if (def && !def.manualNext && def.isDone?.(g)) {
      setTutorialStep((s) => s + 1);
    }
  }, [version, tutorialStep]);

  const legal = getLegalActions(g, HUMAN);
  const me = g.players[HUMAN];
  const myTurn = g.phase === 'turn' && g.turn === HUMAN;
  const humanReacting = g.phase === 'reaction' && !!g.reaction?.pending.includes(HUMAN);

  // ---------------- 学習支援(advisor は読み取り専用) ----------------
  const adviceVisible = assistLevel === 1 || (assistLevel === 2 && adviceOpen);
  const advice = useMemo(() => {
    if (!adviceVisible) return null;
    if (myTurn) return getTurnAdvice(g, HUMAN);
    if (humanReacting) return getReactionAdvice(g, HUMAN);
    return null;
  }, [version, adviceVisible, assistLevel]);

  const warnings = useMemo(() => {
    if (assistLevel === 3 || !myTurn) return [];
    return getWarnings(g, HUMAN);
  }, [version, assistLevel]);

  // Lv1: 手番以外でもテンパイ中は「何待ち+概算点数」を常時表示
  const waitsPanel = useMemo(() => {
    if (assistLevel !== 1 || myTurn || humanReacting) return null;
    if (g.phase !== 'turn' && g.phase !== 'reaction') return null;
    return getWaitsInfo(g, HUMAN);
  }, [version, assistLevel]);

  const dexAchievable = useMemo(
    () => (dexOpen ? achievableYakuIds(g, HUMAN) : []),
    [dexOpen, version]
  );

  // ---------------- 操作 ----------------
  const discardOptions = legal.turn.filter(
    (a): a is TurnAction & { type: 'discard' } => a.type === 'discard'
  );
  const riichiTiles = new Set(discardOptions.filter((a) => a.riichi).map((a) => a.tile));
  const normalTiles = new Set(discardOptions.filter((a) => !a.riichi).map((a) => a.tile));

  const handleTileClick = (tile: Tile) => {
    if (!myTurn) return;
    if (riichiArmed) {
      if (riichiTiles.has(tile)) {
        applyAction(g, HUMAN, { type: 'discard', tile, riichi: true });
        setRiichiArmed(false);
        setAdviceOpen(false);
        bump();
      }
      return;
    }
    if (normalTiles.has(tile)) {
      applyAction(g, HUMAN, { type: 'discard', tile });
      setAdviceOpen(false);
      bump();
    }
  };

  const doTurnAction = (a: TurnAction) => {
    applyAction(g, HUMAN, a);
    setRiichiArmed(false);
    setAdviceOpen(false);
    bump();
  };
  const doReaction = (a: ReactionAction) => {
    applyAction(g, HUMAN, a);
    setAdviceOpen(false);
    bump();
  };

  // ---------------- 表示用の状態 ----------------
  const myCounts = toCounts(me.hand.concealed);
  const myShanten = shanten(myCounts, me.hand.melds.length);
  const waits = playerWaits(g, HUMAN);
  const furiten = waits.length > 0 && isFuriten(g, HUMAN);
  const doraTiles = currentDora(g.wall);
  const recommended = assistLevel === 1 && myTurn && !riichiArmed ? advice?.recommendedDiscard ?? null : null;

  const reviewItems = useMemo(() => {
    if (g.phase !== 'handEnd' && g.phase !== 'end') return [];
    return generateReview(g, HUMAN);
  }, [version]);

  return (
    <div className="game-screen">
      <div className="topbar">
        <span>
          {WIND_NAMES[g.roundWind]}
          {g.handNumber}局{g.honba > 0 ? ` ${g.honba}本場` : ''}
        </span>
        <span>供託 {g.riichiSticks}</span>
        <span className="assist-badge">
          Lv{assistLevel} {assistLevel === 1 ? 'フルガイド' : assistLevel === 2 ? '聞けば教える' : 'ノーヒント'}
        </span>
        <span className="spacer" />
        <button
          onClick={() => {
            props.onHelpUsed();
            setDexOpen(true);
          }}
        >
          役図鑑
        </button>
        {assistLevel === 2 && (myTurn || humanReacting) && (
          <button
            onClick={() => {
              props.onHelpUsed();
              setAdviceOpen(true);
            }}
          >
            どうすれば?
          </button>
        )}
        <button onClick={() => onExit(false, null)}>ホームへ</button>
      </div>

      <div className="table-area">
        <div className="seat-top">
          <Opponent g={g} seat={2} />
        </div>
        <div className="seat-left">
          <Opponent g={g} seat={3} />
        </div>
        <div className="seat-right">
          <Opponent g={g} seat={1} />
        </div>
        <div className="center-zone">
          <div className="center-info">
            <div className="round">
              {WIND_NAMES[g.roundWind]}
              {g.handNumber}局
            </div>
            <div className="dora-row">
              ドラ表示
              {g.wall.doraIndicators.map((tile, i) => (
                <TileView key={i} tile={tile} size="sm" />
              ))}
              <span style={{ marginLeft: 8 }}>残り {g.wall.live.length} 枚</span>
            </div>
            <div className="scores-mini">
              {g.players.map((p, i) => (
                <span key={i} className={i === HUMAN ? 'me' : ''}>
                  {WIND_NAMES[seatWind(g, i)]}
                  {NAMES[i]} {p.score}
                </span>
              ))}
            </div>
          </div>
          <div className="my-river-row">
            <River g={g} seat={HUMAN} />
          </div>
        </div>
      </div>

      {advice && (myTurn || humanReacting) && (
        <AdvicePanel
          title={humanReacting ? 'どうする?(鳴き・ロンの判断)' : 'どうすれば?'}
          items={advice.items}
          onRuleClick={(id) => setRuleId(id)}
        />
      )}
      {warnings.length > 0 && <WarnBanner items={warnings} onRuleClick={(id) => setRuleId(id)} />}
      {waitsPanel && (
        <AdvicePanel title="いまの待ち" items={[waitsPanel]} onRuleClick={(id) => setRuleId(id)} />
      )}

      <div className="my-zone">
        <div className="my-status">
          {assistLevel <= 2 && myShanten >= 0 && (
            <span className="shanten">
              {myShanten === 0 ? 'テンパイ!あと1枚であがり' : `テンパイまであと${myShanten}歩(${myShanten}シャンテン)`}
            </span>
          )}
          {assistLevel === 1 && waits.length > 0 && (
            <span className="waits">
              待ち:
              {waits.map((tile) => (
                <TileView key={tile} tile={tile} size="xs" />
              ))}
            </span>
          )}
          {furiten && assistLevel <= 2 && <span className="furiten">フリテン中(ロンできません)</span>}
          {me.riichi && <span className="furiten">リーチ中</span>}
        </div>

        <div className="my-hand">
          {me.hand.concealed.map((tile, i) => {
            const isDrawn = me.hand.drawn !== null && i === me.hand.concealed.length - 1 && myTurn;
            const clickable = myTurn && (riichiArmed ? riichiTiles.has(tile) : normalTiles.has(tile));
            const cls = [
              isDrawn ? 'just-drawn' : '',
              riichiArmed && riichiTiles.has(tile) ? 'riichi-target' : '',
              riichiArmed && !riichiTiles.has(tile) ? 'disabled' : '',
              recommended === tile ? 'recommended' : '',
            ]
              .filter(Boolean)
              .join(' ');
            return (
              <TileView
                key={`${tile}-${i}`}
                tile={tile}
                size="md"
                className={cls}
                isDora={doraTiles.includes(tile) && assistLevel === 1}
                onClick={clickable ? () => handleTileClick(tile) : undefined}
              />
            );
          })}
          {me.hand.melds.length > 0 && (
            <div className="my-melds">
              {me.hand.melds.map((m, i) => (
                <div className="meld" key={i}>
                  {m.tiles.map((tile, j) => (
                    <TileView key={j} tile={tile} size="sm" />
                  ))}
                </div>
              ))}
            </div>
          )}
        </div>

        <ActionBar
          g={g}
          legalTurn={legal.turn}
          legalReaction={legal.reaction}
          riichiArmed={riichiArmed}
          setRiichiArmed={setRiichiArmed}
          doTurnAction={doTurnAction}
          doReaction={doReaction}
        />
      </div>

      {(g.phase === 'handEnd' || g.phase === 'end') && showResult && (
        <ResultView
          g={g}
          onNext={() => {
            if (g.phase === 'end') {
              onExit(true, g);
              return;
            }
            startNextHand(g);
            setShowResult(false);
            if (props.tutorialActive) props.onTutorialDone();
            bump();
          }}
          onHide={() => setShowResult(false)}
          extra={
            <>
              {g.handResult?.type === 'win' && g.handResult.wins[0].result.yakumanCount === 0 && (
                <div style={{ marginTop: 8 }}>
                  <button
                    style={{ fontSize: 12, background: 'none', border: 'none', color: '#2b5fb3', textDecoration: 'underline', cursor: 'pointer', padding: 0 }}
                    onClick={() => setFuDetail((v) => !v)}
                  >
                    {fuDetail ? 'くわしい計算を隠す' : 'くわしい計算を見る'}
                  </button>
                  {fuDetail && <FuDetail g={g} />}
                </div>
              )}
              <h3>この局のふりかえり</h3>
              {reviewItems.map((item, i) => (
                <div className="review-point" key={i}>
                  <b>{item.proposal}</b> {item.reason}{' '}
                  <button className="rule-link" onClick={() => setRuleId(item.ruleId)}>
                    →くわしく
                  </button>
                </div>
              ))}
            </>
          }
        />
      )}

      {ruleId && <RuleModal ruleId={ruleId} onClose={() => setRuleId(null)} />}
      {dexOpen && (
        <YakuDex progress={props.progress} achievableIds={dexAchievable} onClose={() => setDexOpen(false)} />
      )}
      {props.tutorialActive && tutorialStep < TUTORIAL_STEPS.length && (
        <TutorialBox
          step={tutorialStep}
          g={g}
          onNext={() => setTutorialStep((s) => s + 1)}
          onClose={() => setTutorialStep(TUTORIAL_STEPS.length)}
        />
      )}
    </div>
  );
}

// ---------------------------------------------------------------- 部品

function FuDetail(props: { g: GameState }) {
  const res = props.g.handResult;
  if (!res || res.type !== 'win') return null;
  const w = res.wins[0];
  const { han, fu } = w.result;
  const base = Math.min(fu * Math.pow(2, 2 + han), 2000);
  return (
    <div style={{ fontSize: 12, color: '#555', background: '#f7f7f2', borderRadius: 8, padding: '8px 12px', marginTop: 6 }}>
      基本点 = 符 × 2<sup>(2+翻)</sup> = {fu} × 2<sup>{2 + han}</sup> ={' '}
      {fu * Math.pow(2, 2 + han) > 2000 ? `${fu * Math.pow(2, 2 + han)} → 2000(満貫止め)` : base}
      <br />
      子のロン = 基本点×4 / 親のロン = 基本点×6(100点単位に切り上げ)。
      ツモは子:基本点×1ずつ+親:×2(親のツモは全員×2)。
      <br />
      符は「あがりの形の細かい加点」です。初心者のうちは翻(役の数)を増やすことだけ考えれば大丈夫。
    </div>
  );
}

function Opponent(props: { g: GameState; seat: number }) {
  const { g, seat } = props;
  const p = g.players[seat];
  const active = g.phase === 'turn' && g.turn === seat;
  return (
    <div className="opponent">
      <div className={`info ${active ? 'active' : ''}`}>
        <span className="wind">{WIND_NAMES[seatWind(g, seat)]}</span>
        <span className="name">{NAMES[seat]}</span>
        <span>{p.score}</span>
        {p.riichi && <span className="riichi-flag">リーチ</span>}
      </div>
      <div className="hidden-hand">
        {Array.from({ length: p.hand.concealed.length }, (_, i) => (
          <TileBack key={i} size="xs" />
        ))}
      </div>
      {p.hand.melds.length > 0 && (
        <div className="melds">
          {p.hand.melds.map((m, i) => (
            <div className="meld" key={i}>
              {m.tiles.map((tile, j) => (
                <TileView key={j} tile={tile} size="xs" />
              ))}
            </div>
          ))}
        </div>
      )}
      <River g={g} seat={seat} />
    </div>
  );
}

function River(props: { g: GameState; seat: number }) {
  const { g, seat } = props;
  const p = g.players[seat];
  return (
    <div className="river">
      {p.discards.map((tile, i) => {
        const cls = [
          p.claimed.includes(i) ? 'claimed-away' : '',
          i === p.riichiIndex ? 'riichi-decl' : '',
        ]
          .filter(Boolean)
          .join(' ');
        return <TileView key={i} tile={tile} size="xs" className={cls} />;
      })}
    </div>
  );
}

function ActionBar(props: {
  g: GameState;
  legalTurn: TurnAction[];
  legalReaction: ReactionAction[];
  riichiArmed: boolean;
  setRiichiArmed: (b: boolean) => void;
  doTurnAction: (a: TurnAction) => void;
  doReaction: (a: ReactionAction) => void;
}) {
  const { g, legalTurn, legalReaction, riichiArmed, setRiichiArmed, doTurnAction, doReaction } = props;

  if (legalReaction.length > 0 && g.reaction) {
    const tile = g.reaction.tile;
    return (
      <div className="action-bar">
        <span className="hint">
          {NAMES[g.reaction.from]} が <b>{tileName(tile)}</b> を{g.reaction.chankan ? '加カンしました' : '捨てました'}
        </span>
        {legalReaction.map((a, i) => {
          if (a.type === 'ron')
            return (
              <button key={i} className="danger-btn" onClick={() => doReaction(a)}>
                ロン(あがる)
              </button>
            );
          if (a.type === 'pon')
            return (
              <button key={i} className="primary" onClick={() => doReaction(a)}>
                ポン
              </button>
            );
          if (a.type === 'minkan')
            return (
              <button key={i} className="primary" onClick={() => doReaction(a)}>
                カン
              </button>
            );
          if (a.type === 'chi')
            return (
              <button key={i} className="primary" onClick={() => doReaction(a)}>
                チー({[a.runStart, a.runStart + 1, a.runStart + 2].map(tileName).join(' ')})
              </button>
            );
          return (
            <button key={i} className="ghost" onClick={() => doReaction(a)}>
              スルー
            </button>
          );
        })}
      </div>
    );
  }

  const tsumo = legalTurn.find((a) => a.type === 'tsumo');
  const ankans = legalTurn.filter((a): a is TurnAction & { type: 'ankan' } => a.type === 'ankan');
  const kakans = legalTurn.filter((a): a is TurnAction & { type: 'kakan' } => a.type === 'kakan');
  const canRiichi = legalTurn.some((a) => a.type === 'discard' && a.riichi);

  return (
    <div className="action-bar">
      {tsumo && (
        <button className="danger-btn" onClick={() => doTurnAction(tsumo)}>
          ツモ(あがる)
        </button>
      )}
      {canRiichi && !riichiArmed && (
        <button className="primary" onClick={() => setRiichiArmed(true)}>
          リーチ
        </button>
      )}
      {riichiArmed && (
        <>
          <span className="hint">リーチ宣言: 赤枠の牌から捨てる牌を選んでください</span>
          <button className="ghost" onClick={() => setRiichiArmed(false)}>
            やめる
          </button>
        </>
      )}
      {ankans.map((a, i) => (
        <button key={`ak${i}`} onClick={() => doTurnAction(a)}>
          カン({tileName(a.tile)})
        </button>
      ))}
      {kakans.map((a, i) => (
        <button key={`kk${i}`} onClick={() => doTurnAction(a)}>
          加カン({tileName(a.tile)})
        </button>
      ))}
    </div>
  );
}
