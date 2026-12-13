// Shapes of the TMDB API responses this app uses (only the fields we read).

export type MediaType = 'movie' | 'tv';

interface TitleBase {
  id: number;
  overview: string;
  poster_path: string | null;
  vote_average: number;
  media_type?: MediaType;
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
  official?: boolean;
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

/** /search/multi also returns people; we only keep movies and shows. */
export type MultiSearchResult = Title | { id: number; media_type: 'person' };

export interface Genre {
  id: number;
  name: string;
}

export interface CastMember {
  id: number;
  name: string;
  character: string;
  profile_path: string | null;
}

export interface CrewMember {
  id: number;
  name: string;
  job: string;
}

export interface Keyword {
  id: number;
  name: string;
}

export interface ImageInfo {
  file_path: string;
  width: number;
  height: number;
  aspect_ratio: number;
  iso_639_1: string | null;
}

export interface ExternalIds {
  imdb_id?: string | null;
  wikidata_id?: string | null;
  facebook_id?: string | null;
  instagram_id?: string | null;
  twitter_id?: string | null;
}

export interface Review {
  id: string;
  author: string;
  author_details: {
    name: string;
    username: string;
    avatar_path: string | null;
    rating: number | null;
  };
  content: string;
  created_at: string;
  url: string;
}

/**
 * Fields added by append_to_response=credits,videos,similar,recommendations,
 * watch/providers,images,keywords,external_ids,reviews.
 */
interface DetailExtras {
  backdrop_path: string | null;
  tagline?: string;
  homepage?: string | null;
  genres: Genre[];
  credits?: { cast: CastMember[]; crew: CrewMember[] };
  videos?: { results: Video[] };
  similar?: PagedResponse<Title>;
  recommendations?: PagedResponse<Title>;
  'watch/providers'?: { results: TitleWatchProvidersResponse['results'] };
  images?: { backdrops: ImageInfo[]; posters: ImageInfo[]; logos: ImageInfo[] };
  external_ids?: ExternalIds;
  reviews?: PagedResponse<Review>;
}

export interface MovieDetail extends Movie, DetailExtras {
  runtime: number | null;
  /** Movies list keywords under `keywords`. */
  keywords?: { keywords: Keyword[] };
  /** Age certifications per country and release type (3 = theatrical). */
  release_dates?: {
    results: {
      iso_3166_1: string;
      release_dates: { certification: string; type: number; release_date: string }[];
    }[];
  };
}

export interface TvDetail extends TvShow, DetailExtras {
  number_of_seasons: number;
  episode_run_time: number[];
  created_by: { id: number; name: string }[];
  /** Shows list keywords under `results`. */
  keywords?: { results: Keyword[] };
  content_ratings?: { results: { iso_3166_1: string; rating: string }[] };
}

export type TitleDetail = MovieDetail | TvDetail;
