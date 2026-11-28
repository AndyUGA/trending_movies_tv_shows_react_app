import { useEffect, useRef } from 'react';
import { Film, Loader2, Star } from 'lucide-react';
import Link from '@/components/Link';
import { detailPath, getMediaType, getReleaseYear, getTitleName, posterUrl, titleKey } from '@/lib/tmdb';
import type { Provider, Title } from '@/types/tmdb';

/** Poster that falls back to a neutral tile when TMDB has no image. */
export function Poster({ path, alt, className }: { path: string | null; alt: string; className?: string }) {
  const src = posterUrl(path);
  if (!src) {
    return (
      <div className={`flex items-center justify-center bg-white/5 text-white/25 ${className ?? ''}`}>
        <Film size={32} />
      </div>
    );
  }
  return <img src={src} alt={alt} loading="lazy" className={`object-cover ${className ?? ''}`} />;
}

interface TitleCardProps {
  item: Title;
  providers?: Provider[];
  /** Only show these providers' badges (empty = show any). */
  highlightIds?: number[];
  /** Label the card "Movie" / "TV" (useful in mixed lists like search). */
  showType?: boolean;
}

export function TitleCard({ item, providers = [], highlightIds = [], showType }: TitleCardProps) {
  const title = getTitleName(item);
  const year = getReleaseYear(item);
  const badges = providers
    .filter((p) => highlightIds.length === 0 || highlightIds.includes(p.id))
    .slice(0, 3);

  return (
    <Link
      to={detailPath(item)}
      className="group block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#01b4e4]"
    >
      <div className="relative overflow-hidden rounded-xl shadow-md">
        <Poster
          path={item.poster_path}
          alt={title}
          className="w-full aspect-[2/3] transition-transform duration-300 group-hover:scale-105"
        />
        {item.vote_average > 0 && (
          <div className="absolute top-2 left-2 flex items-center gap-1 bg-black/70 backdrop-blur-sm rounded-full px-2 py-0.5">
            <Star size={11} className="text-yellow-400 fill-yellow-400" />
            <span className="text-white text-xs font-bold">{item.vote_average.toFixed(1)}</span>
          </div>
        )}
        {badges.length > 0 && (
          <div className="absolute top-2 right-2 flex gap-1">
            {badges.map((p) => (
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
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 hidden [@media(hover:hover)]:flex items-end p-3">
          <span className="text-white text-xs leading-relaxed line-clamp-3">{item.overview}</span>
        </div>
      </div>
      <div className="mt-2 px-0.5">
        <p className="text-white text-sm font-semibold line-clamp-2 leading-snug">{title}</p>
        <p className="text-white/40 text-xs mt-0.5">
          {showType && (getMediaType(item) === 'movie' ? 'Movie' : 'TV')}
          {showType && year && ' · '}
          {year}
        </p>
      </div>
    </Link>
  );
}

interface TitleGridProps {
  items: Title[];
  titleProviders: Record<string, Provider[]>;
  highlightIds?: number[];
  showType?: boolean;
}

export function TitleGrid({ items, titleProviders, highlightIds, showType }: TitleGridProps) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 md:gap-5">
      {items.map((item) => (
        <TitleCard
          key={titleKey(item)}
          item={item}
          providers={titleProviders[titleKey(item)]}
          highlightIds={highlightIds}
          showType={showType}
        />
      ))}
    </div>
  );
}

/** Calls `onLoadMore` when scrolled near the bottom, and shows a spinner while loading. */
export function LoadMore({
  onLoadMore,
  active,
  loading,
}: {
  onLoadMore: () => void;
  active: boolean;
  loading: boolean;
}) {
  const sentinelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!active || loading) return;
    const node = sentinelRef.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) onLoadMore();
      },
      { rootMargin: '400px' }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [active, loading, onLoadMore]);

  return (
    <>
      <div ref={sentinelRef} className="h-1" />
      {loading && (
        <div className="flex items-center justify-center py-8">
          <Loader2 className="h-8 w-8 animate-spin text-[#01b4e4]" />
        </div>
      )}
    </>
  );
}

export function PageSpinner() {
  return (
    <div className="flex items-center justify-center h-[60vh]">
      <Loader2 className="h-14 w-14 animate-spin text-[#01b4e4]" />
    </div>
  );
}
