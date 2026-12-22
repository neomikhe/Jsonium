import { useCallback, useEffect, useRef } from 'react';

const PARSE_DEBOUNCE_MS = 300;

interface PendingEdit {
  schedule: (text: string, run: (text: string) => void) => void;
  take: () => string | null;
}

export function usePendingEdit(): PendingEdit {
  const pendingRef = useRef<{ text: string; timer: number } | null>(null);

  const take = useCallback(() => {
    const pending = pendingRef.current;
    if (pending === null) return null;
    clearTimeout(pending.timer);
    pendingRef.current = null;
    return pending.text;
  }, []);

  const schedule = useCallback(
    (text: string, run: (text: string) => void) => {
      take();
      const timer = window.setTimeout(() => {
        pendingRef.current = null;
        run(text);
      }, PARSE_DEBOUNCE_MS);
      pendingRef.current = { text, timer };
    },
    [take],
  );

  useEffect(
    () => () => {
      take();
    },
    [take],
  );

  return { schedule, take };
}
