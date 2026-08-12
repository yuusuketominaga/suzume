/**
 * ui/YakuDex.tsx — 役図鑑モーダル
 * 今の手牌で狙える役をハイライトし、自力和了済みの役にチェックを付ける。
 */
import { useState } from 'react';
import { YAKU_LIST } from '../data/yakuList';
import type { Progress } from '../data/progress';

const GROUP_NAMES: Record<number, string> = {
  1: '第1群: まずこれだけ',
  2: '第2群: 自然に増える',
  3: '第3群: 出会ったら覚える',
  4: '第4群: 図鑑で見るだけ(レア役)',
};

export function YakuDex(props: {
  progress: Progress;
  achievableIds: string[];
  onClose: () => void;
}) {
  const [query, setQuery] = useState('');
  const q = query.trim();
  const list = YAKU_LIST.filter(
    (y) => !q || y.name.includes(q) || y.reading.includes(q) || y.id.includes(q)
  );

  return (
    <div className="overlay" onClick={props.onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h2>役図鑑</h2>
        <input
          type="text"
          placeholder="役の名前で検索"
          value={query}
          onInput={(e) => setQuery((e.target as HTMLInputElement).value)}
          style={{
            width: '100%', padding: '8px 12px', fontSize: 14,
            border: '1px solid #ddd', borderRadius: 8, marginBottom: 10,
          }}
        />
        {[1, 2, 3, 4].map((group) => {
          const entries = list.filter((y) => y.group === group);
          if (entries.length === 0) return null;
          return (
            <div className="yakudex-group" key={group}>
              <h3>{GROUP_NAMES[group]}</h3>
              {entries.map((y) => {
                const learned = (props.progress.learnedYaku[y.id] ?? 0) > 0;
                const achievable = props.achievableIds.includes(y.id);
                return (
                  <div
                    key={y.id}
                    className={`yakudex-entry ${achievable ? 'achievable' : ''} ${learned ? 'learned' : ''}`}
                  >
                    <div className="head">
                      {learned && <span className="learned-mark">✔</span>}
                      <span className="yname">{y.name}</span>
                      <span className="yread">{y.reading}</span>
                      {achievable && <span className="achievable-mark">★今の手で狙えます</span>}
                      <span className="yhan">{y.hanText}</span>
                    </div>
                    <div className="body">{y.shape}</div>
                    <div className="tips">💡 {y.tips}</div>
                  </div>
                );
              })}
            </div>
          );
        })}
        <div className="close-row">
          <button className="primary" onClick={props.onClose}>
            閉じる
          </button>
        </div>
      </div>
    </div>
  );
}
