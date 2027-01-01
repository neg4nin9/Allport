import { useEffect, useRef, useState } from 'react';
import { MagnifyingGlassIcon as MagnifyingGlass, XIcon as X, ArrowsDownUpIcon as ArrowsDownUp, CaretDownIcon as CaretDown } from '@phosphor-icons/react';
import type { SortBy } from '../../hooks/usePatientsPage';

interface Props {
  searchQuery: string;
  setSearchQuery: (v: string) => void;
  sortBy: SortBy;
  setSortBy: (v: SortBy) => void;
  totalCount: number;
  filteredCount: number;
}

export default function PatientsToolbar({
  searchQuery, setSearchQuery, sortBy, setSortBy, totalCount, filteredCount,
}: Props) {
  const [searchOpen, setSearchOpen] = useState(false);
  const searchButton = useRef<HTMLButtonElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (searchOpen) searchInput.current?.focus();
  }, [searchOpen]);

  const closeSearch = () => {
    setSearchQuery('');
    setSearchOpen(false);
    searchButton.current?.focus();
  };

  return (
    <div>
      <div className="flex min-w-0 items-center gap-2">
        <span className="shrink-0 text-xs tabular-nums text-ink-muted" aria-live="polite">
          <strong className="font-semibold text-ink">{filteredCount}</strong> de {totalCount}
        </span>
        <div className="relative ml-auto min-w-0">
          <ArrowsDownUp className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-ghost" weight="regular" />
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortBy)}
            aria-label="Ordenar pacientes"
            className="h-9 w-44 max-w-full cursor-pointer appearance-none truncate rounded-md border border-line bg-surface pl-7 pr-7 text-xs font-medium text-ink-soft transition-colors hover:border-line-emphasis focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40"
          >
            <option value="last_consultation">Visto recientemente</option>
            <option value="nearest_appointment">Cita más próxima</option>
            <option value="recent">Registro reciente</option>
            <option value="name_asc">Apellido: A a Z</option>
            <option value="name_desc">Apellido: Z a A</option>
          </select>
          <CaretDown className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-ghost" weight="regular" />
        </div>
        <button
          ref={searchButton}
          type="button"
          onClick={() => searchOpen ? closeSearch() : setSearchOpen(true)}
          aria-label={searchOpen ? 'Cerrar búsqueda' : 'Buscar pacientes'}
          aria-expanded={searchOpen}
          aria-controls="patient-search"
          title={searchOpen ? 'Cerrar búsqueda' : 'Buscar pacientes'}
          className="pressable inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink-soft hover:bg-surface-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40"
        >
          {searchOpen
            ? <X key="close-search" className="badge-pop h-4 w-4" />
            : <MagnifyingGlass key="open-search" className="badge-pop h-4 w-4" />}
        </button>
      </div>
      <div id="patient-search" className="collapsible" data-open={searchOpen} aria-hidden={!searchOpen}>
        <div>
          <div className="relative mt-2">
            <MagnifyingGlass className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-ghost" />
            <input
              autoComplete="off"
              ref={searchInput}
              type="text"
              placeholder="Nombre o apellidos"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Escape') closeSearch(); }}
              aria-label="Buscar pacientes por nombre o apellidos"
              className="h-9 w-full rounded-md border border-line-strong bg-surface pl-9 pr-9 text-sm text-ink placeholder-ink-faint focus:border-brand-border focus:outline-none focus:ring-2 focus:ring-inset focus:ring-brand-ring/30"
            />
            {searchQuery && (
              <button type="button" onClick={() => setSearchQuery('')} aria-label="Limpiar búsqueda"
                className="absolute right-1 top-1/2 -translate-y-1/2 rounded p-1.5 text-ink-ghost hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40">
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
