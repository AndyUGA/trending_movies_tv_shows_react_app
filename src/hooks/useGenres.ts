import { useEffect, useState } from 'react';
import { fetchGenres } from '@/lib/tmdb';
import type { Genre, MediaType } from '@/types/tmdb';

// Genre lists never change during a visit, so fetch each one once.
const cache = new Map<MediaType, Promise<Genre[]>>();

function loadGenres(type: MediaType): Promise<Genre[]> {
  let pending = cache.get(type);
  if (!pending) {
    pending = fetchGenres(type).catch((e) => {
      cache.delete(type); // allow a retry next time
      throw e;
    });
    cache.set(type, pending);
  }
  return pending;
}

/** The genre list for a tab (empty until loaded, or if it fails). */
export function useGenres(type: MediaType): Genre[] {
  const [genres, setGenres] = useState<Partial<Record<MediaType, Genre[]>>>({});

  useEffect(() => {
    let cancelled = false;
    loadGenres(type)
      .then((list) => {
        if (!cancelled) setGenres((prev) => ({ ...prev, [type]: list }));
      })
      .catch((e) => console.error(`Failed to fetch ${type} genres`, e));
    return () => {
      cancelled = true;
    };
  }, [type]);

  return genres[type] ?? [];
}
