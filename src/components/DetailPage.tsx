import { useEffect } from 'react';
import { ExternalLink, Play, Star, User } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { ExternalLinks, Keywords, PhotoGallery, Reviews } from '@/components/DetailExtras';
import { PageSpinner, TitleCard } from '@/components/TitleGrid';
import { Poster } from '@/components/TitleGrid';
import { useTitleDetail } from '@/hooks/useTitleDetail';
import { goBack } from '@/lib/router';
import {
  WATCH_REGION,
  getCertification,
  getKeywords,
  getReleaseYear,
  getTitleName,
  imageUrl,
  pickTrailer,
  titleKey,
  toProviders,
} from '@/lib/tmdb';
import type { Keyword, MediaType, Provider, TitleDetail } from '@/types/tmdb';

interface DetailPageProps {
  type: MediaType;
  id: number;
  /** The provider picked in the header, highlighted under "Where to watch". */
  highlightIds: number[];
  /** Browse other titles of this type with the keyword. */
  onKeywordSelect: (type: MediaType, keyword: Keyword) => void;
}

function formatRuntime(minutes: number | null | undefined): string {
  if (!minutes) return '';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h ? `${h}h${m ? ` ${m}m` : ''}` : `${m}m`;
}

function metaLine(detail: TitleDetail): string[] {
  const parts = [getReleaseYear(detail)];
  if ('runtime' in detail) {
    parts.push(formatRuntime(detail.runtime));
  } else {
    const n = detail.number_of_seasons;
    if (n) parts.push(`${n} season${n === 1 ? '' : 's'}`);
  }
  return parts.filter(Boolean);
}

function creators(detail: TitleDetail): { label: string; names: string[] } | null {
  if ('created_by' in detail) {
    const names = detail.created_by.map((c) => c.name);
    return names.length ? { label: 'Created by', names } : null;
  }
  const names = (detail.credits?.crew ?? []).filter((c) => c.job === 'Director').map((c) => c.name);
  return names.length ? { label: names.length > 1 ? 'Directors' : 'Director', names } : null;
}

/** Horizontally scrolling row; swipes on phones, scrollbar-free. */
function Row({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="text-white font-semibold text-lg mb-3 px-4 sm:px-6 max-w-7xl mx-auto">{title}</h2>
      <div className="max-w-7xl mx-auto">
        <div className="flex gap-3 sm:gap-4 overflow-x-auto snap-x snap-mandatory scroll-px-4 sm:scroll-px-6 px-4 sm:px-6 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {children}
        </div>
      </div>
    </section>
  );
}

function ProviderList({ label, providers, highlightIds }: { label: string; providers: Provider[]; highlightIds: number[] }) {
  if (providers.length === 0) return null;
  return (
    <div>
      <p className="text-white/40 text-xs mb-2">{label}</p>
      <div className="flex flex-wrap gap-2">
        {providers.map((p) => (
          <span
            key={p.id}
            className={`flex items-center gap-2 h-10 pl-1 pr-3 rounded-full border text-sm text-white/85 ${
              highlightIds.includes(p.id) ? 'border-[#01b4e4] bg-[#01b4e4]/15' : 'border-white/10 bg-white/5'
            }`}
          >
            <img src={p.logo} alt="" className="h-8 w-8 rounded-full" />
            {p.name}
          </span>
        ))}
      </div>
    </div>
  );
}

function WhereToWatch({ detail, highlightIds }: { detail: TitleDetail; highlightIds: number[] }) {
  const region = detail['watch/providers']?.results?.[WATCH_REGION];
  const stream = toProviders(region?.flatrate);
  const streamIds = new Set(stream.map((p) => p.id));
  const seen = new Set<number>();
  const rentBuy = toProviders([...(region?.rent ?? []), ...(region?.buy ?? [])]).filter((p) => {
    if (streamIds.has(p.id) || seen.has(p.id)) return false;
    seen.add(p.id);
    return true;
  });

  return (
    <section className="flex flex-col gap-4 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
      <h2 className="text-white font-semibold">Where to watch</h2>
      {stream.length === 0 && rentBuy.length === 0 ? (
        <p className="text-white/50 text-sm">Not available to stream in the US right now.</p>
      ) : (
        <>
          <ProviderList label="Stream" providers={stream} highlightIds={highlightIds} />
          <ProviderList label="Rent or buy" providers={rentBuy} highlightIds={highlightIds} />
        </>
      )}
      {region?.link && (
        <a
          href={region.link}
          target="_blank"
          rel="noreferrer"
          className="flex items-center gap-1 text-xs text-white/40 hover:text-white/70 self-start"
        >
          Availability from JustWatch <ExternalLink size={12} />
        </a>
      )}
    </section>
  );
}

function TrailerButton({ videoKey, title }: { videoKey: string; title: string }) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <button
          type="button"
          className="flex items-center justify-center gap-2 h-11 px-5 rounded-full bg-[#01b4e4] text-white text-sm font-semibold shadow-md hover:bg-[#01a3cf] active:scale-[0.98] transition cursor-pointer w-full sm:w-auto"
        >
          <Play size={16} className="fill-white" />
          Play trailer
        </button>
      </DialogTrigger>
      <DialogContent className="bg-black border-white/10 p-0 overflow-hidden max-w-[calc(100%-1rem)] sm:max-w-3xl rounded-2xl">
        <DialogTitle className="sr-only">{title} trailer</DialogTitle>
        <div className="aspect-video w-full">
          <iframe
            className="w-full h-full"
            src={`https://www.youtube.com/embed/${videoKey}?autoplay=1&playsinline=1`}
            allow="autoplay; encrypted-media; picture-in-picture"
            allowFullScreen
            title={`${title} trailer`}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default function DetailPage({ type, id, highlightIds, onKeywordSelect }: DetailPageProps) {
  const state = useTitleDetail(type, id);
  const detail = state.status === 'ready' ? state.detail : null;
  const title = detail ? getTitleName(detail) : '';

  useEffect(() => {
    if (!title) return;
    const previous = document.title;
    document.title = `${title} · Trending Now`;
    return () => {
      document.title = previous;
    };
  }, [title]);

  if (state.status === 'loading') return <PageSpinner />;
  if (!detail) {
    return (
      <div className="flex flex-col items-center justify-center h-[60vh] gap-3 text-center px-4">
        <p className="text-white/70 text-sm">Couldn&apos;t load this title.</p>
        <button type="button" onClick={goBack} className="text-[#01b4e4] text-sm font-semibold hover:underline cursor-pointer">
          Go back
        </button>
      </div>
    );
  }

  const localizedTitle = 'title' in detail ? detail.title : detail.name;
  const trailer = pickTrailer(detail.videos?.results);
  const cast = (detail.credits?.cast ?? []).slice(0, 20);
  const madeBy = creators(detail);
  const recs = detail.recommendations?.results ?? [];
  const more = (recs.length > 0 ? recs : (detail.similar?.results ?? [])).filter((t) => t.poster_path).slice(0, 20);
  const backdrop = imageUrl(detail.backdrop_path, 'w1280');
  const certification = getCertification(detail);
  const backdrops = detail.images?.backdrops ?? [];

  return (
    <article className="pb-12">
      {/* Backdrop */}
      <div className="relative w-full aspect-video sm:aspect-[21/9] max-h-[65vh] overflow-hidden bg-[#032541]">
        {backdrop && <img src={backdrop} alt="" className="h-full w-full object-cover object-top" />}
        <div className="absolute inset-0 bg-gradient-to-t from-[#0a1628] via-[#0a1628]/40 to-transparent" />
      </div>

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 -mt-20 sm:-mt-32 md:-mt-40 grid grid-cols-[7rem_1fr] sm:grid-cols-[11rem_1fr] md:grid-cols-[15rem_1fr] gap-x-4 sm:gap-x-8 gap-y-5">
        <Poster
          path={detail.poster_path}
          alt={title}
          className="w-full aspect-[2/3] rounded-xl shadow-2xl ring-1 ring-white/10 md:row-span-2 self-start"
        />

        <header className="self-end md:self-start md:pt-44 min-w-0">
          <h1 className="text-white font-bold text-2xl sm:text-4xl leading-tight break-words">{title}</h1>
          {localizedTitle !== title && <p className="text-white/50 text-sm mt-1">{localizedTitle}</p>}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-2 text-sm text-white/60">
            {detail.vote_average > 0 && (
              <span className="flex items-center gap-1 text-white">
                <Star size={14} className="text-yellow-400 fill-yellow-400" />
                {detail.vote_average.toFixed(1)}
              </span>
            )}
            {certification && (
              <span className="rounded border border-white/40 px-1.5 text-xs font-semibold text-white/80">
                {certification}
              </span>
            )}
            {metaLine(detail).map((part) => (
              <span key={part}>{part}</span>
            ))}
            <span className="rounded border border-white/20 px-1.5 text-xs">{type === 'movie' ? 'Movie' : 'TV'}</span>
          </div>
        </header>

        <div className="col-span-2 md:col-span-1 md:col-start-2 flex flex-col gap-5 min-w-0">
          {detail.genres.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {detail.genres.map((g) => (
                <span key={g.id} className="rounded-full bg-white/10 px-3 py-1 text-xs text-white/80">
                  {g.name}
                </span>
              ))}
            </div>
          )}

          {trailer && <TrailerButton videoKey={trailer.key} title={title} />}

          <div className="flex flex-col gap-2">
            {detail.tagline && <p className="text-white/50 italic text-sm">{detail.tagline}</p>}
            {detail.overview && <p className="text-white/80 leading-relaxed">{detail.overview}</p>}
            {madeBy && (
              <p className="text-sm text-white/60">
                <span className="text-white/40">{madeBy.label}: </span>
                {madeBy.names.join(', ')}
              </p>
            )}
          </div>

          <WhereToWatch detail={detail} highlightIds={highlightIds} />

          <ExternalLinks type={type} id={id} ids={detail.external_ids} homepage={detail.homepage} />
          <Keywords keywords={getKeywords(detail)} onSelect={(k) => onKeywordSelect(type, k)} />
        </div>
      </div>

      {cast.length > 0 && (
        <Row title="Cast">
          {cast.map((person) => {
            const photo = imageUrl(person.profile_path, 'w185');
            return (
              <div key={`${person.id}-${person.character}`} className="w-24 sm:w-28 shrink-0 snap-start">
                {photo ? (
                  <img src={photo} alt="" loading="lazy" className="w-full aspect-[2/3] rounded-xl object-cover bg-white/5" />
                ) : (
                  <div className="w-full aspect-[2/3] rounded-xl bg-white/5 flex items-center justify-center text-white/25">
                    <User size={28} />
                  </div>
                )}
                <p className="text-white text-xs font-semibold mt-2 line-clamp-2">{person.name}</p>
                <p className="text-white/40 text-xs line-clamp-2">{person.character}</p>
              </div>
            );
          })}
        </Row>
      )}

      {backdrops.length > 1 && (
        <Row title="Photos">
          <PhotoGallery backdrops={backdrops} title={title} />
        </Row>
      )}

      <Reviews type={type} id={id} reviews={detail.reviews} />

      {more.length > 0 && (
        <Row title="More like this">
          {more.map((item) => (
            <div key={titleKey(item)} className="w-32 sm:w-40 shrink-0 snap-start">
              <TitleCard item={item} />
            </div>
          ))}
        </Row>
      )}
    </article>
  );
}
