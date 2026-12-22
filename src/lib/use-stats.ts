import { useCallback, useEffect, useState } from 'react';
import type { BranchReport } from '../core/branches';
import { BRANCHES_MAX } from '../core/limits';
import type { DocumentStats, NodeSummary } from '../core/types';
import type { DocumentClient } from './document-client';

export interface StatsReport {
  stats: DocumentStats;
  sizes: BranchReport;
}

interface StatsState {
  report: StatsReport | null;
  request: () => void;
}

export function useStats(client: DocumentClient, root: NodeSummary | null): StatsState {
  const [report, setReport] = useState<StatsReport | null>(null);

  useEffect(() => {
    setReport(null);
  }, [root]);

  const request = useCallback(() => {
    void Promise.all([client.stats(), client.branches(BRANCHES_MAX)])
      .then(([stats, sizes]) => {
        setReport({ stats, sizes });
      })
      .catch(() => {
        setReport(null);
      });
  }, [client]);

  return { report, request };
}
