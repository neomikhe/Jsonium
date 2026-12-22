import { pathFrom, segmentOf } from './json-path';
import { countChildren, isArrayValue, isPlainRecord, kindOf } from './json-value';
import type { JsonKind } from './types';
import { childFrames } from './walk';
import type { WalkFrame } from './walk';

const QUOTES_LENGTH = 2;

export interface BranchSize {
  path: string;
  kind: JsonKind;
  chars: number;
  share: number;
  isGroup: boolean;
}

export interface BranchReport {
  branches: BranchSize[];
  hiddenCount: number;
}

type MeasuredBranch = Omit<BranchSize, 'share'>;

export function measureBranches(root: unknown, limit: number): BranchReport {
  const parent = firstFork({ value: root, link: null });
  const isRepetitive = isArrayValue(parent.value) && parent.value.length > limit;
  const measured = isRepetitive ? measureFields(parent) : measureChildren(parent);
  const total = measured.reduce((sum, branch) => sum + branch.chars, 0);
  const largest = measured.sort((left, right) => right.chars - left.chars).slice(0, limit);
  return {
    branches: largest.map((branch) => ({ ...branch, share: shareOf(branch.chars, total) })),
    hiddenCount: measured.length - largest.length,
  };
}

function firstFork(start: WalkFrame): WalkFrame {
  let frame = start;
  while (countChildren(frame.value) === 1) {
    const only = childFrames(frame)[0];
    if (only === undefined || countChildren(only.value) === 0) break;
    frame = only;
  }
  return frame;
}

function measureChildren(parent: WalkFrame): MeasuredBranch[] {
  return childFrames(parent).map(({ value, link }) => ({
    path: pathFrom(link),
    kind: kindOf(value),
    chars: sizeOf(value),
    isGroup: false,
  }));
}

function measureFields(parent: WalkFrame): MeasuredBranch[] {
  const groups = new Map<string | null, MeasuredBranch>();
  const prefix = `${pathFrom(parent.link)}[*]`;
  for (const item of parent.value as readonly unknown[]) {
    const fields = isPlainRecord(item) ? Object.entries(item) : [[null, item] as const];
    for (const [key, value] of fields) {
      const group = groups.get(key) ?? {
        path: `${prefix}${segmentOf(key, null)}`,
        kind: kindOf(value),
        chars: 0,
        isGroup: true,
      };
      group.chars += sizeOf(value) + (key === null ? 0 : keyLength(key));
      groups.set(key, group);
    }
  }
  return [...groups.values()];
}

function shareOf(chars: number, total: number): number {
  return total === 0 ? 0 : chars / total;
}

function keyLength(key: string): number {
  return key.length + QUOTES_LENGTH + 1;
}

function sizeOf(root: unknown): number {
  const stack: unknown[] = [root];
  let chars = 0;
  while (stack.length > 0) chars += ownLength(stack.pop(), stack);
  return chars;
}

function ownLength(value: unknown, stack: unknown[]): number {
  if (typeof value === 'string') return value.length + QUOTES_LENGTH;
  if (typeof value !== 'object' || value === null) return String(value).length;
  if (Array.isArray(value)) {
    for (const item of value) stack.push(item);
    return value.length + 1;
  }
  const keys = Object.keys(value);
  let chars = keys.length + 1;
  for (const key of keys) {
    chars += keyLength(key);
    stack.push((value as Record<string, unknown>)[key]);
  }
  return chars;
}
