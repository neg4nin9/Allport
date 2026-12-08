import { Search, X, ArrowUpDown, ChevronDown } from 'lucide-react';
import type { FilterMode, SortBy } from '../../hooks/usePatientsPage';

interface Props {
  searchQuery: string;
  setSearchQuery: (v: string) => void;
  sortBy: SortBy;
  setSortBy: (v: SortBy) => void;
  filterMode: FilterMode;
  setFilterMode: (v: FilterMode) => void;
  totalCount: number;
  filteredCount: number;
  /** En la papelera no aplican los filtros clínicos del directorio. */
  archived?: boolean;
}

const filterPills: { value: FilterMode; label: (n: number) => string }[] = [
  { value: 'all', label: (n) => `Todos (${n})` },
  { value: 'with_phone', label: () => 'Con Teléfono' },
  { value: 'with_history', label: () => 'Con Historial' },
];

export default function PatientsToolbar({
  searchQuery, setSearchQuery, sortBy, setSortBy,
  filterMode, setFilterMode, totalCount, filteredCount,
  archived = false,
}: Props) {
  return (
    <div className="space-y-3 rounded-lg border border-line bg-surface p-4">
      <div className="flex flex-col items-stretch gap-3 md:flex-row md:items-center">
        {/* Search */}
        <div className="relative w-full md:flex-1">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-ghost"
            strokeWidth={1.75}
          />
          <input
            type="text"
            placeholder="Buscar por nombre, apellidos, teléfono o correo..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full rounded-md border border-line bg-surface py-2.5 pl-10 pr-10 text-sm text-ink placeholder-ink-faint transition-colors hover:border-line-emphasis focus:border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-ring/25"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Limpiar búsqueda"
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-ink-ghost transition-colors hover:bg-surface-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Filter tabs */}
        {!archived && (
        <div className="flex w-full flex-wrap items-center gap-1 md:w-auto">
          {filterPills.map(({ value, label }) => (
            <button
              key={value}
              type="button"
              onClick={() => setFilterMode(value)}
              aria-pressed={filterMode === value}
              className={`whitespace-nowrap rounded-md border px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 ${
                filterMode === value
                  ? 'border-success-border bg-success-tint text-brand-deep-text'
                  : 'border-transparent text-ink-muted hover:bg-surface-muted hover:text-ink'
              }`}
            >
              {label(totalCount)}
            </button>
          ))}
        </div>
        )}

        {/* Sort */}
        <div className="relative w-full md:w-52">
          <ArrowUpDown
            className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-ghost"
            strokeWidth={1.75}
          />
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortBy)}
            aria-label="Ordenar pacientes"
            className="w-full appearance-none rounded-md border border-line bg-surface py-2.5 pl-9 pr-8 text-xs font-medium text-ink-soft transition-colors hover:border-line-emphasis focus:border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-ring/25"
          >
            <option value="name_asc">Nombre: A a Z</option>
            <option value="name_desc">Nombre: Z a A</option>
            <option value="recent">Registro reciente</option>
          </select>
          <ChevronDown
            className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-ghost"
            strokeWidth={1.75}
          />
        </div>
      </div>

      {/* Counter */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line-soft pt-3 text-xs text-ink-muted">
        <span>
          Mostrando{' '}
          <strong className="font-semibold tabular-nums text-ink">{filteredCount}</strong>
          {' '}de{' '}
          <span className="tabular-nums">{totalCount}</span>
          {' '}{archived ? 'pacientes archivados' : 'pacientes'}
        </span>
        {searchQuery && (
          <span className="italic text-ink-ghost">Filtro activo para &quot;{searchQuery}&quot;</span>
        )}
      </div>
    </div>
  );
}
