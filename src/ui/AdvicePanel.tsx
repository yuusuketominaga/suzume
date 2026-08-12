/**
 * ui/AdvicePanel.tsx — アドバイス表示
 * すべての項目は「提案+理由+→くわしく(根拠ルール)」の3点セット。
 */
import type { AdviceItem } from '../advisor/templates';

export function AdvicePanel(props: {
  title: string;
  items: AdviceItem[];
  onRuleClick: (ruleId: string) => void;
}) {
  if (props.items.length === 0) return null;
  return (
    <div className="advice-panel">
      <h4>{props.title}</h4>
      {props.items.map((item, i) => (
        <div className="advice-item" key={i}>
          <span className="proposal">{item.proposal}</span>{' '}
          <span className="reason">{item.reason}</span>{' '}
          <button className="rule-link" onClick={() => props.onRuleClick(item.ruleId)}>
            →くわしく
          </button>
        </div>
      ))}
    </div>
  );
}

export function WarnBanner(props: { items: AdviceItem[]; onRuleClick: (ruleId: string) => void }) {
  if (props.items.length === 0) return null;
  return (
    <div className="warn-banner">
      {props.items.map((item, i) => (
        <div key={i}>
          ⚠ <b>{item.proposal}</b> {item.reason}{' '}
          <button className="rule-link" onClick={() => props.onRuleClick(item.ruleId)}>
            →くわしく
          </button>
        </div>
      ))}
    </div>
  );
}
