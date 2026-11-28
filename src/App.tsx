import { useEffect, useMemo, useRef, useState } from 'react';
import './App.css';
import { Loader2, Tv, Clapperboard, Star } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import ProviderPicker from '@/components/ProviderPicker';
import { useTitles } from '@/hooks/useTitles';
import { useSelectedProvider } from '@/hooks/useSelectedProvider';
import { fetchTopProviders, getReleaseYear, getTitleName, posterUrl } from '@/lib/tmdb';
import type { MediaType, Provider } from '@/types/tmdb';

function App() {
  const [activeTab, setActiveTab] = useState<MediaType>('movie');
  const [topProviders, setTopProviders] = useState<Provider[]>([]);
  const [providersFailed, setProvidersFailed] = useState(false);
  const { selectedId, select, clear } = useSelectedProvider();

  useEffect(() => {
    fetchTopProviders()
      .then(setTopProviders)
      .catch((e) => {
        console.error('Failed to fetch provider list', e);
        setProvidersFailed(true);
      });
  }, []);

  const selected = useMemo(() => (selectedId === null ? [] : [selectedId]), [selectedId]);
  // Ignore a stored ID that isn't in the picker, so the filter always matches what's shown.
  const activeProviderIds = useMemo(
    () => selected.filter((id) => topProviders.some((p) => p.id === id)),
    [selected, topProviders]
  );
  // Until the picker list arrives, trust the stored selection so the first fetch is already filtered.
  const providersReady = topProviders.length > 0 || providersFailed;

  const { items, titleProviders, trailerKeys, loading, loadingMore, hasMore, loadMore } =
    useTitles(activeTab, providersReady ? activeProviderIds : selected);

  const sentinelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!hasMore || loading || loadingMore) return;
    const node = sentinelRef.current;
    if (!node) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) loadMore();
      },
      { rootMargin: '400px' }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [hasMore, loading, loadingMore, loadMore]);

  const selectedNames = topProviders
    .filter((p) => activeProviderIds.includes(p.id))
    .map((p) => p.name);
  const kindLabel = activeTab === 'movie' ? 'movies' : 'TV shows';
  const feedLabel =
    selectedNames.length > 0
      ? `Popular ${kindLabel} on ${selectedNames[0]}`
      : `Trending ${kindLabel} today`;

  return (
    <div className="min-h-screen bg-[#0a1628]">
      <header className="sticky top-0 z-50 bg-[#032541]/95 backdrop-blur-sm border-b border-white/10 shadow-lg">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-3 sm:pt-4 pb-3 flex flex-col gap-3">
          <div className="flex flex-row items-center justify-between sm:justify-start gap-3">
            <h1 className="text-white font-bold text-xl tracking-tight shrink-0">
              <span className="text-[#01b4e4]">Trending</span> Now
            </h1>

            <div className="flex bg-white/10 rounded-full p-1 gap-1">
              <button
                onClick={() => setActiveTab('movie')}
                className={`flex items-center gap-1.5 sm:gap-2 px-3.5 sm:px-5 py-2 rounded-full text-sm font-semibold transition-all duration-200 cursor-pointer ${
                  activeTab === 'movie'
                    ? 'bg-[#01b4e4] text-white shadow-md'
                    : 'text-white/70 hover:text-white hover:bg-white/10'
                }`}
              >
                <Clapperboard size={15} />
                Movies
              </button>
              <button
                onClick={() => setActiveTab('tv')}
                className={`flex items-center gap-1.5 sm:gap-2 px-3.5 sm:px-5 py-2 rounded-full text-sm font-semibold transition-all duration-200 cursor-pointer ${
                  activeTab === 'tv'
                    ? 'bg-[#01b4e4] text-white shadow-md'
                    : 'text-white/70 hover:text-white hover:bg-white/10'
                }`}
              >
                <Tv size={15} />
                <span className="sm:hidden">TV</span>
                <span className="hidden sm:inline">TV Shows</span>
              </button>
            </div>
          </div>

          <ProviderPicker
            providers={topProviders}
            selectedId={activeProviderIds[0] ?? null}
            onSelect={select}
          />
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-5 sm:py-8">
        <h2 className="text-white/80 text-sm font-semibold mb-4">{feedLabel}</h2>

        {loading ? (
          <div className="flex items-center justify-center h-[60vh]">
            <Loader2 className="h-14 w-14 animate-spin text-[#01b4e4]" />
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-[50vh] text-center gap-2">
            <p className="text-white/70 text-sm">No {kindLabel} found on {selectedNames[0] ?? 'this service'}.</p>
            <button
              type="button"
              onClick={clear}
              className="text-[#01b4e4] text-sm font-semibold hover:underline cursor-pointer"
            >
              Show all services
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 md:gap-5">
            {items.map((item) => {
              const title = getTitleName(item);
              const year = getReleaseYear(item);
              const providers = titleProviders[item.id] ?? [];
              const trailerKey = trailerKeys[item.id];

              return (
                <Dialog key={item.id}>
                  <DialogTrigger asChild>
                    <div className="movie-card group cursor-pointer">
                      <div className="relative overflow-hidden rounded-xl shadow-md">
                        <img
                          className="w-full aspect-[2/3] object-cover transition-transform duration-300 group-hover:scale-105"
                          alt={title}
                          src={posterUrl(item.poster_path)}
                        />
                        <div className="absolute top-2 left-2 flex items-center gap-1 bg-black/70 backdrop-blur-sm rounded-full px-2 py-0.5">
                          <Star size={11} className="text-yellow-400 fill-yellow-400" />
                          <span className="text-white text-xs font-bold">
                            {item.vote_average?.toFixed(1)}
                          </span>
                        </div>
                        {providers.length > 0 && (
                          <div className="absolute top-2 right-2 flex gap-1">
                            {providers
                              .filter(
                                (p) =>
                                  activeProviderIds.length === 0 ||
                                  activeProviderIds.includes(p.id)
                              )
                              .slice(0, 3)
                              .map((p) => (
                                <img
                                  key={p.id}
                                  src={p.logo}
                                  alt={p.name}
                                  title={p.name}
                                  className="h-6 w-6 rounded-md shadow ring-1 ring-black/40"
                                />
                              ))}
                          </div>
                        )}
                        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-end p-3">
                          <span className="text-white text-xs leading-relaxed line-clamp-3">
                            {item.overview}
                          </span>
                        </div>
                      </div>
                      <div className="mt-2 px-0.5">
                        <p className="text-white text-sm font-semibold line-clamp-2 leading-snug">
                          {title}
                        </p>
                        <p className="text-white/40 text-xs mt-0.5">{year}</p>
                      </div>
                    </div>
                  </DialogTrigger>

                  <DialogContent
                    className={`bg-[#0d1f35] border border-white/10 text-white p-0 overflow-hidden overflow-y-auto max-h-[90dvh] rounded-2xl ${trailerKey ? 'max-w-2xl' : 'max-w-lg'}`}
                  >
                    {trailerKey && (
                      <div className="relative w-full aspect-video">
                        <iframe
                          className="w-full h-full"
                          src={`https://www.youtube.com/embed/${trailerKey}`}
                          allow="autoplay; encrypted-media"
                          allowFullScreen
                          title={`${title} trailer`}
                        />
                      </div>
                    )}
                    <div className="flex flex-row">
                      {!trailerKey && (
                        <img
                          src={posterUrl(item.poster_path)}
                          alt={title}
                          className="w-28 sm:w-36 object-cover shrink-0"
                        />
                      )}
                      <div className="p-5 flex flex-col gap-3 min-w-0">
                        <DialogHeader>
                          <DialogTitle className="text-white text-lg font-bold leading-tight">
                            {title}
                          </DialogTitle>
                          <div className="flex items-center gap-3 text-xs text-white/50">
                            <span className="flex items-center gap-1">
                              <Star size={12} className="text-yellow-400 fill-yellow-400" />
                              {item.vote_average?.toFixed(1)}
                            </span>
                            <span>{year}</span>
                          </div>
                        </DialogHeader>
                        <DialogDescription className="text-white/75 text-sm leading-relaxed">
                          {item.overview}
                        </DialogDescription>
                        {providers.length > 0 && (
                          <div className="mt-auto pt-3 border-t border-white/10">
                            <p className="text-white/40 text-xs mb-2">Available on</p>
                            <div className="flex flex-wrap gap-2">
                              {providers.map((p) => (
                                <img
                                  key={p.id}
                                  src={p.logo}
                                  alt={p.name}
                                  title={p.name}
                                  className={`h-8 w-8 rounded-lg ${
                                    activeProviderIds.includes(p.id)
                                      ? 'ring-2 ring-[#01b4e4]'
                                      : ''
                                  }`}
                                />
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </DialogContent>
                </Dialog>
              );
            })}
          </div>
        )}

        <div ref={sentinelRef} className="h-1" />

        {loadingMore && (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-8 w-8 animate-spin text-[#01b4e4]" />
          </div>
        )}
      </main>
    </div>
  );
}

export default App;
