/**
 * data/glossary.ts — 用語集(ツールチップ・アドバイスの根拠ルール)
 * advisor の根拠ルールID はここか役図鑑の id を指す。
 */

export interface GlossaryEntry {
  id: string;
  term: string;
  reading?: string;
  /** 1〜2行の説明 */
  text: string;
}

export const GLOSSARY: GlossaryEntry[] = [
  // ---- 基本ルール(アドバイスの根拠によく使う) ----
  {
    id: 'rule-4sets1pair',
    term: 'あがりの形',
    text: 'あがるには「3枚1組を4つ+同じ牌のペア1つ」(合計14枚)が必要。組は順子(続き数字3枚)か刻子(同じ牌3枚)。例外は七対子と国士無双だけ。',
  },
  {
    id: 'rule-yaku-needed',
    term: '役がないとあがれない',
    text: 'あがるには形が完成しているだけでなく、最低1つ「役」が必要。リーチ・タンヤオ・役牌あたりが作りやすい。ドラは役ではないので、ドラだけではあがれない。',
  },
  {
    id: 'rule-furiten',
    term: 'フリテン',
    text: '自分の待ち牌を自分で捨てたことがあると、他の人からはロンできない(ツモならOK)。リーチ後に見逃してもフリテンになる。',
  },
  {
    id: 'rule-riichi-cond',
    term: 'リーチの条件',
    text: '鳴いていない(門前)+テンパイ+持ち点1000点以上で宣言できる。宣言後は手を変えられず、ツモ切りだけになる。',
  },
  {
    id: 'rule-menzen',
    term: '門前(メンゼン)',
    reading: 'めんぜん',
    text: 'ポン・チー・明カンをしていない状態。リーチ・ピンフ・ツモなど門前でしか付かない役が多い。',
  },
  {
    id: 'rule-naki-tradeoff',
    term: '鳴きの損得',
    text: '鳴く(ポン・チー)と手が早く進むが、リーチやツモの役を失い、役がないとあがれなくなることも。役牌やタンヤオが確定しているときに鳴くのが安全。',
  },
  {
    id: 'rule-shanten',
    term: 'シャンテン数',
    text: 'テンパイまであと何枚有効牌を引けばよいかの目安。0シャンテン=テンパイ。数字が小さいほどあがりに近い。',
  },
  {
    id: 'rule-ukeire',
    term: '受け入れ',
    text: 'シャンテン数を進めてくれる牌の種類と枚数。受け入れが広い切り方ほど手が早く進みやすい。',
  },
  {
    id: 'rule-isolated',
    term: '孤立牌',
    text: '前後2つ以内に仲間がいない1枚だけの牌。組になりにくいので、迷ったら孤立した字牌・端の牌から捨てるのが基本。',
  },
  {
    id: 'rule-safety',
    term: 'リーチへの対応',
    text: '誰かがリーチしたら、その人の捨て牌と同じ牌は安全(フリテンでロンされない)。無理にあがりに向かわず安全な牌を選ぶのも大事。',
  },
  {
    id: 'rule-dora',
    term: 'ドラ',
    text: '卓中央の表示牌の「次」の牌がドラ(9の次は1、東→南→西→北、白→發→中)。1枚持ってあがると+1翻。ただしドラは役ではない。',
  },
  // ---- 用語 ----
  { id: 'pon', term: 'ポン', text: '同じ牌2枚を持っているとき、他の人の捨て牌をもらって刻子(3枚組)にすること。誰からでもできる。' },
  { id: 'chi', term: 'チー', text: '続き数字の2枚を持っているとき、左隣の人の捨て牌をもらって順子にすること。左隣からしかできない。' },
  { id: 'kan', term: 'カン', text: '同じ牌4枚を組にすること。新しいドラがめくれ、山から1枚引き直す。' },
  { id: 'riichi-term', term: 'リーチ', text: '門前テンパイで宣言する基本の役。1000点を場に出し、以降は手を変えられない。' },
  { id: 'tsumo-term', term: 'ツモ', text: '山から1枚引くこと。また、引いた牌であがること(ツモあがり)。' },
  { id: 'ron-term', term: 'ロン', text: '他の人が捨てた牌であがること。捨てた人が点数を全額支払う。' },
  { id: 'tenpai', term: 'テンパイ', text: 'あと1枚であがれる状態。流局時にテンパイしていると罰符をもらえる。' },
  { id: 'noten', term: 'ノーテン', text: 'テンパイしていない状態。流局時に罰符を支払う。' },
  { id: 'shuntsu', term: '順子', reading: 'シュンツ', text: '同じ種類の続き数字3枚の組(例: 4萬5萬6萬)。字牌では作れない。' },
  { id: 'kootsu', term: '刻子', reading: 'コーツ', text: 'まったく同じ牌3枚の組。' },
  { id: 'toitsu', term: '対子', reading: 'トイツ', text: 'まったく同じ牌2枚のペア。あがりには必ず1組必要(雀頭)。' },
  { id: 'jantou', term: '雀頭', reading: 'ジャントウ', text: 'あがりの形に1つだけ必要な同じ牌のペアのこと。' },
  { id: 'mentsu', term: '面子', reading: 'メンツ', text: '順子または刻子のこと。あがりには4組必要。' },
  { id: 'kawa', term: '河', reading: 'かわ', text: '捨てた牌を並べる場所。誰が何を捨てたかは全員に見える大事な情報。' },
  { id: 'yama', term: '山', reading: 'やま', text: 'ツモってくる牌の山。なくなると流局。' },
  { id: 'wanpai', term: '王牌', reading: 'ワンパイ', text: '山の端の14枚。ここからはツモらず、ドラ表示牌や嶺上牌に使う。' },
  { id: 'han', term: '翻', reading: 'ハン', text: '役の点数の単位。翻が多いほど高得点。満貫(4〜5翻)以上はまとめて計算される。' },
  { id: 'fu', term: '符', reading: 'フ', text: '手の形の細かい点数。初心者のうちは「翻が大事、符はおまけ」でOK。' },
  { id: 'honba', term: '本場', reading: 'ほんば', text: '親が連荘したり流局したりすると1本場ずつ増え、あがり点に1本場300点が足される。' },
  { id: 'kyoutaku', term: '供託', reading: 'きょうたく', text: 'リーチの1000点棒が置かれる場所。次にあがった人が総取りする。' },
  { id: 'oya', term: '親', reading: 'おや', text: 'その局の主役(東家)。あがると1.5倍の点数だが、他の人のツモでは多く支払う。あがれば連荘。' },
  { id: 'ko', term: '子', reading: 'こ', text: '親以外の3人。' },
  { id: 'bakaze', term: '場風', reading: 'ばかぜ', text: '東場なら東。場風の字牌を3枚集めると役牌(1翻)。' },
  { id: 'jikaze', term: '自風', reading: 'じかぜ', text: '自分の席の風。東家=東、南家=南、西家=西、北家=北。3枚集めると役牌(1翻)。' },
  { id: 'ryuukyoku', term: '流局', reading: 'りゅうきょく', text: '誰もあがらないまま山が尽きること。テンパイ者はノーテン者から罰符をもらう。' },
  { id: 'furiten-term', term: 'フリテン', text: '自分の待ち牌を自分で捨てた状態。ロンできなくなる(ツモは可)。' },
  { id: 'machi', term: '待ち', reading: 'まち', text: 'テンパイのとき、あがりになる牌のこと。両面(2種)や単騎(1種)など形がある。' },
  { id: 'ryanmen', term: '両面待ち', reading: 'リャンメン', text: '45と持って3か6を待つような、2種類を待てる形。いちばん有利でピンフの条件。' },
  { id: 'tanki', term: '単騎待ち', reading: 'タンキ', text: '雀頭の相方1枚を待つ形。' },
  { id: 'kanchan', term: '嵌張待ち', reading: 'カンチャン', text: '46と持って間の5を待つ形。' },
  { id: 'penchan', term: '辺張待ち', reading: 'ペンチャン', text: '12と持って3だけを待つ(89と持って7だけを待つ)形。' },
  { id: 'shanpon', term: 'シャンポン待ち', text: '対子2組でどちらかの3枚目を待つ形。' },
  { id: 'yaochuu', term: '么九牌', reading: 'ヤオチューはい', text: '1・9・字牌のまとめた呼び方。タンヤオはこれを使わない役。' },
  { id: 'jihai', term: '字牌', reading: 'じはい', text: '東南西北白發中の7種。順子を作れないので、役にならないものは早めに捨てるのが基本。' },
  { id: 'haipai', term: '配牌', reading: 'ハイパイ', text: '局の最初に配られる13枚。' },
  { id: 'tsumogiri', term: 'ツモ切り', text: 'ツモった牌をそのまま捨てること。' },
];

export function glossaryEntry(id: string): GlossaryEntry | undefined {
  return GLOSSARY.find((e) => e.id === id);
}

/** 用語名から引く(ツールチップ用) */
export function glossaryByTerm(term: string): GlossaryEntry | undefined {
  return GLOSSARY.find((e) => e.term === term);
}
