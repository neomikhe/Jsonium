import { useMemo } from 'react';
import { VList } from 'virtua';
import type { DiffChange } from '../core/diff';
import { buildDiffRows } from '../core/diff-rows';
import type { DiffRow } from '../core/diff-rows';
import { useMessages } from '../lib/i18n';

const INDENT_PX = 14;

interface DiffSideBySideProps {
  changes: readonly DiffChange[];
  onReveal: (path: string) => void;
}

export function DiffSideBySide({ changes, onReveal }: DiffSideBySideProps) {
  const messages = useMessages();
  const rows = useMemo(() => buildDiffRows(changes), [changes]);

  return (
    <VList className="tree" role="list" aria-label={messages.changesLabel}>
      {rows.map((row) => (
        <button
          key={`${row.kind}:${row.path}`}
          type="button"
          className={`split split--${row.kind}`}
          title={`${messages.showInEditor}: ${row.path}`}
          onClick={() => {
            onReveal(row.path);
          }}
        >
          <SplitSide row={row} value={row.before} isBlank={row.kind === 'added'} />
          <SplitSide row={row} value={row.after} isBlank={row.kind === 'removed'} />
        </button>
      ))}
    </VList>
  );
}

interface SplitSideProps {
  row: DiffRow;
  value: string | null;
  isBlank: boolean;
}

function SplitSide({ row, value, isBlank }: SplitSideProps) {
  if (isBlank) return <span className="split__side split__side--blank" />;
  return (
    <span
      className="split__side"
      style={{ paddingLeft: `${(row.depth * INDENT_PX).toString()}px` }}
    >
      <span className="split__label">{row.label}</span>
      {value !== null && <span className="split__value">{value}</span>}
    </span>
  );
}
