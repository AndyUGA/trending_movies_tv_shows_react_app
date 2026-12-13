import { useState, type KeyboardEvent } from 'react';
import { ChevronLeft, ChevronRight, ExternalLink, Hash, Star } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { imageUrl } from '@/lib/tmdb';
import type { ExternalIds, ImageInfo, Keyword, MediaType, PagedResponse, Review } from '@/types/tmdb';

const sectionTitle = 'text-white font-semibold text-lg mb-3';

// ---------------------------------------------------------------------------
// External links

interface ExternalLinksProps {
  type: MediaType;
  id: number;
  ids?: ExternalIds;
  homepage?: string | null;
}

/** Official site, IMDb, TMDB and social accounts, when TMDB knows them. */
export function ExternalLinks({ type, id, ids, homepage }: ExternalLinksProps) {
  const links: { label: string; href: string }[] = [];
  if (homepage) links.push({ label: 'Official site', href: homepage });
  if (ids?.imdb_id) links.push({ label: 'IMDb', href: `https://www.imdb.com/title/${ids.imdb_id}/` });
  links.push({ label: 'TMDB', href: `https://www.themoviedb.org/${type}/${id}` });
  if (ids?.instagram_id) links.push({ label: 'Instagram', href: `https://www.instagram.com/${ids.instagram_id}/` });
  if (ids?.twitter_id) links.push({ label: 'X', href: `https://x.com/${ids.twitter_id}` });
  if (ids?.facebook_id) links.push({ label: 'Facebook', href: `https://www.facebook.com/${ids.facebook_id}` });

  return (
    <div className="flex flex-wrap gap-2">
      {links.map((link) => (
        <a
          key={link.label}
          href={link.href}
          target="_blank"
          rel="noreferrer"
          className="flex items-center gap-1.5 h-8 px-3 rounded-full border border-white/10 bg-white/5 text-xs font-medium text-white/75 hover:bg-white/10 hover:text-white"
        >
          {link.label}
          <ExternalLink size={12} className="text-white/40" />
        </a>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Keywords

const KEYWORDS_SHOWN = 12;

/** Keyword tags; picking one browses other titles with that keyword. */
export function Keywords({ keywords, onSelect }: { keywords: Keyword[]; onSelect: (k: Keyword) => void }) {
  const [expanded, setExpanded] = useState(false);
  if (keywords.length === 0) return null;
  const shown = expanded ? keywords : keywords.slice(0, KEYWORDS_SHOWN);
  const hidden = keywords.length - shown.length;

  return (
    <section>
      <h2 className="text-white/40 text-xs mb-2">Keywords</h2>
      <div className="flex flex-wrap gap-2">
        {shown.map((k) => (
          <button
            key={k.id}
            type="button"
            onClick={() => onSelect(k)}
            title={`Browse titles about ${k.name}`}
            className="flex items-center gap-1 h-7 px-2.5 rounded-full bg-white/5 border border-white/10 text-xs text-white/70 hover:border-[#01b4e4] hover:text-white cursor-pointer"
          >
            <Hash size={11} className="text-white/35" />
            {k.name}
          </button>
        ))}
        {hidden > 0 && (
          <button
            type="button"
            onClick={() => setExpanded(true)}
            className="h-7 px-2.5 text-xs font-semibold text-[#01b4e4] hover:underline cursor-pointer"
          >
            +{hidden} more
          </button>
        )}
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Photo gallery

const PHOTOS_SHOWN = 20;

/** A row of backdrop stills; tapping one opens a full-size viewer. */
export function PhotoGallery({ backdrops, title }: { backdrops: ImageInfo[]; title: string }) {
  const photos = backdrops.slice(0, PHOTOS_SHOWN);
  const [open, setOpen] = useState<number | null>(null);
  if (photos.length < 2) return null; // one photo is already the page backdrop

  const step = (delta: number) =>
    setOpen((i) => (i === null ? i : (i + delta + photos.length) % photos.length));
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'ArrowRight') step(1);
    else if (e.key === 'ArrowLeft') step(-1);
  };
  const current = open === null ? null : photos[open];
  const navButton =
    'absolute top-1/2 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80 cursor-pointer';

  return (
    <>
      {photos.map((photo, i) => (
        <button
          key={photo.file_path}
          type="button"
          onClick={() => setOpen(i)}
          aria-label={`Open photo ${i + 1} of ${photos.length}`}
          className="w-64 sm:w-80 shrink-0 snap-start rounded-xl overflow-hidden bg-white/5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#01b4e4]"
        >
          <img
            src={imageUrl(photo.file_path, 'w780')}
            alt=""
            loading="lazy"
            className="w-full aspect-video object-cover hover:opacity-90 transition-opacity"
          />
        </button>
      ))}

      <Dialog open={open !== null} onOpenChange={(o) => !o && setOpen(null)}>
        <DialogContent
          onKeyDown={onKeyDown}
          className="bg-black border-white/10 p-0 overflow-hidden max-w-[calc(100%-1rem)] sm:max-w-5xl rounded-2xl gap-0"
        >
          <DialogTitle className="sr-only">{title} photos</DialogTitle>
          <DialogDescription className="sr-only">Use the arrow keys to move between photos.</DialogDescription>
          {current && (
            <div className="relative">
              <img
                src={imageUrl(current.file_path, 'w1280')}
                alt={`${title}, photo ${open! + 1}`}
                className="w-full max-h-[80dvh] object-contain bg-black"
                style={{ aspectRatio: current.aspect_ratio }}
              />
              <button type="button" onClick={() => step(-1)} aria-label="Previous photo" className={`${navButton} left-2`}>
                <ChevronLeft size={22} />
              </button>
              <button type="button" onClick={() => step(1)} aria-label="Next photo" className={`${navButton} right-2`}>
                <ChevronRight size={22} />
              </button>
              <span className="absolute bottom-2 left-1/2 -translate-x-1/2 rounded-full bg-black/60 px-2.5 py-0.5 text-xs text-white/80">
                {open! + 1} / {photos.length}
              </span>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

// ---------------------------------------------------------------------------
// Reviews

const REVIEWS_SHOWN = 3;
const LONG_REVIEW = 450;

/** Reviews are user-written Markdown with stray HTML; show them as plain text. */
function plainText(content: string): string {
  return content
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/\*\*|__/g, '')
    .replace(/\r\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function formatDate(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime())
    ? ''
    : date.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}

function ReviewCard({ review }: { review: Review }) {
  const [expanded, setExpanded] = useState(false);
  const text = plainText(review.content);
  const long = text.length > LONG_REVIEW;
  const { avatar_path, rating, name } = review.author_details;
  const author = name || review.author;
  const avatar = imageUrl(avatar_path, 'w45');

  return (
    <article className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
      <header className="flex items-center gap-3">
        {avatar ? (
          <img src={avatar} alt="" className="h-9 w-9 rounded-full object-cover bg-white/10" />
        ) : (
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#01b4e4]/20 text-sm font-semibold text-[#01b4e4]">
            {author.charAt(0).toUpperCase()}
          </span>
        )}
        <div className="min-w-0 flex-1">
          <p className="text-white text-sm font-semibold truncate">{author}</p>
          <p className="text-white/40 text-xs">{formatDate(review.created_at)}</p>
        </div>
        {rating !== null && (
          <span className="flex items-center gap-1 shrink-0 rounded-full bg-white/10 px-2 py-0.5 text-xs text-white">
            <Star size={12} className="text-yellow-400 fill-yellow-400" />
            {rating}
          </span>
        )}
      </header>
      <p className={`text-white/75 text-sm leading-relaxed whitespace-pre-line ${long && !expanded ? 'line-clamp-6' : ''}`}>
        {text}
      </p>
      <div className="flex items-center gap-4 text-xs">
        {long && (
          <button
            type="button"
            onClick={() => setExpanded((e) => !e)}
            className="font-semibold text-[#01b4e4] hover:underline cursor-pointer"
          >
            {expanded ? 'Show less' : 'Read more'}
          </button>
        )}
        <a href={review.url} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-white/40 hover:text-white/70">
          On TMDB <ExternalLink size={11} />
        </a>
      </div>
    </article>
  );
}

interface ReviewsProps {
  type: MediaType;
  id: number;
  reviews?: PagedResponse<Review>;
}

/** The first few user reviews, with a link to the rest on TMDB. */
export function Reviews({ type, id, reviews }: ReviewsProps) {
  const list = reviews?.results ?? [];
  if (list.length === 0) return null;
  const total = reviews?.total_results ?? list.length;

  return (
    <section className="mt-8 max-w-7xl mx-auto px-4 sm:px-6">
      <div className="flex items-baseline justify-between gap-4">
        <h2 className={sectionTitle}>
          Reviews <span className="text-white/40 font-normal text-base">{total}</span>
        </h2>
        {total > REVIEWS_SHOWN && (
          <a
            href={`https://www.themoviedb.org/${type}/${id}/reviews`}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1 text-sm font-semibold text-[#01b4e4] hover:underline"
          >
            See all <ExternalLink size={13} />
          </a>
        )}
      </div>
      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
        {list.slice(0, REVIEWS_SHOWN).map((review) => (
          <ReviewCard key={review.id} review={review} />
        ))}
      </div>
    </section>
  );
}
