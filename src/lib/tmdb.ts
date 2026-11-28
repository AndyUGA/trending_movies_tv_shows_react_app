import axios from 'axios';
import type {
  ApiWatchProvider,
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

/**
 * Fetch one page of titles.
 * - No providers selected: today's trending titles.
 * - Providers selected: popular titles streaming on ANY of them (OR, via "|").
 */
export async function fetchTitlesPage(
  type: MediaType,
  page: number,
  providerIds: number[] = []
): Promise<PagedResponse<Title>> {
  if (providerIds.length === 0) {
    const { data } = await tmdb.get<PagedResponse<Title>>(`/trending/${type}/day`, {
      params: { page },
    });
    return data;
  }
  const { data } = await tmdb.get<PagedResponse<Title>>(`/discover/${type}`, {
    params: {
      page,
      sort_by: 'popularity.desc',
      watch_region: WATCH_REGION,
      with_watch_providers: providerIds.join('|'),
      with_watch_monetization_types: 'flatrate',
    },
  });
  return data;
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
  const { data } = await tmdb.get<TitleDetail>(`/${type}/${id}`, {
    params: { append_to_response: 'credits,videos,similar,recommendations,watch/providers' },
  });
  return data;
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
