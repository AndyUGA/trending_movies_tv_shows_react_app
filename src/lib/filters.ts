import type { Keyword, MediaType } from '@/types/tmdb';

export type SortKey = 'popular' | 'top_rated' | 'newest' | 'revenue';

/** Browse filters for the home feed. `null` means "any". */
export interface TitleFilters {
  sort: SortKey;
  genreId: number | null;
  year: number | null;
  minRating: number | null;
  /** Set from a keyword tag on a detail page; there is no picker for it. */
  keyword: Keyword | null;
}

export const DEFAULT_FILTERS: TitleFilters = {
  sort: 'popular',
  genreId: null,
  year: null,
  minRating: null,
  keyword: null,
};

export const RATING_OPTIONS = [6, 7, 8] as const;

const FIRST_YEAR = 1950;

/** Release years offered in the picker, newest first. */
export function yearOptions(): number[] {
  const current = new Date().getFullYear();
  return Array.from({ length: current - FIRST_YEAR + 1 }, (_, i) => current - i);
}

/** Sort options for a tab; box-office revenue only exists for movies. */
export function sortOptions(type: MediaType): SortKey[] {
  return type === 'movie' ? ['popular', 'top_rated', 'newest', 'revenue'] : ['popular', 'top_rated', 'newest'];
}

const SORT_LABELS: Record<SortKey, string> = {
  popular: 'Popular',
  top_rated: 'Top rated',
  newest: 'Newest',
  revenue: 'Highest grossing',
};

/**
 * With no filters and no service, the feed is today's trending list, so the
 * default sort reads "Trending" there.
 */
export function sortLabel(sort: SortKey, trending: boolean): string {
  return sort === 'popular' && trending ? 'Trending' : SORT_LABELS[sort];
}

export function isDefaultFilters(f: TitleFilters): boolean {
  return (
    f.sort === DEFAULT_FILTERS.sort &&
    f.genreId === DEFAULT_FILTERS.genreId &&
    f.year === DEFAULT_FILTERS.year &&
    f.minRating === DEFAULT_FILTERS.minRating &&
    f.keyword === DEFAULT_FILTERS.keyword
  );
}

/** Stable string for a filter set, used as part of the list's cache key. */
export function filtersKey(f: TitleFilters): string {
  return [f.sort, f.genreId ?? '', f.year ?? '', f.minRating ?? '', f.keyword?.id ?? ''].join(',');
}

/** e.g. "Top rated Comedy movies about time travel from 2019 rated 7+ on Netflix". */
export function describeFeed(
  type: MediaType,
  f: TitleFilters,
  { genreName, providerName }: { genreName?: string; providerName?: string }
): string {
  const kind = type === 'movie' ? 'movies' : 'TV shows';
  if (isDefaultFilters(f) && !providerName) return `Trending ${kind} today`;

  let label = `${SORT_LABELS[f.sort]} ${genreName ? `${genreName} ` : ''}${kind}`;
  if (f.keyword) label += ` about ${f.keyword.name}`;
  if (f.year !== null) label += ` from ${f.year}`;
  if (f.minRating !== null) label += ` rated ${f.minRating}+`;
  if (providerName) label += ` on ${providerName}`;
  return label;
}
