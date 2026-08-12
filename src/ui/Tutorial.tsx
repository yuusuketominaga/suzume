/**
 * ui/Tutorial.tsx — 初回チュートリアル(最初の1局の強制ガイド)
 * 各ステップで「なぜそうするのか」を説明してから操作させる(企画書 §4.2-7)。
 */
import type { GameState } from '../engine/game';
import { Term } from './Tooltip';

export interface TutorialStepDef {
  title: string;
  body: React.ReactNode;
  /** true なら「次へ」ボタンで進む。false ならプレイヤーの操作待ち */
  manualNext: boolean;
  /** 操作待ちの場合、進んでよいか判定 */
  isDone?: (g: GameState) => boolean;
}

export const TUTORIAL_STEPS: TutorialStepDef[] = [
  {
    title: 'ようこそ!まずはゴールから',
    body: (
      <>
        麻雀のあがりは「<b>3枚1組を4つ+同じ牌のペア1つ</b>」の合計14枚を作ることです。
        組は<Term id="shuntsu">順子</Term>(続き数字3枚)か<Term id="kootsu">刻子</Term>(同じ牌3枚)。
        これだけ覚えれば始められます。
      </>
    ),
    manualNext: true,
  },
  {
    title: '牌の種類',
    body: (
      <>
        画面下があなたの手牌です。数字の牌は3種類 —
        <b> 萬子(マンズ)・筒子(ピンズ)・索子(ソーズ)</b>。それぞれ1〜9があります。
        漢字だけの牌は<Term id="jihai">字牌</Term>(東南西北白發中)。字牌は続き数字が作れない特別な牌です。
      </>
    ),
    manualNext: true,
  },
  {
    title: 'ツモって、1枚捨てる',
    body: (
      <>
        自分の番には山から1枚<Term id="tsumo-term">ツモ</Term>って14枚になります。
        14枚のままでは次に進めないので、<b>いらない牌を1枚捨てます</b>。
        「4組+ペア」に入りそうにない牌 — 仲間のいない字牌や、離れた数字 — から捨てるのが基本です。
        オレンジ枠でおすすめの牌を示しています。<b>牌をクリックして捨ててみましょう。</b>
      </>
    ),
    manualNext: false,
    isDone: (g) => g.players[0].discards.length >= 1,
  },
  {
    title: 'これを繰り返すだけ',
    body: (
      <>
        あとは全員が順番にツモ→捨てるを繰り返します。捨てた牌は<Term id="kawa">河</Term>に並び、全員から見えます。
        いい牌を引いたら手の中の似た牌とまとめて、組を少しずつ完成させていきましょう。
      </>
    ),
    manualNext: true,
  },
  {
    title: '役がないとあがれない',
    body: (
      <>
        大事なルール: 形が完成しても、<b>「役」がひとつもないとあがれません</b>。
        最初は3つだけ覚えれば十分です —
        ①<b>リーチ</b>(鳴かずにテンパイしたら宣言するだけ)、
        ②<b>タンヤオ</b>(2〜8の牌だけで作る)、
        ③<b>役牌</b>(白・發・中などを3枚集める)。
        画面上のアドバイスが「いま狙える役」を教えてくれます。
      </>
    ),
    manualNext: true,
  },
  {
    title: 'ポン・チー(鳴き)',
    body: (
      <>
        他の人の捨て牌をもらって組を作ることもできます(<Term id="pon">ポン</Term>・<Term id="chi">チー</Term>)。
        手は早く進みますが、リーチなどの役が消えるという欠点もあります。
        ボタンが出ても、迷ったら「スルー」で大丈夫です。
      </>
    ),
    manualNext: true,
  },
  {
    title: 'テンパイしたらリーチ',
    body: (
      <>
        あと1枚であがりの状態が<Term id="tenpai">テンパイ</Term>です。
        鳴いていなければ「リーチ」ボタンが光ります。<b>リーチと宣言すればそれだけで役が付く</b>ので、
        テンパイしたら基本はリーチ。あとはあがり牌を待つだけです。
      </>
    ),
    manualNext: true,
  },
  {
    title: 'ここからは実戦!',
    body: (
      <>
        説明はここまで。この局を最後まで打ってみましょう。
        困ったら画面上部の「役図鑑」やアドバイスを頼ってください。
        まずは<b>1回あがる</b>ことが目標です。応援しています!
      </>
    ),
    manualNext: true,
  },
];

export function TutorialBox(props: {
  step: number;
  g: GameState;
  onNext: () => void;
  onClose: () => void;
}) {
  const def = TUTORIAL_STEPS[props.step];
  if (!def) return null;
  const last = props.step === TUTORIAL_STEPS.length - 1;
  return (
    <div className="tutorial-box">
      <div className="t-title">
        チュートリアル {props.step + 1}/{TUTORIAL_STEPS.length} — {def.title}
      </div>
      <div>{def.body}</div>
      {def.manualNext ? (
        <button className="t-next" onClick={last ? props.onClose : props.onNext}>
          {last ? 'はじめる' : '次へ'}
        </button>
      ) : (
        <div style={{ marginTop: 8, fontSize: 12, color: '#9a6b00' }}>↓ 実際に操作してみましょう</div>
      )}
    </div>
  );
}
