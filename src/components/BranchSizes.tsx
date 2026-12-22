import type { BranchReport, BranchSize } from '../core/branches';
import { formatBytes, formatCount, formatPercent } from '../lib/format';
import { useMessages } from '../lib/i18n';

const FULL_PERCENT = 100;

interface BranchSizesProps {
  sizes: BranchReport;
  onReveal: (path: string) => void;
}

export function BranchSizes({ sizes, onReveal }: BranchSizesProps) {
  const messages = useMessages();
  if (sizes.branches.length === 0) return null;

  return (
    <section className="stats__section">
      <h2 className="stats__title">{messages.branchSizes}</h2>
      <ul className="stats__list stats__list--branches">
        {sizes.branches.map((branch) => (
          <BranchRow key={branch.path} branch={branch} onReveal={onReveal} />
        ))}
      </ul>
      {sizes.hiddenCount > 0 && (
        <span className="stats__more">
          {messages.hiddenSiblings(formatCount(sizes.hiddenCount))}
        </span>
      )}
    </section>
  );
}

interface BranchRowProps {
  branch: BranchSize;
  onReveal: (path: string) => void;
}

function BranchRow({ branch, onReveal }: BranchRowProps) {
  const messages = useMessages();
  return (
    <li className="stats__row stats__row--branch">
      <button
        type="button"
        className="stats__path"
        title={`${messages.showInTree}: ${branch.path}`}
        onClick={() => {
          onReveal(branch.path);
        }}
      >
        {branch.path}
      </button>
      <span className="stats__track">
        <span
          className={`stats__fill stats__fill--${branch.kind}`}
          style={{ width: `${(branch.share * FULL_PERCENT).toString()}%` }}
        />
      </span>
      <span className="stats__count">
        {formatBytes(branch.chars)} · {formatPercent(branch.share)}
      </span>
    </li>
  );
}
