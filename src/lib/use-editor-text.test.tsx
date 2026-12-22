/** @vitest-environment jsdom */
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { escapeText, unescapeText } from '../core/escape';
import { EDITOR_MAX_BYTES } from '../core/limits';
import type { DocumentClient } from './document-client';
import type { DocumentStatus } from './use-document';
import { useEditorText } from './use-editor-text';

const EMPTY: DocumentStatus = { state: 'empty' };

function setup() {
  const parsed: string[] = [];
  const applyText = vi.fn((text: string) => {
    JSON.parse(text);
    parsed.push(text);
    return Promise.resolve();
  });
  const client = {
    escape: (text: string) => Promise.resolve(escapeText(text)),
    unescape: (text: string) => Promise.resolve().then(() => unescapeText(text)),
    serialize: () => Promise.resolve(`[${parsed.at(-1) ?? 'null'}]`),
  } as unknown as DocumentClient;
  const hook = renderHook(() => useEditorText(client, EMPTY, applyText));
  return { parsed, hook };
}

async function settle(milliseconds: number): Promise<void> {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(milliseconds);
  });
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('useEditorText: ediciones pendientes', () => {
  it('quitar el escape no se deshace con la lectura pendiente', async () => {
    const { parsed, hook } = setup();
    act(() => {
      hook.result.current.handleChange(escapeText('{"a":1}'));
    });
    act(() => {
      hook.result.current.unescapeText();
    });
    await settle(1000);

    expect(hook.result.current.text).toBe('{"a":1}');
    expect(parsed).toEqual(['{"a":1}']);
  });

  it('una transformacion fallida no pierde la edicion pendiente', async () => {
    const { parsed, hook } = setup();
    act(() => {
      hook.result.current.handleChange('{"a":1}');
    });
    act(() => {
      hook.result.current.unescapeText();
    });
    await settle(1000);

    expect(hook.result.current.error).toBe('unescape-invalid');
    expect(parsed).toEqual(['{"a":1}']);
  });

  it('formatear parte de lo ultimo que se escribio', async () => {
    const { parsed, hook } = setup();
    act(() => {
      hook.result.current.handleChange('{"nuevo":1}');
    });
    act(() => {
      hook.result.current.applyOptions({ indent: 2, sortKeys: false });
    });
    await settle(1000);

    expect(parsed).toEqual(['{"nuevo":1}']);
    expect(hook.result.current.text).toBe('[{"nuevo":1}]');
  });

  it('rechaza un resultado que el editor no podria abrir', async () => {
    const { parsed, hook } = setup();
    const text = `"${'\\"'.repeat(EDITOR_MAX_BYTES / 3)}"`;
    act(() => {
      hook.result.current.loadText(text);
    });
    act(() => {
      hook.result.current.escapeText();
    });
    await settle(1000);

    expect(hook.result.current.error).toBe('document-too-large');
    expect(hook.result.current.text).toBe(text);
    expect(parsed).toEqual([]);
  });
});
