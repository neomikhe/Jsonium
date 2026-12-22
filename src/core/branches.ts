import { pathFrom } from './json-path';
import { countChildren, kindOf } from './json-value';
import type { JsonKind } from './types';
import { childFrames } from './walk';
import type { WalkFrame } from './walk';

const QUOTES_LENGTH = 2;

export interface BranchSize {
  path: string;
  kind: JsonKind;
  chars: number;
  share: number;
}

export interface BranchReport {
  branches: BranchSize[];
  hiddenCount: number;
}

interface MeasuredBranch {
  frame: WalkFrame;
  chars: number;
}

export function measureBranches(root: unknown, limit: number): BranchReport {
  const parent = firstFork({ value: root, link: null });
  const measured = childFrames(parent).map((frame) => ({ frame, chars: sizeOf(frame.value) }));
  const total = measured.reduce((sum, branch) => sum + branch.chars, 0);
  const largest = measured.sort((left, right) => right.chars - left.chars).slice(0, limit);
  return {
    branches: largest.map((branch) => describe(branch, total)),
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

function describe({ frame, chars }: MeasuredBranch, total: number): BranchSize {
  return {
    path: pathFrom(frame.link),
    kind: kindOf(frame.value),
    chars,
    share: total === 0 ? 0 : chars / total,
  };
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
    chars += key.length + QUOTES_LENGTH + 1;
    stack.push((value as Record<string, unknown>)[key]);
  }
  return chars;
}
