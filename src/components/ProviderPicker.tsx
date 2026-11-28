import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, LayoutGrid } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import type { Provider } from '@/types/tmdb';

interface ProviderPickerProps {
  providers: Provider[];
  /** The selected provider's ID, or null for "All services". */
  selectedId: number | null;
  onSelect: (id: number | null) => void;
}

const pillBase =
  'flex items-center gap-2 shrink-0 h-9 pl-1.5 pr-3.5 rounded-full border text-sm font-medium whitespace-nowrap cursor-pointer transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#01b4e4] focus-visible:ring-offset-2 focus-visible:ring-offset-[#032541]';
const pillActive = 'bg-[#01b4e4] border-[#01b4e4] text-white shadow-md';
const pillIdle = 'bg-white/5 border-white/10 text-white/75 hover:bg-white/10 hover:text-white';

/** Tablet/desktop: a row of labeled pills. */
function PillRow({ providers, selectedId, onSelect }: ProviderPickerProps) {
  const activeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    activeRef.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [selectedId, providers.length]);

  return (
    <div className="flex flex-col gap-2">

      <div className="relative">
        <div
          role="radiogroup"
          aria-label="Streaming service"
          className="flex items-center gap-2 overflow-x-auto pb-1 pr-8 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          <button
            type="button"
            role="radio"
            aria-checked={selectedId === null}
            ref={selectedId === null ? activeRef : undefined}
            onClick={() => onSelect(null)}
            className={cn(pillBase, 'pl-3', selectedId === null ? pillActive : pillIdle)}
          >
            <LayoutGrid size={15} />
            All services
          </button>

          {providers.map((p) => {
            const active = selectedId === p.id;
            return (
              <button
                key={p.id}
                type="button"
                role="radio"
                aria-checked={active}
                ref={active ? activeRef : undefined}
                onClick={() => onSelect(p.id)}
                title={active ? `Showing ${p.name}. Click again to show all.` : `Show ${p.name}`}
                className={cn(pillBase, active ? pillActive : pillIdle)}
              >
                <img src={p.logo} alt="" className="h-6 w-6 rounded-full object-cover" />
                {p.name}
              </button>
            );
          })}
        </div>
        <div className="pointer-events-none absolute right-0 top-0 bottom-1 w-10 bg-gradient-to-l from-[#032541] to-transparent" />
      </div>
    </div>
  );
}

/** Phones: one full-width button that opens a bottom sheet of large tiles. */
function MobileSheet({ providers, selectedId, onSelect }: ProviderPickerProps) {
  const [open, setOpen] = useState(false);
  const current = providers.find((p) => p.id === selectedId);

  const choose = (id: number | null) => {
    // In the sheet, tapping a tile always selects it (no toggle-off surprise).
    if (id !== selectedId) onSelect(id);
    setOpen(false);
  };

  const tile = (active: boolean) =>
    cn(
      'relative flex flex-col items-center justify-center gap-2 min-h-24 p-2 rounded-xl border text-center cursor-pointer transition-colors active:scale-[0.97]',
      active
        ? 'bg-[#01b4e4]/15 border-[#01b4e4] text-white'
        : 'bg-white/5 border-white/10 text-white/80'
    );

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button
          type="button"
          className="flex items-center gap-3 w-full h-12 px-3 rounded-xl bg-white/10 border border-white/10 text-left cursor-pointer active:bg-white/15"
        >
          {current ? (
            <img src={current.logo} alt="" className="h-8 w-8 rounded-lg object-cover" />
          ) : (
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/10">
              <LayoutGrid size={16} className="text-white/80" />
            </span>
          )}
          <span className="flex flex-col min-w-0 flex-1">
            <span className="text-[11px] text-white/50 leading-tight">Where do you watch?</span>
            <span className="text-sm font-semibold text-white truncate">
              {current ? current.name : 'All services'}
            </span>
          </span>
          <ChevronDown size={18} className="text-white/60 shrink-0" />
        </button>
      </DialogTrigger>

      <DialogContent
        className="top-auto bottom-0 left-0 translate-x-0 translate-y-0 max-w-none sm:max-w-none w-full rounded-t-2xl rounded-b-none border-x-0 border-b-0 border-white/10 bg-[#0d1f35] text-white p-0 gap-0 max-h-[85dvh] overflow-y-auto data-[state=open]:zoom-in-100 data-[state=closed]:zoom-out-100 data-[state=open]:slide-in-from-bottom data-[state=closed]:slide-out-to-bottom"
      >
        <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-white/20" />
        <div className="px-4 pt-3 pb-3">
          <DialogTitle className="text-base font-bold text-white">Where do you watch?</DialogTitle>
          <DialogDescription className="text-white/50 text-xs mt-1">
            Pick a service to see what&apos;s popular on it.
          </DialogDescription>
        </div>
        <div className="grid grid-cols-3 gap-2.5 px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          <button type="button" onClick={() => choose(null)} className={tile(selectedId === null)}>
            <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/10">
              <LayoutGrid size={22} />
            </span>
            <span className="text-xs font-medium leading-tight">All services</span>
            {selectedId === null && <SelectedBadge />}
          </button>
          {providers.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => choose(p.id)}
              aria-pressed={selectedId === p.id}
              className={tile(selectedId === p.id)}
            >
              <img src={p.logo} alt="" className="h-12 w-12 rounded-xl object-cover" />
              <span className="text-xs font-medium leading-tight line-clamp-2">{p.name}</span>
              {selectedId === p.id && <SelectedBadge />}
            </button>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function SelectedBadge() {
  return (
    <span className="absolute top-1.5 right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#01b4e4]">
      <Check size={12} strokeWidth={3} className="text-white" />
    </span>
  );
}

export default function ProviderPicker(props: ProviderPickerProps) {
  if (props.providers.length === 0) return null;

  return (
    <>
      <div className="sm:hidden">
        <MobileSheet {...props} />
      </div>
      <div className="hidden sm:block">
        <PillRow {...props} />
      </div>
    </>
  );
}
