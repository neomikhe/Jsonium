import type { JqOutput } from '../core/jq-engine';
import { CONVERT_PREVIEW_CHARS } from '../core/limits';
import { formatCount, formatDuration } from '../lib/format';
import { useMessages } from '../lib/i18n';

interface JqResultProps {
  output: JqOutput;
  onCopy: (text: string) => void;
  onDownload: (text: string) => void;
}

export function JqResult({ output, onCopy, onDownload }: JqResultProps) {
  const messages = useMessages();
  const { text, error, isTruncated, runMs } = output;
  const isPreviewCut = text.length > CONVERT_PREVIEW_CHARS;

  return (
    <>
      {error !== null && <pre className="notice notice--error jq__error">{error}</pre>}
      {isTruncated && <p className="notice">{messages.outputTruncated}</p>}
      {isPreviewCut && (
        <p className="notice">{messages.truncatedPreview(formatCount(CONVERT_PREVIEW_CHARS))}</p>
      )}
      {text === '' && error === null && <p className="notice">{messages.noOutput}</p>}
      {text !== '' && (
        <>
          <div className="diff__summary">
            <span className="diff__time">{formatDuration(runMs)}</span>
            <button
              type="button"
              className="convert__copy"
              onClick={() => {
                onCopy(text);
              }}
            >
              {messages.copy}
            </button>
            <button
              type="button"
              className="convert__copy"
              onClick={() => {
                onDownload(text);
              }}
            >
              {messages.download}
            </button>
          </div>
          <pre className="convert__output">
            {isPreviewCut ? text.slice(0, CONVERT_PREVIEW_CHARS) : text}
          </pre>
        </>
      )}
    </>
  );
}
