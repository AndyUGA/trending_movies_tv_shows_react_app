import { useCallback, useEffect, useState } from 'react';

const STORAGE_KEY = 'selectedProvider';

function readStored() {
  try {
    const value = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
    return Number.isInteger(value) ? value : null;
  } catch {
    return null;
  }
}

/** The one selected provider ID (or null for "all"), persisted across visits. */
export function useSelectedProvider() {
  const [selectedId, setSelectedId] = useState(readStored);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(selectedId));
  }, [selectedId]);

  // Picking the already-selected provider goes back to "all".
  const select = useCallback((id) => {
    setSelectedId((prev) => (id === null || prev === id ? null : id));
  }, []);

  const clear = useCallback(() => setSelectedId(null), []);

  return { selectedId, select, clear };
}
