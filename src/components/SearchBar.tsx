import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Search, X } from 'lucide-react';
import { goBack, navigate, searchPath } from '@/lib/router';

/** The search field shown in the header on the search page. Typing updates the URL (debounced). */
export default function SearchBar({ query }: { query: string }) {
  const [text, setText] = useState(query);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (text.trim() === query.trim()) return;
    const t = setTimeout(() => navigate(searchPath(text), { replace: true }), 300);
    return () => clearTimeout(t);
  }, [text, query]);

  return (
    <form
      role="search"
      className="flex items-center gap-2 w-full"
      onSubmit={(e) => {
        e.preventDefault();
        navigate(searchPath(text), { replace: true });
        inputRef.current?.blur(); // closes the phone keyboard
      }}
    >
      <button
        type="button"
        onClick={goBack}
        aria-label="Back"
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white/80 hover:bg-white/10 cursor-pointer"
      >
        <ArrowLeft size={20} />
      </button>
      <div className="relative flex-1">
        <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-white/40" />
        <input
          ref={inputRef}
          type="search"
          inputMode="search"
          enterKeyHint="search"
          autoFocus={!query}
          autoComplete="off"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Search movies and TV shows"
          aria-label="Search movies and TV shows"
          // 16px text keeps iOS Safari from zooming in on focus.
          className="w-full h-11 rounded-full bg-white/10 border border-white/10 pl-10 pr-10 text-base text-white placeholder:text-white/40 focus:outline-none focus:ring-2 focus:ring-[#01b4e4] [&::-webkit-search-cancel-button]:hidden"
        />
        {text && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => {
              setText('');
              inputRef.current?.focus();
            }}
            className="absolute right-1.5 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-full text-white/60 hover:bg-white/10 cursor-pointer"
          >
            <X size={16} />
          </button>
        )}
      </div>
    </form>
  );
}
