import type { BranchSize } from '../core/branches';
import type { ParseResult } from '../core/types';
import type { StatsReport } from '../lib/use-stats';
import { StatsPanel } from './StatsPanel';
import { StatusBar } from './StatusBar';

interface DocumentSummaryProps {
  name: string;
  result: ParseResult;
  report: StatsReport | null;
  onRequestStats: () => void;
  onRevealBranch: (branch: BranchSize) => void;
}

export function DocumentSummary(props: DocumentSummaryProps) {
  const { name, result, report, onRequestStats, onRevealBranch } = props;

  return (
    <>
      <StatusBar
        name={name}
        result={result}
        stats={report?.stats ?? null}
        onRequestStats={onRequestStats}
      />
      {report !== null && <StatsPanel report={report} onReveal={onRevealBranch} />}
    </>
  );
}
