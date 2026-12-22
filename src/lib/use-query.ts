import { useCallback, useEffect, useState } from 'react';
import { messageOf } from '../core/error-message';
import { isCancelled } from '../core/failure';
import type { JqOutput } from '../core/jq-engine';
import type { QueryResult } from '../core/jsonpath';
import { QUERY_MAX_RESULTS } from '../core/limits';
import type { DocumentClient } from './document-client';
import type { DocumentStatus } from './use-document';

const QUERY_DEBOUNCE_MS = 250;

export const QUERY_LANGUAGES = ['jsonpath', 'jq'] as const;

export type QueryLanguage = (typeof QUERY_LANGUAGES)[number];

interface QueryOutcome {
  result: QueryResult | null;
  jqOutput: JqOutput | null;
  error: string | null;
  isRunning: boolean;
}

export interface QueryState extends QueryOutcome {
  language: QueryLanguage;
  expression: string;
  setLanguage: (language: QueryLanguage) => void;
  setExpression: (expression: string) => void;
}

const IDLE: QueryOutcome = { result: null, jqOutput: null, error: null, isRunning: false };

export function useQuery(
  client: DocumentClient,
  status: DocumentStatus,
  isActive: boolean,
): QueryState {
  const [language, setLanguage] = useState<QueryLanguage>('jsonpath');
  const [expressions, setExpressions] = useState({ jsonpath: '', jq: '' });
  const [outcome, setOutcome] = useState<QueryOutcome>(IDLE);

  const expression = expressions[language];
  const revision = status.state === 'ready' ? status.revision : null;

  useEffect(() => {
    if (!isActive) return undefined;
    if (revision === null || expression.trim() === '') {
      setOutcome(IDLE);
      return undefined;
    }
    let isCurrent = true;
    const timer = window.setTimeout(() => {
      setOutcome({ ...IDLE, isRunning: true });
      void execute(client, language, expression)
        .catch(toFailedOutcome)
        .then((next) => {
          if (isCurrent) setOutcome(next);
        });
    }, QUERY_DEBOUNCE_MS);
    return () => {
      isCurrent = false;
      clearTimeout(timer);
    };
  }, [client, language, expression, revision, isActive]);

  const setExpression = useCallback(
    (next: string) => {
      setExpressions((current) => ({ ...current, [language]: next }));
    },
    [language],
  );

  return { ...outcome, language, expression, setLanguage, setExpression };
}

async function execute(
  client: DocumentClient,
  language: QueryLanguage,
  expression: string,
): Promise<QueryOutcome> {
  if (language === 'jq') return { ...IDLE, jqOutput: await client.jq(expression) };
  return { ...IDLE, result: await client.query(expression, QUERY_MAX_RESULTS) };
}

function toFailedOutcome(cause: unknown): QueryOutcome {
  return isCancelled(cause) ? IDLE : { ...IDLE, error: messageOf(cause) };
}
