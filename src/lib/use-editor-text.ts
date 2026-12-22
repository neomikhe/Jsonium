import { useCallback, useEffect, useState } from 'react';
import { messageOf } from '../core/error-message';
import { DocumentFailure, isCancelled } from '../core/failure';
import { EDITOR_MAX_BYTES, INDENT_SPACES } from '../core/limits';
import type { RepairFix, RepairResult } from '../core/repair';
import type { SerializeOptions } from '../core/serialize';
import type { DocumentClient } from './document-client';
import type { DocumentStatus } from './use-document';
import { usePendingEdit } from './use-pending-edit';

interface EditorTextState {
  text: string;
  error: string | null;
  fixes: readonly RepairFix[];
  isEditable: boolean;
  canRepair: boolean;
  canUnescape: boolean;
  handleChange: (next: string) => void;
  loadText: (next: string) => void;
  applyOptions: (options: SerializeOptions) => void;
  applyRepair: () => void;
  escapeText: () => void;
  unescapeText: () => void;
}

export function useEditorText(
  client: DocumentClient,
  status: DocumentStatus,
  applyText: (text: string) => Promise<void>,
): EditorTextState {
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [fixes, setFixes] = useState<readonly RepairFix[]>([]);
  const { schedule, take } = usePendingEdit();

  const isEditable = status.state !== 'ready' || status.result.bytes <= EDITOR_MAX_BYTES;

  const showFailure = useCallback((cause: unknown) => {
    if (!isCancelled(cause)) setError(messageOf(cause));
  }, []);

  const parse = useCallback(
    (next: string) => {
      if (next.trim() === '') {
        setError(null);
        return;
      }
      void applyText(next)
        .then(() => {
          setError(null);
        })
        .catch(showFailure);
    },
    [applyText, showFailure],
  );

  const applyOptions = useCallback(
    (options: SerializeOptions) => {
      const unsaved = take();
      void (unsaved === null ? Promise.resolve() : applyText(unsaved))
        .then(() => client.serialize(options))
        .then(async (serialized) => {
          setText(serialized);
          setError(null);
          if (options.sortKeys) await applyText(serialized);
        })
        .catch(showFailure);
    },
    [client, applyText, take, showFailure],
  );

  // El texto que aún no llegó al worker se descarta: aplicarlo después desharía la transformación
  const rewrite = useCallback(
    (transform: Promise<RepairResult>) => {
      const unsaved = take();
      void transform
        .then(async (next) => {
          if (next.text.length > EDITOR_MAX_BYTES) throw new DocumentFailure('document-too-large');
          setText(next.text);
          setFixes(next.fixes);
          await applyText(next.text);
          setError(null);
        })
        .catch((cause: unknown) => {
          if (unsaved !== null) void applyText(unsaved).catch(() => undefined);
          showFailure(cause);
        });
    },
    [applyText, take, showFailure],
  );

  const applyRepair = useCallback(() => {
    rewrite(client.repair(text));
  }, [client, text, rewrite]);

  const escapeText = useCallback(() => {
    rewrite(client.escape(text).then(withoutFixes));
  }, [client, text, rewrite]);

  const unescapeText = useCallback(() => {
    rewrite(client.unescape(text).then(withoutFixes));
  }, [client, text, rewrite]);

  useEffect(() => {
    if (status.state !== 'ready' || status.origin !== 'file') return;
    take();
    setFixes([]);
    if (status.result.bytes > EDITOR_MAX_BYTES) {
      setText('');
      setError(null);
      return;
    }
    applyOptions({ indent: INDENT_SPACES, sortKeys: false });
  }, [status, applyOptions, take]);

  const handleChange = useCallback(
    (next: string) => {
      setText(next);
      setFixes([]);
      schedule(next, parse);
    },
    [schedule, parse],
  );

  const loadText = useCallback(
    (next: string) => {
      take();
      setText(next);
      setError(null);
      setFixes([]);
    },
    [take],
  );

  const canUnescape = isEditable && text.trim() !== '';
  const canRepair = error !== null && canUnescape;

  return {
    text,
    error,
    fixes,
    isEditable,
    canRepair,
    canUnescape,
    handleChange,
    loadText,
    applyOptions,
    applyRepair,
    escapeText,
    unescapeText,
  };
}

function withoutFixes(text: string): RepairResult {
  return { text, fixes: [] };
}
