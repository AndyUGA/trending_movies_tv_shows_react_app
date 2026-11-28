import axios from 'axios';
import type {
  MediaType,
  PagedResponse,
  Provider,
  ProviderListResponse,
  Title,
  TitleWatchProvidersResponse,
  VideosResponse,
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

export function posterUrl(path: string | null, size = 'w500'): string | undefined {
  return path ? `${IMAGE_BASE}/${size}${path}` : undefined;
}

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

/** All subscription (flatrate) providers a title streams on in the watch region. */
export async function fetchTitleProviders(type: MediaType, id: number): Promise<Provider[]> {
  const { data } = await tmdb.get<TitleWatchProvidersResponse>(`/${type}/${id}/watch/providers`);
  const flatrate = data.results?.[WATCH_REGION]?.flatrate ?? [];
  return flatrate.map((p) => ({
    id: p.provider_id,
    name: p.provider_name,
    logo: `${IMAGE_BASE}/w92${p.logo_path}`,
  }));
}

export async function fetchTrailerKey(id: number): Promise<string | null> {
  const { data } = await tmdb.get<VideosResponse>(`/movie/${id}/videos`);
  const trailer = data.results.find((v) => v.type === 'Trailer' && v.site === 'YouTube');
  return trailer?.key ?? null;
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
