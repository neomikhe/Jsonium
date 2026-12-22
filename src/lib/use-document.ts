import { useCallback, useEffect, useRef, useState } from 'react';
import { messageOf } from '../core/error-message';
import { isCancelled } from '../core/failure';
import { formatOfFile } from '../core/file-format';
import type { ParseResult } from '../core/types';
import { DocumentClient } from './document-client';

export type DocumentOrigin = 'file' | 'shared' | 'editor';

export interface OpenedText {
  name: string;
  origin: DocumentOrigin;
}

export type DocumentStatus =
  | { state: 'empty' }
  | { state: 'loading'; name: string }
  | { state: 'ready'; name: string; origin: DocumentOrigin; revision: number; result: ParseResult }
  | { state: 'failed'; name: string; error: string };

export function useDocument(pastedName: string) {
  const [client, setClient] = useState(() => new DocumentClient());
  const [status, setStatus] = useState<DocumentStatus>({ state: 'empty' });
  const revisionRef = useRef(0);
  const clientRef = useRef(client);

  useEffect(() => {
    clientRef.current = client;
    if (!client.isUsable) {
      setClient(new DocumentClient());
      return undefined;
    }
    return () => {
      client.dispose();
    };
  }, [client]);

  const usableClient = useCallback(() => {
    if (clientRef.current.isUsable) return clientRef.current;
    clientRef.current = new DocumentClient();
    setClient(clientRef.current);
    return clientRef.current;
  }, []);

  const openFile = useCallback(
    async (file: File) => {
      const engine = usableClient();
      setStatus({ state: 'loading', name: file.name });
      try {
        const format = formatOfFile(file.name);
        const result =
          format === null ? await engine.parseFile(file) : await engine.importFile(file, format);
        revisionRef.current += 1;
        setStatus({
          state: 'ready',
          name: file.name,
          origin: 'file',
          revision: revisionRef.current,
          result,
        });
      } catch (error) {
        if (isCancelled(error)) return;
        setStatus({ state: 'failed', name: file.name, error: messageOf(error) });
      }
    },
    [usableClient],
  );

  const applyText = useCallback(
    async (text: string, opened?: OpenedText) => {
      const result = await usableClient().parseText(text);
      revisionRef.current += 1;
      const revision = revisionRef.current;
      setStatus((current) => ({
        state: 'ready',
        name: opened?.name ?? (current.state === 'ready' ? current.name : pastedName),
        origin: opened?.origin ?? 'editor',
        revision,
        result,
      }));
    },
    [usableClient, pastedName],
  );

  return { client, status, openFile, applyText };
}
