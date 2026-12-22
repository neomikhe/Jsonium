/** @vitest-environment jsdom */
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { JqOutput } from '../core/jq-engine';
import type { QueryResult } from '../core/jsonpath';
import type { DocumentClient } from './document-client';
import type { DocumentStatus } from './use-document';
import { useQuery } from './use-query';

const WAIT_MS = 300;

function statusAt(revision: number): DocumentStatus {
  const root = {
    id: 0,
    key: null,
    index: null,
    kind: 'object',
    preview: '',
    childCount: 0,
  } as const;
  const result = { root, parseMs: 0, bytes: 2 };
  return { state: 'ready', name: 'a.json', origin: 'editor', revision, result };
}

function resultWith(path: string): QueryResult {
  return { matches: [{ path, kind: 'number', preview: '1' }], isTruncated: false, scanMs: 0 };
}

function clientWith(query: DocumentClient['query'], jq?: DocumentClient['jq']): DocumentClient {
  return { query, jq } as unknown as DocumentClient;
}

function render(client: DocumentClient, isActive = true) {
  return renderHook(({ revision, active }) => useQuery(client, statusAt(revision), active), {
    initialProps: { revision: 1, active: isActive },
  });
}

async function settle(): Promise<void> {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(WAIT_MS);
  });
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('useQuery', () => {
  it('repite la consulta cuando cambia el documento', async () => {
    const query = vi.fn(() => Promise.resolve(resultWith('$.a')));
    const hook = render(clientWith(query));
    act(() => {
      hook.result.current.setExpression('$.a');
    });
    await settle();
    expect(query).toHaveBeenCalledTimes(1);

    hook.rerender({ revision: 2, active: true });
    await settle();
    expect(query).toHaveBeenCalledTimes(2);
  });

  it('descarta la respuesta de una expresion anterior', async () => {
    let answerFirst: (result: QueryResult) => void = () => undefined;
    const query = vi
      .fn<DocumentClient['query']>()
      .mockImplementationOnce(() => new Promise((resolve) => (answerFirst = resolve)))
      .mockResolvedValueOnce(resultWith('$.nueva'));
    const hook = render(clientWith(query));
    act(() => {
      hook.result.current.setExpression('$.vieja');
    });
    await settle();
    act(() => {
      hook.result.current.setExpression('$.nueva');
    });
    await settle();
    await act(async () => {
      answerFirst(resultWith('$.vieja'));
      await Promise.resolve();
    });

    expect(hook.result.current.result?.matches[0]?.path).toBe('$.nueva');
  });

  it('conserva una expresion por lenguaje y envia cada una a su motor', async () => {
    const output: JqOutput = { text: '1', error: null, isTruncated: false, runMs: 1 };
    const query = vi.fn(() => Promise.resolve(resultWith('$.a')));
    const jq = vi.fn(() => Promise.resolve(output));
    const hook = render(clientWith(query, jq));
    act(() => {
      hook.result.current.setExpression('$.a');
    });
    act(() => {
      hook.result.current.setLanguage('jq');
    });
    act(() => {
      hook.result.current.setExpression('.a');
    });
    await settle();
    expect(jq).toHaveBeenCalledExactlyOnceWith('.a');
    expect(hook.result.current.jqOutput).toEqual(output);

    act(() => {
      hook.result.current.setLanguage('jsonpath');
    });
    expect(hook.result.current.expression).toBe('$.a');
  });

  it('no consulta mientras el panel no esta visible', async () => {
    const query = vi.fn(() => Promise.resolve(resultWith('$.a')));
    const hook = render(clientWith(query), false);
    act(() => {
      hook.result.current.setExpression('$.a');
    });
    await settle();
    expect(query).not.toHaveBeenCalled();
  });
});
