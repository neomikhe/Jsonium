import { VList } from 'virtua';
import type { QueryResult } from '../core/jsonpath';
import { describeFailure } from '../lib/describe-failure';
import { formatCount, formatDuration } from '../lib/format';
import { useMessages } from '../lib/i18n';
import { QUERY_LANGUAGES } from '../lib/use-query';
import type { QueryLanguage, QueryState } from '../lib/use-query';
import { JqResult } from './JqResult';

const LANGUAGE_LABELS: Record<QueryLanguage, string> = { jsonpath: 'JSONPath', jq: 'jq' };

const EXAMPLES: Record<QueryLanguage, readonly string[]> = {
  jsonpath: ['$.*', '$..id', '$[0:5]', '$..name'],
  jq: [
    'keys',
    'length',
    'to_entries | map(.key)',
    '[.. | numbers] | add',
    '[.. | strings] | unique',
    '[paths(scalars) | map(tostring) | join(".")]',
  ],
};

interface QueryPanelProps {
  query: QueryState;
  onReveal: (path: string) => void;
  onCopy: (text: string) => void;
  onDownload: (text: string) => void;
}

export function QueryPanel({ query, onReveal, onCopy, onDownload }: QueryPanelProps) {
  const { language, result, jqOutput, error, isRunning } = query;
  const messages = useMessages();

  return (
    <>
      <QueryBar query={query} />
      <Examples language={language} onPick={query.setExpression} />

      {error !== null && <p className="notice notice--error">{describeFailure(messages, error)}</p>}
      {isRunning && <p className="notice">{messages.querying}</p>}
      {result !== null && <QueryMatches result={result} onReveal={onReveal} />}
      {jqOutput !== null && <JqResult output={jqOutput} onCopy={onCopy} onDownload={onDownload} />}
    </>
  );
}

function QueryBar({ query }: { query: QueryState }) {
  const messages = useMessages();
  const { language, expression, setLanguage, setExpression } = query;

  return (
    <div className="query__bar">
      <div className="modes" role="group" aria-label={messages.queryLanguage}>
        {QUERY_LANGUAGES.map((candidate) => (
          <button
            key={candidate}
            type="button"
            aria-pressed={candidate === language}
            className={
              candidate === language ? 'modes__button modes__button--active' : 'modes__button'
            }
            onClick={() => {
              setLanguage(candidate);
            }}
          >
            {LANGUAGE_LABELS[candidate]}
          </button>
        ))}
      </div>
      <input
        type="text"
        className="search__input"
        value={expression}
        placeholder={messages.queryPlaceholder[language]}
        aria-label={messages.queryLabel[language]}
        spellCheck={false}
        autoCapitalize="off"
        onChange={(event) => {
          setExpression(event.target.value);
        }}
      />
    </div>
  );
}

interface ExamplesProps {
  language: QueryLanguage;
  onPick: (example: string) => void;
}

function Examples({ language, onPick }: ExamplesProps) {
  const messages = useMessages();

  return (
    <div className="examples">
      <span className="examples__label">{messages.examples}</span>
      {EXAMPLES[language].map((example) => (
        <button
          key={example}
          type="button"
          className="examples__item"
          onClick={() => {
            onPick(example);
          }}
        >
          {example}
        </button>
      ))}
    </div>
  );
}

interface QueryMatchesProps {
  result: QueryResult;
  onReveal: (path: string) => void;
}

function QueryMatches({ result, onReveal }: QueryMatchesProps) {
  const messages = useMessages();
  if (result.matches.length === 0) {
    return <p className="notice">{messages.noMatches}</p>;
  }

  return (
    <>
      <p className="diff__summary">
        <span className="diff__stat">{messages.matches(formatCount(result.matches.length))}</span>
        <span className="diff__time">
          {result.isTruncated ? `${messages.limitReached} · ` : ''}
          {formatDuration(result.scanMs)}
        </span>
      </p>
      <VList className="tree" role="list" aria-label={messages.queryResults}>
        {result.matches.map((match) => (
          <button
            key={match.path}
            type="button"
            className="hit"
            title={messages.showInEditor}
            onClick={() => {
              onReveal(match.path);
            }}
          >
            <span className={`hit__where hit__where--${match.kind}`}>{match.kind}</span>
            <span className="hit__path">{match.path}</span>
            <span className="hit__preview">{match.preview}</span>
          </button>
        ))}
      </VList>
    </>
  );
}
