import axios from 'axios';
import { DEFAULT_FILTERS, isDefaultFilters, type TitleFilters } from '@/lib/filters';
import type {
  ApiWatchProvider,
  Genre,
  Keyword,
  MediaType,
  MultiSearchResult,
  PagedResponse,
  Provider,
  ProviderListResponse,
  Title,
  TitleDetail,
  TitleWatchProvidersResponse,
  Video,
} from '@/types/tmdb';

const apiKey = import.meta.env.VITE_MOVIE_DB_API_KEY;

export const WATCH_REGION = 'US';
export const IMAGE_BASE = 'https://image.tmdb.org/t/p';

const tmdb = axios.create({
  baseURL: 'https://api.themoviedb.org/3',
  params: { api_key: apiKey },
});

/** Display name for a movie or show (original-language title, as before). */
export function getTitleName(item: Title): string {
  return 'title' in item ? item.original_title : item.original_name;
}

/** Four-digit release year, or an empty string when TMDB has no date. */
export function getReleaseYear(item: Title): string {
  const date = 'title' in item ? item.release_date : item.first_air_date;
  return (date ?? '').slice(0, 4);
}

/** Movies have `title`, shows have `name`. */
export function getMediaType(item: Title): MediaType {
  return 'title' in item ? 'movie' : 'tv';
}

/** Stable key for a title; movie and show IDs can collide in mixed lists like search. */
export function titleKey(item: Title): string {
  return `${getMediaType(item)}-${item.id}`;
}

export function detailPath(item: Title): string {
  return `/${getMediaType(item)}/${item.id}`;
}

export function imageUrl(path: string | null | undefined, size = 'w500'): string | undefined {
  return path ? `${IMAGE_BASE}/${size}${path}` : undefined;
}

export const posterUrl = imageUrl;

/** TMDB discover query for the given filters and services. */
function discoverParams(type: MediaType, filters: TitleFilters, providerIds: number[]) {
  const dateField = type === 'movie' ? 'primary_release_date' : 'first_air_date';
  const sortBy: Record<TitleFilters['sort'], string> = {
    popular: 'popularity.desc',
    top_rated: 'vote_average.desc',
    newest: `${dateField}.desc`,
    revenue: 'revenue.desc',
  };
  const params: Record<string, string | number | boolean> = {
    sort_by: sortBy[filters.sort],
    include_adult: false,
  };

  if (providerIds.length > 0) {
    params.watch_region = WATCH_REGION;
    params.with_watch_providers = providerIds.join('|');
    params.with_watch_monetization_types = 'flatrate';
  }
  if (filters.genreId !== null) params.with_genres = filters.genreId;
  if (filters.year !== null) {
    params[type === 'movie' ? 'primary_release_year' : 'first_air_date_year'] = filters.year;
  }
  if (filters.minRating !== null) params['vote_average.gte'] = filters.minRating;
  if (filters.keyword) params.with_keywords = filters.keyword.id;

  // Without a vote floor, rating filters and sorts surface obscure titles with a
  // handful of 10/10 votes, and "newest" fills up with unreleased placeholders.
  if (filters.sort === 'top_rated') params['vote_count.gte'] = 300;
  else if (filters.minRating !== null) params['vote_count.gte'] = 50;
  else if (filters.sort === 'newest') params['vote_count.gte'] = 10;
  if (filters.sort === 'newest') params[`${dateField}.lte`] = new Date().toISOString().slice(0, 10);

  return params;
}

/**
 * Fetch one page of titles.
 * - No providers and no filters: today's trending titles.
 * - Otherwise: discover, filtered and sorted, streaming on ANY selected provider (OR, via "|").
 */
export async function fetchTitlesPage(
  type: MediaType,
  page: number,
  providerIds: number[] = [],
  filters: TitleFilters = DEFAULT_FILTERS
): Promise<PagedResponse<Title>> {
  if (providerIds.length === 0 && isDefaultFilters(filters)) {
    const { data } = await tmdb.get<PagedResponse<Title>>(`/trending/${type}/day`, {
      params: { page },
    });
    return data;
  }
  const { data } = await tmdb.get<PagedResponse<Title>>(`/discover/${type}`, {
    params: { page, ...discoverParams(type, filters, providerIds) },
  });
  return data;
}

/** Official genre list for movies or TV (the two differ). */
export async function fetchGenres(type: MediaType): Promise<Genre[]> {
  const { data } = await tmdb.get<{ genres: Genre[] }>(`/genre/${type}/list`);
  return data.genres;
}

export function toProviders(list: ApiWatchProvider[] = []): Provider[] {
  return list.map((p) => ({
    id: p.provider_id,
    name: p.provider_name,
    logo: `${IMAGE_BASE}/w92${p.logo_path}`,
  }));
}

/** All subscription (flatrate) providers a title streams on in the watch region. */
export async function fetchTitleProviders(type: MediaType, id: number): Promise<Provider[]> {
  const { data } = await tmdb.get<TitleWatchProvidersResponse>(`/${type}/${id}/watch/providers`);
  return toProviders(data.results?.[WATCH_REGION]?.flatrate);
}

/** Movies and shows matching a free-text query (people are dropped). */
export async function searchTitles(query: string, page: number): Promise<PagedResponse<Title>> {
  const { data } = await tmdb.get<PagedResponse<MultiSearchResult>>('/search/multi', {
    params: { query, page, include_adult: false },
  });
  const results = data.results.filter(
    (r): r is Title => !('media_type' in r && r.media_type === 'person')
  );
  return { ...data, results };
}

/** Everything the detail page shows, in one request. */
export async function fetchTitleDetail(type: MediaType, id: number): Promise<TitleDetail> {
  const extras = [
    'credits',
    'videos',
    'similar',
    'recommendations',
    'watch/providers',
    type === 'movie' ? 'release_dates' : 'content_ratings',
    'images',
    'keywords',
    'external_ids',
    'reviews',
  ];
  const { data } = await tmdb.get<TitleDetail>(`/${type}/${id}`, {
    params: {
      append_to_response: extras.join(','),
      // Photos with English text or no text at all (most backdrops have none).
      include_image_language: 'en,null',
    },
  });
  return data;
}

/** The title's age rating in the watch region, e.g. "PG-13" or "TV-MA". */
export function getCertification(detail: TitleDetail): string | null {
  if (!('runtime' in detail)) {
    const rating = detail.content_ratings?.results.find((r) => r.iso_3166_1 === WATCH_REGION)?.rating;
    return rating || null;
  }
  const releases =
    detail.release_dates?.results.find((r) => r.iso_3166_1 === WATCH_REGION)?.release_dates ?? [];
  const rated = releases.filter((r) => r.certification);
  // Prefer the theatrical release (type 3), then any rated release.
  return (rated.find((r) => r.type === 3) ?? rated[0])?.certification ?? null;
}

/** The title's keywords; movies and shows nest them under different fields. */
export function getKeywords(detail: TitleDetail): Keyword[] {
  if ('runtime' in detail) return detail.keywords?.keywords ?? [];
  return detail.keywords?.results ?? [];
}

/** Best YouTube video to show as "the trailer": official trailers first, then teasers. */
export function pickTrailer(videos: Video[] = []): Video | null {
  const youtube = videos.filter((v) => v.site === 'YouTube');
  return (
    youtube.find((v) => v.type === 'Trailer' && v.official) ??
    youtube.find((v) => v.type === 'Trailer') ??
    youtube.find((v) => v.type === 'Teaser') ??
    null
  );
}

// Services hidden from the picker (store-front, aggregator, and add-on channels).
const EXCLUDED_PROVIDER_NAMES = new Set(
  [
    'JustWatch TV Free',
    'JustWatch TV Store',
    'JustWatch TV Plus',
    'Apple TV Store',
    'fuboTV',
    'Crunchyroll',
    'MGM+ Amazon Channel',
  ].map((name) => name.toLowerCase())
);

function isExcludedProvider(name = ''): boolean {
  const normalized = name.trim().toLowerCase();
  return EXCLUDED_PROVIDER_NAMES.has(normalized) || normalized.startsWith('justwatch');
}

/**
 * The most prominent streaming services in the region, merged across movies
 * and TV, ordered by TMDB's display priority.
 */
export async function fetchTopProviders(limit = 14): Promise<Provider[]> {
  const types: MediaType[] = ['movie', 'tv'];
  const lists = await Promise.all(
    types.map((type) =>
      tmdb
        .get<ProviderListResponse>(`/watch/providers/${type}`, {
          params: { watch_region: WATCH_REGION },
        })
        .then((r) => r.data.results)
    )
  );

  const byId = new Map<number, Provider & { priority: number }>();
  for (const p of lists.flat()) {
    if (isExcludedProvider(p.provider_name)) continue;
    const priority = p.display_priorities?.[WATCH_REGION] ?? p.display_priority ?? 999;
    const existing = byId.get(p.provider_id);
    if (!existing || priority < existing.priority) {
      byId.set(p.provider_id, {
        id: p.provider_id,
        name: p.provider_name,
        logo: `${IMAGE_BASE}/w92${p.logo_path}`,
        priority,
      });
    }
  }
  return [...byId.values()]
    .sort((a, b) => a.priority - b.priority)
    .slice(0, limit)
    .map(({ id, name, logo }) => ({ id, name, logo }));
}
