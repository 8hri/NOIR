import { useCallback, useState } from 'react';
import { useAppData } from '@/lib/storage/appDataStore';

/**
 * "Clear all data" flow. A complete settings page is out of scope, so the
 * destructive reset lives behind an explicit two-step confirmation.
 */
export function useDataClear() {
  const store = useAppData();
  const [confirmOpen, setConfirmOpen] = useState(false);

  const request = useCallback(() => setConfirmOpen(true), []);

  const confirm = useCallback(() => {
    store.clearAllData();
    setConfirmOpen(false);
  }, [store]);

  const cancel = useCallback(() => setConfirmOpen(false), []);

  return { confirmOpen, request, confirm, cancel };
}
