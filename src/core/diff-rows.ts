import type { DiffChange, DiffKind } from './diff';
import { ROOT_PATH, segmentOf, segmentsOf } from './json-path';
import type { PathSegment } from './json-path';

export interface DiffRow {
  kind: DiffKind | 'context';
  path: string;
  label: string;
  depth: number;
  before: string | null;
  after: string | null;
}

interface PathStep {
  path: string;
  label: string;
}

export function buildDiffRows(changes: readonly DiffChange[]): DiffRow[] {
  const rows: DiffRow[] = [];
  let open: readonly PathStep[] = [];
  for (const change of changes) {
    const steps = stepsOf(change.path);
    const parents = steps.slice(0, -1);
    const shared = countShared(open, parents);
    parents.slice(shared).forEach((step, offset) => {
      rows.push(contextRow(step, shared + offset));
    });
    rows.push(changeRow(change, steps));
    open = parents;
  }
  return rows;
}

function stepsOf(path: string): PathStep[] {
  const root = { path: ROOT_PATH, label: ROOT_PATH };
  if (path === ROOT_PATH) return [root];
  const segments = segmentsOf(path);
  if (segments === null) return [root, { path, label: path.slice(ROOT_PATH.length) }];

  const steps: PathStep[] = [root];
  let current = ROOT_PATH;
  for (const segment of segments) {
    current += notationOf(segment);
    steps.push({ path: current, label: labelOf(segment) });
  }
  return steps;
}

function countShared(open: readonly PathStep[], parents: readonly PathStep[]): number {
  let shared = 0;
  while (shared < parents.length && open[shared]?.path === parents[shared]?.path) shared += 1;
  return shared;
}

function contextRow(step: PathStep, depth: number): DiffRow {
  return { ...step, kind: 'context', depth, before: null, after: null };
}

function changeRow(change: DiffChange, steps: readonly PathStep[]): DiffRow {
  const depth = steps.length - 1;
  return { ...change, label: steps[depth]?.label ?? change.path, depth };
}

function notationOf({ key, index, match }: PathSegment): string {
  return match === null ? segmentOf(key, index) : `[${match.key}=${match.identity}]`;
}

function labelOf(segment: PathSegment): string {
  return segment.key ?? notationOf(segment);
}
