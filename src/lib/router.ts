import { useMemo, useSyncExternalStore } from 'react';
import type { MediaType } from '@/types/tmdb';

/**
 * A tiny hash router (#/, #/search?q=..., #/movie/123, #/tv/456). Hash URLs work on
 * any static host with no server rewrites, and the phone's back gesture just works.
 */
export type Route =
  | { name: 'home' }
  | { name: 'search'; query: string }
  | { name: 'detail'; type: MediaType; id: number };

export function parseRoute(hash: string): Route {
  const [path, search = ''] = hash.replace(/^#/, '').split('?');
  if (path === '/search') {
    return { name: 'search', query: new URLSearchParams(search).get('q') ?? '' };
  }
  const match = /^\/(movie|tv)\/(\d+)$/.exec(path);
  if (match) return { name: 'detail', type: match[1] as MediaType, id: Number(match[2]) };
  return { name: 'home' };
}

export function searchPath(query: string): string {
  const q = query.trim();
  return q ? `/search?q=${encodeURIComponent(q)}` : '/search';
}

// History entries the app pushed itself, so "back" can stay inside the app.
const IN_APP = { inApp: true };

export function navigate(path: string, { replace = false } = {}) {
  const url = `#${path}`;
  if (url === window.location.hash) return;
  if (replace) window.history.replaceState(window.history.state, '', url);
  else window.history.pushState(IN_APP, '', url);
  window.dispatchEvent(new HashChangeEvent('hashchange'));
}

/** Go back if we got here from inside the app; otherwise (deep link) go home. */
export function goBack() {
  if ((window.history.state as typeof IN_APP | null)?.inApp) window.history.back();
  else navigate('/', { replace: true });
}

function subscribe(onChange: () => void) {
  window.addEventListener('hashchange', onChange);
  window.addEventListener('popstate', onChange);
  return () => {
    window.removeEventListener('hashchange', onChange);
    window.removeEventListener('popstate', onChange);
  };
}

const getHash = () => window.location.hash;

export function useRoute(): { route: Route; hash: string } {
  const hash = useSyncExternalStore(subscribe, getHash);
  const route = useMemo(() => parseRoute(hash), [hash]);
  return { route, hash };
}
