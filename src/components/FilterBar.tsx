import type { ReactNode } from 'react';
import { ChevronDown, Hash, X } from 'lucide-react';
import {
  DEFAULT_FILTERS,
  isDefaultFilters,
  RATING_OPTIONS,
  sortLabel,
  sortOptions,
  yearOptions,
  type SortKey,
  type TitleFilters,
} from '@/lib/filters';
import { cn } from '@/lib/utils';
import type { Genre, MediaType } from '@/types/tmdb';

interface FilterBarProps {
  type: MediaType;
  filters: TitleFilters;
  genres: Genre[];
  /** True when the feed is today's trending list (no filters, no service). */
  trending: boolean;
  onChange: (filters: TitleFilters) => void;
}

const YEARS = yearOptions();

/** A native <select> styled as a pill: native pickers are the best fit on phones. */
function PillSelect({
  label,
  value,
  active,
  onChange,
  children,
}: {
  label: string;
  value: string;
  active: boolean;
  onChange: (value: string) => void;
  children: ReactNode;
}) {
  return (
    <div className="relative shrink-0">
      <select
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={cn(
          'appearance-none h-9 pl-3.5 pr-8 rounded-full border text-sm font-medium cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#01b4e4]',
          active
            ? 'bg-[#01b4e4]/15 border-[#01b4e4] text-white'
            : 'bg-white/5 border-white/10 text-white/75 hover:bg-white/10 hover:text-white'
        )}
      >
        {children}
      </select>
      <ChevronDown
        size={15}
        className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-white/60"
      />
    </div>
  );
}

const option = 'bg-[#0d1f35] text-white';

/** Genre, year, rating and sort controls for the home feed. */
export default function FilterBar({ type, filters, genres, trending, onChange }: FilterBarProps) {
  const set = (patch: Partial<TitleFilters>) => onChange({ ...filters, ...patch });
  const toNumber = (v: string) => (v === '' ? null : Number(v));

  return (
    <div className="flex items-center gap-2 overflow-x-auto pb-1 -mx-4 px-4 sm:mx-0 sm:px-0 sm:flex-wrap sm:overflow-visible [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      <PillSelect
        label="Sort by"
        value={filters.sort}
        active={filters.sort !== 'popular'}
        onChange={(v) => set({ sort: v as SortKey })}
      >
        {sortOptions(type).map((s) => (
          <option key={s} value={s} className={option}>
            {sortLabel(s, trending)}
          </option>
        ))}
      </PillSelect>

      <PillSelect
        label="Genre"
        value={filters.genreId?.toString() ?? ''}
        active={filters.genreId !== null}
        onChange={(v) => set({ genreId: toNumber(v) })}
      >
        <option value="" className={option}>
          All genres
        </option>
        {genres.map((g) => (
          <option key={g.id} value={g.id} className={option}>
            {g.name}
          </option>
        ))}
      </PillSelect>

      <PillSelect
        label="Release year"
        value={filters.year?.toString() ?? ''}
        active={filters.year !== null}
        onChange={(v) => set({ year: toNumber(v) })}
      >
        <option value="" className={option}>
          Any year
        </option>
        {YEARS.map((y) => (
          <option key={y} value={y} className={option}>
            {y}
          </option>
        ))}
      </PillSelect>

      <PillSelect
        label="Minimum rating"
        value={filters.minRating?.toString() ?? ''}
        active={filters.minRating !== null}
        onChange={(v) => set({ minRating: toNumber(v) })}
      >
        <option value="" className={option}>
          Any rating
        </option>
        {RATING_OPTIONS.map((r) => (
          <option key={r} value={r} className={option}>
            {r}+ stars
          </option>
        ))}
      </PillSelect>

      {filters.keyword && (
        <button
          type="button"
          onClick={() => set({ keyword: null })}
          aria-label={`Remove keyword ${filters.keyword.name}`}
          className="flex items-center gap-1.5 shrink-0 h-9 pl-3.5 pr-3 rounded-full border border-[#01b4e4] bg-[#01b4e4]/15 text-sm font-medium text-white cursor-pointer hover:bg-[#01b4e4]/25"
        >
          <Hash size={14} className="text-white/60" />
          {filters.keyword.name}
          <X size={14} className="text-white/70" />
        </button>
      )}

      {!isDefaultFilters(filters) && (
        <button
          type="button"
          onClick={() => onChange(DEFAULT_FILTERS)}
          className="flex items-center gap-1 shrink-0 h-9 px-3 rounded-full text-sm font-semibold text-[#01b4e4] hover:bg-white/5 cursor-pointer"
        >
          <X size={15} />
          Clear
        </button>
      )}
    </div>
  );
}
