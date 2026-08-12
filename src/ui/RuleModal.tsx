/**
 * ui/RuleModal.tsx — 「→くわしく」で開くルール・役の解説モーダル
 */
import { glossaryEntry } from '../data/glossary';
import { yakuInfo } from '../data/yakuList';

export function RuleModal(props: { ruleId: string; onClose: () => void }) {
  const { ruleId, onClose } = props;
  const yaku = yakuInfo(ruleId);
  const entry = glossaryEntry(ruleId);

  return (
    <div className="overlay" onClick={onClose}>
      <div className="modal" style={{ maxWidth: 480 }} onClick={(e) => e.stopPropagation()}>
        {yaku ? (
          <>
            <h2>
              {yaku.name}
              <span style={{ fontSize: 13, color: '#999', marginLeft: 10 }}>{yaku.reading}</span>
            </h2>
            <p style={{ fontSize: 14 }}>
              <b>{yaku.hanText}</b>
            </p>
            <h3>形</h3>
            <p style={{ fontSize: 14 }}>{yaku.shape}</p>
            <h3>コツ</h3>
            <p style={{ fontSize: 14 }}>{yaku.tips}</p>
            <p style={{ fontSize: 12, color: '#999' }}>出やすさ: {'★'.repeat(yaku.rarity)}{'☆'.repeat(5 - yaku.rarity)}</p>
          </>
        ) : entry ? (
          <>
            <h2>
              {entry.term}
              {entry.reading && <span style={{ fontSize: 13, color: '#999', marginLeft: 10 }}>{entry.reading}</span>}
            </h2>
            <p style={{ fontSize: 14, lineHeight: 1.8 }}>{entry.text}</p>
          </>
        ) : (
          <p>解説が見つかりません。</p>
        )}
        <div className="close-row">
          <button className="primary" onClick={onClose}>
            閉じる
          </button>
        </div>
      </div>
    </div>
  );
}
