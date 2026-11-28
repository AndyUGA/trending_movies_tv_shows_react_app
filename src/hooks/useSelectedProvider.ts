import { useCallback, useEffect, useState } from 'react';

const STORAGE_KEY = 'selectedProvider';

function readStored(): number | null {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
    return typeof value === 'number' && Number.isInteger(value) ? value : null;
  } catch {
    return null;
  }
}

/** The one selected provider ID (or null for "all"), persisted across visits. */
export function useSelectedProvider() {
  const [selectedId, setSelectedId] = useState<number | null>(readStored);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(selectedId));
  }, [selectedId]);

  // Picking the already-selected provider goes back to "all".
  const select = useCallback((id: number | null) => {
    setSelectedId((prev) => (id === null || prev === id ? null : id));
  }, []);

  const clear = useCallback(() => setSelectedId(null), []);

  return { selectedId, select, clear };
}
