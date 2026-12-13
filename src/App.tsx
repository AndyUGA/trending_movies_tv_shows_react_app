import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import './App.css';
import { ArrowLeft, Clapperboard, Search, Tv } from 'lucide-react';
import DetailPage from '@/components/DetailPage';
import FilterBar from '@/components/FilterBar';
import Link from '@/components/Link';
import ProviderPicker from '@/components/ProviderPicker';
import SearchBar from '@/components/SearchBar';
import { LoadMore, PageSpinner, TitleGrid } from '@/components/TitleGrid';
import { useGenres } from '@/hooks/useGenres';
import { useSearch, useTitles } from '@/hooks/useTitles';
import { useSelectedProvider } from '@/hooks/useSelectedProvider';
import { DEFAULT_FILTERS, describeFeed, isDefaultFilters, type TitleFilters } from '@/lib/filters';
import { goBack, navigate, useRoute, type Route } from '@/lib/router';
import { fetchTopProviders } from '@/lib/tmdb';
import type { Keyword, MediaType, Provider } from '@/types/tmdb';

const iconButton =
  'flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white/80 hover:bg-white/10 cursor-pointer';

function Logo() {
  return (
    <Link to="/" className="text-white font-bold text-xl tracking-tight shrink-0">
      <span className="text-[#01b4e4]">Trending</span> Now
    </Link>
  );
}

function TypeTabs({ value, onChange }: { value: MediaType; onChange: (t: MediaType) => void }) {
  const tab = (active: boolean) =>
    `flex items-center gap-1.5 sm:gap-2 px-3.5 sm:px-5 py-2 rounded-full text-sm font-semibold transition-all duration-200 cursor-pointer ${
      active ? 'bg-[#01b4e4] text-white shadow-md' : 'text-white/70 hover:text-white hover:bg-white/10'
    }`;
  return (
    <div className="flex bg-white/10 rounded-full p-1 gap-1">
      <button onClick={() => onChange('movie')} className={tab(value === 'movie')}>
        <Clapperboard size={15} />
        Movies
      </button>
      <button onClick={() => onChange('tv')} className={tab(value === 'tv')}>
        <Tv size={15} />
        <span className="sm:hidden">TV</span>
        <span className="hidden sm:inline">TV Shows</span>
      </button>
    </div>
  );
}

function SearchResults({ query }: { query: string }) {
  const { items, titleProviders, loading, loadingMore, hasMore, loadMore } = useSearch(query);
  const q = query.trim();

  if (!q) {
    return (
      <div className="flex flex-col items-center justify-center h-[50vh] text-center gap-2 text-white/50">
        <Search size={36} className="text-white/20" />
        <p className="text-sm">Find any movie or TV show and see where to watch it.</p>
      </div>
    );
  }
  if (loading) return <PageSpinner />;
  if (items.length === 0) {
    return <p className="text-white/70 text-sm text-center mt-[20vh]">No results for &ldquo;{q}&rdquo;.</p>;
  }
  return (
    <>
      <h2 className="text-white/80 text-sm font-semibold mb-4">Results for &ldquo;{q}&rdquo;</h2>
      <TitleGrid items={items} titleProviders={titleProviders} showType />
      <LoadMore onLoadMore={loadMore} active={hasMore} loading={loadingMore} />
    </>
  );
}

function App() {
  const { route, hash } = useRoute();
  const [activeTab, setActiveTab] = useState<MediaType>('movie');
  const [topProviders, setTopProviders] = useState<Provider[]>([]);
  const [providersFailed, setProvidersFailed] = useState(false);
  const { selectedId, select, clear } = useSelectedProvider();
  // Each tab keeps its own filters: movie and TV genres are different lists.
  const [filtersByType, setFiltersByType] = useState<Record<MediaType, TitleFilters>>({
    movie: DEFAULT_FILTERS,
    tv: DEFAULT_FILTERS,
  });
  const filters = filtersByType[activeTab];
  const setFilters = (next: TitleFilters) =>
    setFiltersByType((prev) => ({ ...prev, [activeTab]: next }));
  const clearFilters = () => setFilters(DEFAULT_FILTERS);
  const genres = useGenres(activeTab);

  // The list page (home or search) stays mounted under a detail page, so going
  // back lands exactly where you were in the infinite scroll.
  const [browse, setBrowse] = useState<Route>(route.name === 'detail' ? { name: 'home' } : route);
  if (route.name !== 'detail' && route !== browse) setBrowse(route);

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

  const { items, titleProviders, loading, loadingMore, hasMore, loadMore } = useTitles(
    activeTab,
    providersReady ? activeProviderIds : selected,
    filters
  );

  // Remember each view's scroll position and restore it when you come back.
  const scrollPositions = useRef<Record<string, number>>({});
  const viewKey = route.name === 'detail' ? `detail:${hash}` : route.name;
  const currentView = useRef(viewKey);
  useEffect(() => {
    window.history.scrollRestoration = 'manual';
    const save = () => {
      scrollPositions.current[currentView.current] = window.scrollY;
    };
    window.addEventListener('scroll', save, { passive: true });
    return () => window.removeEventListener('scroll', save);
  }, []);
  useLayoutEffect(() => {
    currentView.current = viewKey;
    const y = viewKey.startsWith('detail:') ? 0 : (scrollPositions.current[viewKey] ?? 0);
    window.scrollTo(0, y);
  }, [viewKey]);

  const selectedNames = topProviders
    .filter((p) => activeProviderIds.includes(p.id))
    .map((p) => p.name);
  const kindLabel = activeTab === 'movie' ? 'movies' : 'TV shows';
  const filtered = !isDefaultFilters(filters);
  const trending = !filtered && activeProviderIds.length === 0;
  const feedLabel = describeFeed(activeTab, filters, {
    genreName: genres.find((g) => g.id === filters.genreId)?.name,
    providerName: selectedNames[0],
  });

  const openSearch = () => navigate('/search');

  // A keyword tag on a detail page opens the home feed filtered to that keyword,
  // on the same tab, from the top.
  const browseKeyword = (type: MediaType, keyword: Keyword) => {
    setActiveTab(type);
    setFiltersByType((prev) => ({ ...prev, [type]: { ...DEFAULT_FILTERS, keyword } }));
    scrollPositions.current.home = 0;
    navigate('/');
  };

  return (
    <div className="min-h-screen bg-[#0a1628]">
      <header className="sticky top-0 z-50 bg-[#032541]/95 backdrop-blur-sm border-b border-white/10 shadow-lg">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-col gap-3">
          {route.name === 'search' ? (
            <div className="max-w-2xl w-full">
              <SearchBar query={route.query} />
            </div>
          ) : route.name === 'detail' ? (
            <div className="flex items-center gap-2">
              <button type="button" onClick={goBack} aria-label="Back" className={`${iconButton} -ml-2`}>
                <ArrowLeft size={20} />
              </button>
              <Logo />
              <button type="button" onClick={openSearch} aria-label="Search" className={`${iconButton} ml-auto -mr-2`}>
                <Search size={20} />
              </button>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between sm:justify-start gap-3">
                <Logo />
                <TypeTabs value={activeTab} onChange={setActiveTab} />
                <button
                  type="button"
                  onClick={openSearch}
                  aria-label="Search"
                  className={`${iconButton} sm:hidden -mr-2`}
                >
                  <Search size={20} />
                </button>
                <button
                  type="button"
                  onClick={openSearch}
                  className="hidden sm:flex items-center gap-2 ml-auto h-10 w-64 px-3.5 rounded-full bg-white/10 border border-white/10 text-sm text-white/50 hover:bg-white/15 cursor-pointer"
                >
                  <Search size={16} />
                  Search movies and TV shows
                </button>
              </div>
              <ProviderPicker
                providers={topProviders}
                selectedId={activeProviderIds[0] ?? null}
                onSelect={select}
              />
            </>
          )}
        </div>
      </header>

      {route.name === 'detail' && (
        <DetailPage
          key={hash}
          type={route.type}
          id={route.id}
          highlightIds={activeProviderIds}
          onKeywordSelect={browseKeyword}
        />
      )}

      <main
        hidden={route.name === 'detail' || browse.name !== 'home'}
        className="max-w-7xl mx-auto px-4 sm:px-6 py-5 sm:py-8"
      >
        <div className="flex flex-col gap-3 mb-4">
          <FilterBar
            type={activeTab}
            filters={filters}
            genres={genres}
            trending={trending}
            onChange={setFilters}
          />
          <h2 className="text-white/80 text-sm font-semibold">{feedLabel}</h2>
        </div>
        {loading ? (
          <PageSpinner />
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-[50vh] text-center gap-2">
            <p className="text-white/70 text-sm">
              {filtered
                ? `No ${kindLabel} match these filters${selectedNames[0] ? ` on ${selectedNames[0]}` : ''}.`
                : `No ${kindLabel} found on ${selectedNames[0] ?? 'this service'}.`}
            </p>
            <div className="flex gap-4">
              {filtered && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="text-[#01b4e4] text-sm font-semibold hover:underline cursor-pointer"
                >
                  Clear filters
                </button>
              )}
              {selectedNames.length > 0 && (
                <button
                  type="button"
                  onClick={clear}
                  className="text-[#01b4e4] text-sm font-semibold hover:underline cursor-pointer"
                >
                  Show all services
                </button>
              )}
            </div>
          </div>
        ) : (
          <TitleGrid items={items} titleProviders={titleProviders} highlightIds={activeProviderIds} />
        )}
        <LoadMore onLoadMore={loadMore} active={hasMore && !loading} loading={loadingMore} />
      </main>

      {browse.name === 'search' && (
        <main hidden={route.name === 'detail'} className="max-w-7xl mx-auto px-4 sm:px-6 py-5 sm:py-8">
          <SearchResults query={browse.query} />
        </main>
      )}
    </div>
  );
}

export default App;
