import axios from 'axios';

const apiKey = import.meta.env.VITE_MOVIE_DB_API_KEY;

export const WATCH_REGION = 'US';
export const IMAGE_BASE = 'https://image.tmdb.org/t/p';

const tmdb = axios.create({
  baseURL: 'https://api.themoviedb.org/3',
  params: { api_key: apiKey },
});

/**
 * Fetch one page of titles.
 * - No providers selected: today's trending titles.
 * - Providers selected: popular titles streaming on ANY of them (OR, via "|").
 */
export async function fetchTitlesPage(type, page, providerIds = []) {
  if (providerIds.length === 0) {
    const { data } = await tmdb.get(`/trending/${type}/day`, { params: { page } });
    return data;
  }
  const { data } = await tmdb.get(`/discover/${type}`, {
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
export async function fetchTitleProviders(type, id) {
  const { data } = await tmdb.get(`/${type}/${id}/watch/providers`);
  const flatrate = data.results?.[WATCH_REGION]?.flatrate ?? [];
  return flatrate.map((p) => ({
    id: p.provider_id,
    name: p.provider_name,
    logo: `${IMAGE_BASE}/w92${p.logo_path}`,
  }));
}

export async function fetchTrailerKey(id) {
  const { data } = await tmdb.get(`/movie/${id}/videos`);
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

function isExcludedProvider(name = '') {
  const normalized = name.trim().toLowerCase();
  return EXCLUDED_PROVIDER_NAMES.has(normalized) || normalized.startsWith('justwatch');
}

/**
 * The most prominent streaming services in the region, merged across movies
 * and TV, ordered by TMDB's display priority.
 */
export async function fetchTopProviders(limit = 14) {
  const lists = await Promise.all(
    ['movie', 'tv'].map((type) =>
      tmdb
        .get(`/watch/providers/${type}`, { params: { watch_region: WATCH_REGION } })
        .then((r) => r.data.results)
    )
  );
  const byId = new Map();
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
  return [...byId.values()].sort((a, b) => a.priority - b.priority).slice(0, limit);
}
