// Shapes of the TMDB API responses this app uses (only the fields we read).

export type MediaType = 'movie' | 'tv';

interface TitleBase {
  id: number;
  overview: string;
  poster_path: string | null;
  vote_average: number;
}

export interface Movie extends TitleBase {
  title: string;
  original_title: string;
  release_date?: string;
}

export interface TvShow extends TitleBase {
  name: string;
  original_name: string;
  first_air_date?: string;
}

export type Title = Movie | TvShow;

export interface PagedResponse<T> {
  page: number;
  results: T[];
  total_pages: number;
  total_results: number;
}

export interface ApiWatchProvider {
  provider_id: number;
  provider_name: string;
  logo_path: string;
  display_priority?: number;
  display_priorities?: Record<string, number>;
}

/** /{type}/{id}/watch/providers — availability keyed by region code. */
export interface TitleWatchProvidersResponse {
  id: number;
  results: Record<
    string,
    {
      link?: string;
      flatrate?: ApiWatchProvider[];
      rent?: ApiWatchProvider[];
      buy?: ApiWatchProvider[];
    }
  >;
}

/** /watch/providers/{type} — every provider available in a region. */
export interface ProviderListResponse {
  results: ApiWatchProvider[];
}

export interface Video {
  key: string;
  name: string;
  site: string;
  type: string;
}

export interface VideosResponse {
  id: number;
  results: Video[];
}

/** A streaming service, normalized for the UI. */
export interface Provider {
  id: number;
  name: string;
  logo: string;
}
