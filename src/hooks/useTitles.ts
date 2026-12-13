import { useCallback, useEffect, useRef, useState } from 'react';
import {
  fetchTitleProviders,
  fetchTitlesPage,
  getMediaType,
  searchTitles,
  titleKey,
} from '@/lib/tmdb';
import { filtersKey, type TitleFilters } from '@/lib/filters';
import type { MediaType, PagedResponse, Provider, Title } from '@/types/tmdb';

/**
 * Infinite list of titles. `key` identifies the list: whenever it changes the
 * list resets and refetches from page 1. Streaming providers are fetched per
 * title, keyed by `titleKey(item)`.
 */
export function usePagedTitles(
  key: string,
  fetchPage: (page: number) => Promise<PagedResponse<Title>>,
  enabled = true
) {
  const [items, setItems] = useState<Title[]>([]);
  const [titleProviders, setTitleProviders] = useState<Record<string, Provider[]>>({});
  const [loading, setLoading] = useState(enabled);
  const [loadingMore, setLoadingMore] = useState(false);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(enabled);

  // Bumped on every reset so responses from a previous list are ignored.
  const requestGen = useRef(0);
  const fetchRef = useRef(fetchPage);
  useEffect(() => {
    fetchRef.current = fetchPage;
  });

  const loadPage = useCallback(async (pageNum: number, append: boolean) => {
    const gen = requestGen.current;
    if (append) setLoadingMore(true);
    else setLoading(true);

    try {
      const data = await fetchRef.current(pageNum);
      if (gen !== requestGen.current) return;

      const results = data.results ?? [];
      setItems((prev) => {
        if (!append) return results;
        const existing = new Set(prev.map(titleKey));
        return [...prev, ...results.filter((item) => !existing.has(titleKey(item)))];
      });
      setPage(pageNum);
      // TMDB caps paging at 500 pages.
      setHasMore(pageNum < Math.min(data.total_pages ?? 0, 500));

      results.forEach((item) => {
        fetchTitleProviders(getMediaType(item), item.id)
          .then((providers) => {
            if (gen !== requestGen.current || providers.length === 0) return;
            setTitleProviders((prev) => ({ ...prev, [titleKey(item)]: providers }));
          })
          .catch((e) => console.error(`Failed to fetch providers for ${titleKey(item)}`, e));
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
  }, []);

  useEffect(() => {
    requestGen.current += 1;
    setItems([]);
    setTitleProviders({});
    setPage(1);
    setLoadingMore(false);
    setHasMore(enabled);
    setLoading(enabled);
    if (enabled) loadPage(1, false);
  }, [key, enabled, loadPage]);

  const loadMore = useCallback(() => {
    if (!loading && !loadingMore && hasMore) loadPage(page + 1, true);
  }, [loading, loadingMore, hasMore, page, loadPage]);

  return { items, titleProviders, loading, loadingMore, hasMore, loadMore };
}

/** Trending titles, or titles matching the filters on the selected providers. */
export function useTitles(type: MediaType, providerIds: number[], filters: TitleFilters) {
  const providerKey = [...providerIds].sort((a, b) => a - b).join('|');
  return usePagedTitles(`${type}:${providerKey}:${filtersKey(filters)}`, (page) =>
    fetchTitlesPage(type, page, providerKey ? providerKey.split('|').map(Number) : [], filters)
  );
}

/** Movies and shows matching the query (nothing is fetched for an empty query). */
export function useSearch(query: string) {
  const q = query.trim();
  return usePagedTitles(`search:${q}`, (page) => searchTitles(q, page), q.length > 0);
}
