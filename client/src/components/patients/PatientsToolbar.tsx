import { Search, X, ArrowUpDown, ChevronDown } from 'lucide-react';
import type { SortBy } from '../../hooks/usePatientsPage';

interface Props {
  searchQuery: string;
  setSearchQuery: (v: string) => void;
  sortBy: SortBy;
  setSortBy: (v: SortBy) => void;
  totalCount: number;
  filteredCount: number;
  /** En la papelera no aplican los filtros clínicos del directorio. */
  archived?: boolean;
}

export default function PatientsToolbar({
  searchQuery, setSearchQuery, sortBy, setSortBy,
  totalCount, filteredCount,
  archived = false,
}: Props) {
  return (
    <div className="rounded-lg border border-line bg-surface p-3 md:p-4">
      <div className="flex flex-col gap-2.5 md:flex-row md:items-center md:gap-3">
        <div className="relative order-1 w-full min-w-0 md:order-2 md:ml-auto md:w-72 md:flex-none">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-ghost md:left-2.5 md:h-3.5 md:w-3.5"
            strokeWidth={1.75}
          />
          <input
            type="text"
            placeholder="Nombre o apellidos"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            aria-label="Buscar pacientes por nombre o apellidos"
            className="h-10 w-full min-w-0 rounded-lg border border-line-strong bg-surface pl-9 pr-9 text-sm text-ink placeholder-ink-faint transition-colors hover:border-line-emphasis focus:border-brand-border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30 md:h-auto md:rounded-lg md:py-1.5 md:pl-8 md:pr-8 md:text-xs"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Limpiar búsqueda"
              className="absolute right-1 top-1/2 -translate-y-1/2 rounded-lg p-2 text-ink-ghost transition-colors hover:bg-surface-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 md:right-2 md:p-1"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="order-2 flex items-center gap-3 md:contents">
          <div className="shrink-0 text-xs text-ink-muted md:order-1">
            <span className="md:hidden">
              <strong className="font-semibold tabular-nums text-ink">{filteredCount}</strong>
              {' de '}
              <span className="tabular-nums">{totalCount}</span>
            </span>
            <span className="hidden md:inline">
              Mostrando{' '}
              <strong className="font-semibold tabular-nums text-ink">{filteredCount}</strong>
              {' '}de{' '}
              <span className="tabular-nums">{totalCount}</span>
              {archived ? ' archivados' : ''}
            </span>
          </div>

          <div className="relative min-w-0 flex-1 md:order-3 md:w-52 md:flex-none">
            <ArrowUpDown
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-ghost md:h-3.5 md:w-3.5"
              strokeWidth={1.75}
            />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortBy)}
              aria-label="Ordenar pacientes"
              className="h-10 w-full cursor-pointer appearance-none truncate rounded-lg border border-line-strong bg-surface pl-9 pr-8 text-xs font-medium text-ink-soft transition-colors hover:border-line-emphasis focus:border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-ring/25 md:h-auto md:rounded-md md:border-line md:py-2 md:font-medium"
            >
              <option value="last_consultation">Visto recientemente</option>
              <option value="nearest_appointment">Cita más próxima</option>
              <option value="recent">Registro reciente</option>
              <option value="name_asc">Nombre: A a Z</option>
              <option value="name_desc">Nombre: Z a A</option>
              
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-ghost md:h-3.5 md:w-3.5"
              strokeWidth={1.75}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
