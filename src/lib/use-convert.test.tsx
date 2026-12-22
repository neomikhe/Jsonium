/** @vitest-environment jsdom */
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { ConvertOutput } from '../core/convert';
import type { DocumentClient } from './document-client';
import type { DocumentStatus } from './use-document';
import { useConvert } from './use-convert';

const STATUS: DocumentStatus = {
  state: 'ready',
  name: 'a.json',
  origin: 'file',
  revision: 1,
  result: {
    root: { id: 0, key: null, index: null, kind: 'object', preview: '', childCount: 0 },
    parseMs: 0,
    bytes: 2,
  },
};

function outputOf(text: string): ConvertOutput {
  return { text, losses: [], failure: null };
}

describe('useConvert', () => {
  afterEach(() => {
    cleanup();
  });

  it('un resultado tardio no sustituye al del formato elegido despues', async () => {
    let finishYaml: (output: ConvertOutput) => void = () => undefined;
    const client = {
      convert: () =>
        new Promise<ConvertOutput>((resolve) => {
          finishYaml = resolve;
        }),
      codegen: () => Promise.resolve(outputOf('interface Root {}')),
    } as unknown as DocumentClient;
    const { result } = renderHook(() => useConvert(client, STATUS, true));
    expect(result.current.isRunning).toBe(true);

    act(() => {
      result.current.setFormat('typescript');
    });
    expect(result.current.output).toBeNull();
    await waitFor(() => {
      expect(result.current.output?.text).toBe('interface Root {}');
    });

    await act(async () => {
      finishYaml(outputOf('a: 1'));
      await Promise.resolve();
    });
    expect(result.current.output?.text).toBe('interface Root {}');
  });

  it('no deja a mano el resultado anterior mientras convierte', async () => {
    const pending = new Promise<ConvertOutput>(() => undefined);
    const client = {
      convert: (format: string) =>
        format === 'yaml' ? Promise.resolve(outputOf('a: 1')) : pending,
    } as unknown as DocumentClient;
    const { result } = renderHook(() => useConvert(client, STATUS, true));
    await waitFor(() => {
      expect(result.current.output?.text).toBe('a: 1');
    });

    act(() => {
      result.current.setFormat('toml');
    });

    expect(result.current.output).toBeNull();
    expect(result.current.isRunning).toBe(true);
  });
});
