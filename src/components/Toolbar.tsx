import { useMessages } from '../lib/i18n';

interface ToolbarProps {
  isDisabled: boolean;
  canUnescape: boolean;
  onFormat: () => void;
  onMinify: () => void;
  onSortKeys: () => void;
  onEscape: () => void;
  onUnescape: () => void;
  onShare: () => void;
}

export function Toolbar(props: ToolbarProps) {
  const { isDisabled, canUnescape } = props;
  const messages = useMessages();
  const actions = [
    { label: messages.format, hint: messages.shortcut('F'), run: props.onFormat },
    { label: messages.minify, hint: messages.shortcut('M'), run: props.onMinify },
    { label: messages.sortKeys, hint: messages.shortcut('O'), run: props.onSortKeys },
    { label: messages.escape, hint: messages.escapeHint, run: props.onEscape },
    {
      label: messages.unescape,
      hint: messages.unescapeHint,
      run: props.onUnescape,
      isBlocked: !canUnescape,
    },
    { label: messages.shareLink, hint: messages.shareLinkHint, run: props.onShare },
  ];

  return (
    <div className="toolbar" role="toolbar" aria-label={messages.documentActions}>
      {actions.map(({ label, hint, run, isBlocked }) => (
        <button
          key={label}
          type="button"
          onClick={run}
          disabled={isBlocked ?? isDisabled}
          title={hint}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
