import { useEffect, useState } from 'react';
import { fetchTitleDetail } from '@/lib/tmdb';
import type { MediaType, TitleDetail } from '@/types/tmdb';

type State =
  | { status: 'loading'; key: string }
  | { status: 'error'; key: string }
  | { status: 'ready'; key: string; detail: TitleDetail };

export function useTitleDetail(type: MediaType, id: number) {
  const key = `${type}-${id}`;
  const [state, setState] = useState<State>({ status: 'loading', key });

  useEffect(() => {
    let cancelled = false;
    setState({ status: 'loading', key });
    fetchTitleDetail(type, id)
      .then((detail) => !cancelled && setState({ status: 'ready', key, detail }))
      .catch((e) => {
        console.error(`Failed to fetch details for ${key}`, e);
        if (!cancelled) setState({ status: 'error', key });
      });
    return () => {
      cancelled = true;
    };
  }, [type, id, key]);

  // Don't flash the previous title's data while the next one loads.
  return state.key === key ? state : ({ status: 'loading', key } as const);
}
