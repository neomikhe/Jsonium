import { useEffect, useRef } from 'react';
import { decodeShare } from './share-url';

export function useSharedLink(onShared: (text: string) => void): void {
  const latest = useRef(onShared);

  useEffect(() => {
    latest.current = onShared;
  });

  useEffect(() => {
    let isActive = true;
    const openLink = () => {
      void decodeShare(window.location.hash).then((text) => {
        if (!isActive || text === null) return;
        const { pathname, search } = window.location;
        window.history.replaceState(null, '', `${pathname}${search}`);
        latest.current(text);
      });
    };
    openLink();
    window.addEventListener('hashchange', openLink);
    return () => {
      isActive = false;
      window.removeEventListener('hashchange', openLink);
    };
  }, []);
}
