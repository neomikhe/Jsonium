import { VList } from 'virtua';
import type { DiffChange, DiffResult } from '../core/diff';
import { formatCount, formatDuration } from '../lib/format';
import { useMessages } from '../lib/i18n';
import { describeFailure } from '../lib/describe-failure';
import { DIFF_VIEWS } from '../lib/use-diff';
import type { DiffState, DiffView } from '../lib/use-diff';
import { DiffSideBySide } from './DiffSideBySide';
import { DropZone } from './DropZone';

interface DiffPanelProps {
  diff: DiffState;
  onReveal: (path: string) => void;
  onExport: (result: DiffResult) => void;
}

export function DiffPanel({ diff, onReveal, onExport }: DiffPanelProps) {
  const { compareName, arrayKey, view, result, error, isRunning } = diff;
  const messages = useMessages();

  if (compareName === null) {
    return <DropZone onFile={diff.loadCompare} label={messages.dropCompare} />;
  }

  return (
    <>
      <div className="diff__bar">
        <span className="diff__name" title={compareName}>
          {messages.versus(compareName)}
        </span>
        <label className="diff__key">
          {messages.matchArraysBy}
          <input
            type="text"
            value={arrayKey}
            placeholder={messages.byIndex}
            onChange={(event) => {
              diff.setArrayKey(event.target.value);
            }}
          />
        </label>
        <ViewSwitch current={view} onSelect={diff.setView} />
        {result !== null && result.changes.length > 0 && (
          <button
            type="button"
            className="diff__clear"
            onClick={() => {
              onExport(result);
            }}
          >
            {messages.exportDiff}
          </button>
        )}
        <button type="button" className="diff__clear" onClick={diff.clear}>
          {messages.remove}
        </button>
      </div>

      {error !== null && <p className="notice notice--error">{describeFailure(messages, error)}</p>}
      {isRunning && <p className="notice">{messages.comparing}</p>}
      {result !== null && !isRunning && (
        <DiffChanges result={result} view={view} onReveal={onReveal} />
      )}
    </>
  );
}

interface ViewSwitchProps {
  current: DiffView;
  onSelect: (view: DiffView) => void;
}

function ViewSwitch({ current, onSelect }: ViewSwitchProps) {
  const messages = useMessages();
  return (
    <div className="modes" role="group" aria-label={messages.diffLayout}>
      {DIFF_VIEWS.map((view) => (
        <button
          key={view}
          type="button"
          aria-pressed={view === current}
          className={view === current ? 'modes__button modes__button--active' : 'modes__button'}
          onClick={() => {
            onSelect(view);
          }}
        >
          {messages.diffView[view]}
        </button>
      ))}
    </div>
  );
}

interface DiffChangesProps {
  result: DiffResult;
  view: DiffView;
  onReveal: (path: string) => void;
}

function DiffChanges({ result, view, onReveal }: DiffChangesProps) {
  const messages = useMessages();
  if (result.changes.length === 0) {
    return <p className="notice">{messages.documentsEqual}</p>;
  }

  return (
    <>
      <p className="diff__summary">
        <span className="diff__stat diff__stat--added">+{formatCount(result.summary.added)}</span>
        <span className="diff__stat diff__stat--removed">
          -{formatCount(result.summary.removed)}
        </span>
        <span className="diff__stat diff__stat--changed">
          ~{formatCount(result.summary.changed)}
        </span>
        <span className="diff__time">
          {result.isTruncated ? `${messages.limitReached} · ` : ''}
          {formatDuration(result.scanMs)}
        </span>
      </p>
      {view === 'split' ? (
        <DiffSideBySide changes={result.changes} onReveal={onReveal} />
      ) : (
        <DiffList changes={result.changes} onReveal={onReveal} />
      )}
    </>
  );
}

interface DiffListProps {
  changes: readonly DiffChange[];
  onReveal: (path: string) => void;
}

function DiffList({ changes, onReveal }: DiffListProps) {
  const messages = useMessages();
  return (
    <VList className="tree" role="list" aria-label={messages.changesLabel}>
      {changes.map((change) => (
        <button
          key={`${change.kind}:${change.path}`}
          type="button"
          className="hit"
          title={messages.showInEditor}
          onClick={() => {
            onReveal(change.path);
          }}
        >
          <span className={`hit__where hit__where--${change.kind}`}>
            {messages.changeKind[change.kind]}
          </span>
          <span className="hit__path">{change.path}</span>
          <span className="hit__preview">{describe(change)}</span>
        </button>
      ))}
    </VList>
  );
}

function describe(change: DiffChange): string {
  if (change.before === null) return change.after ?? '';
  if (change.after === null) return change.before;
  return `${change.before} → ${change.after}`;
}
