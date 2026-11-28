import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchTitleProviders, fetchTitlesPage, fetchTrailerKey } from '@/lib/tmdb';
import type { MediaType, Provider, Title } from '@/types/tmdb';

/**
 * Paged list of titles for a media type, optionally filtered by streaming
 * providers. Resets whenever the type or provider selection changes.
 */
export function useTitles(type: MediaType, providerIds: number[]) {
  const [items, setItems] = useState<Title[]>([]);
  const [titleProviders, setTitleProviders] = useState<Record<number, Provider[]>>({});
  const [trailerKeys, setTrailerKeys] = useState<Record<number, string>>({});
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);

  // Bumped on every reset so responses from a previous type/filter are ignored.
  const requestGen = useRef(0);
  const providerKey = [...providerIds].sort((a, b) => a - b).join('|');

  const loadPage = useCallback(
    async (pageNum: number, append: boolean) => {
      const gen = requestGen.current;
      const ids = providerKey ? providerKey.split('|').map(Number) : [];
      if (append) setLoadingMore(true);
      else setLoading(true);

      try {
        const data = await fetchTitlesPage(type, pageNum, ids);
        if (gen !== requestGen.current) return;

        const results = data.results ?? [];
        setItems((prev) => {
          if (!append) return results;
          const existing = new Set(prev.map((item) => item.id));
          return [...prev, ...results.filter((item) => !existing.has(item.id))];
        });
        setPage(pageNum);
        // TMDB caps paging at 500 pages.
        setHasMore(pageNum < Math.min(data.total_pages ?? 0, 500));

        results.forEach((item) => {
          fetchTitleProviders(type, item.id)
            .then((providers) => {
              if (gen !== requestGen.current || providers.length === 0) return;
              setTitleProviders((prev) => ({ ...prev, [item.id]: providers }));
            })
            .catch((e) => console.error(`Failed to fetch providers for ID ${item.id}`, e));

          if (type === 'movie') {
            fetchTrailerKey(item.id)
              .then((key) => {
                if (gen !== requestGen.current || !key) return;
                setTrailerKeys((prev) => ({ ...prev, [item.id]: key }));
              })
              .catch((e) => console.error(`Failed to fetch trailer for ID ${item.id}`, e));
          }
        });
      } catch (e) {
        if (gen === requestGen.current) {
          console.error(e);
          setHasMore(false);
        }
      } finally {
        if (gen === requestGen.current) {
          setLoading(false);
          setLoadingMore(false);
        }
      }
    },
    [type, providerKey]
  );

  useEffect(() => {
    requestGen.current += 1;
    setItems([]);
    setTitleProviders({});
    setTrailerKeys({});
    setPage(1);
    setHasMore(true);
    setLoadingMore(false);
    loadPage(1, false);
  }, [loadPage]);

  const loadMore = useCallback(() => {
    if (!loading && !loadingMore && hasMore) loadPage(page + 1, true);
  }, [loading, loadingMore, hasMore, page, loadPage]);

  return { items, titleProviders, trailerKeys, loading, loadingMore, hasMore, loadMore };
}
