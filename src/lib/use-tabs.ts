import { useCallback, useEffect, useRef, useState } from 'react';
import { PERSIST_MAX_BYTES } from '../core/limits';
import type { DocumentEntry, StoredDocument } from './document-store';
import {
  clearDocuments,
  listDocuments,
  loadDocument,
  removeDocument,
  saveDocument,
} from './document-store';
import type { DocumentStatus } from './use-document';

const PERSIST_DEBOUNCE_MS = 800;

interface TabsState {
  entries: readonly DocumentEntry[];
  activeId: string | null;
  hasFailed: boolean;
  isPersisted: boolean;
  open: (id: string) => Promise<StoredDocument | null>;
  close: (id: string) => void;
  clearAll: () => void;
}

export function useTabs(status: DocumentStatus, text: string): TabsState {
  const [entries, setEntries] = useState<readonly DocumentEntry[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [hasFailed, setHasFailed] = useState(false);
  const fail = useCallback(() => {
    setHasFailed(true);
  }, []);
  const openedRef = useRef(false);
  const isForgottenRef = useRef(false);
  const lastRevisionRef = useRef(0);

  const refresh = useCallback(() => {
    void listDocuments().then(setEntries).catch(fail);
  }, [fail]);

  useEffect(refresh, [refresh]);

  useEffect(() => {
    if (status.state !== 'ready') return;
    if (status.revision === lastRevisionRef.current) return;
    lastRevisionRef.current = status.revision;
    if (openedRef.current) {
      openedRef.current = false;
      return;
    }
    const isSameDocument = activeId !== null || isForgottenRef.current;
    if (status.origin === 'editor' && isSameDocument) return;
    isForgottenRef.current = false;
    const known = status.origin === 'shared' ? null : idForName(entries, status.name);
    setActiveId(known ?? crypto.randomUUID());
  }, [status, activeId, entries]);

  useEffect(() => {
    if (text === '') isForgottenRef.current = false;
  }, [text]);

  const isPersisted = status.state === 'ready' && status.result.bytes <= PERSIST_MAX_BYTES;

  useEffect(() => {
    if (!isPersisted || activeId === null || text === '') return undefined;
    if (status.state !== 'ready') return undefined;
    const record = {
      id: activeId,
      name: status.name,
      text,
      bytes: status.result.bytes,
      savedAt: Date.now(),
    };
    const timer = window.setTimeout(() => {
      void saveDocument(record).then(refresh).catch(fail);
    }, PERSIST_DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [status, text, activeId, isPersisted, refresh, fail]);

  const open = useCallback(async (id: string) => {
    const stored = await loadDocument(id);
    if (stored === null) return null;
    openedRef.current = true;
    isForgottenRef.current = false;
    setActiveId(id);
    return stored;
  }, []);

  // Lo borrado no debe volver al disco con la siguiente edición: se olvida hasta abrir otro documento
  const forgetActive = useCallback(() => {
    isForgottenRef.current = true;
    setActiveId(null);
  }, []);

  const close = useCallback(
    (id: string) => {
      if (id === activeId) forgetActive();
      void removeDocument(id).then(refresh).catch(fail);
    },
    [activeId, forgetActive, refresh, fail],
  );

  const clearAll = useCallback(() => {
    forgetActive();
    void clearDocuments().then(refresh).catch(fail);
  }, [forgetActive, refresh, fail]);

  return { entries, activeId, hasFailed, isPersisted, open, close, clearAll };
}

function idForName(entries: readonly DocumentEntry[], name: string): string | null {
  return entries.find((entry) => entry.name === name)?.id ?? null;
}
