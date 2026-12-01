import { useEffect, useState } from 'react';

import { loadGuardKeys } from '@/services/guard-store';

const NONE: string[] = [];

/**
 * The saved guard list, as lookup keys. Empty until it has loaded, and if it can't be read, so
 * a result simply shows no guard alert rather than failing.
 */
export function useGuardKeys(): readonly string[] {
  const [keys, setKeys] = useState<readonly string[]>(NONE);

  useEffect(() => {
    let active = true;
    void loadGuardKeys().then((outcome) => {
      if (active && outcome.status === 'ok') setKeys(outcome.keys);
    });
    return () => {
      active = false;
    };
  }, []);

  return keys;
}
