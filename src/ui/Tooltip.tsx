/**
 * ui/Tooltip.tsx — 用語ツールチップ
 * <Term id="pon">ポン</Term> のように使う。id は glossary.ts の id。
 */
import type { ReactNode } from 'react';
import { glossaryEntry } from '../data/glossary';

export function Term(props: { id: string; children?: ReactNode }) {
  const entry = glossaryEntry(props.id);
  if (!entry) return <span>{props.children}</span>;
  return (
    <span className="term">
      {props.children ?? entry.term}
      <span className="tip">
        <b>
          {entry.term}
          {entry.reading ? `(${entry.reading})` : ''}
        </b>
        <br />
        {entry.text}
      </span>
    </span>
  );
}
