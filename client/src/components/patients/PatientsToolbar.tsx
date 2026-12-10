import { Search, X, ArrowUpDown, ChevronDown, SlidersHorizontal } from 'lucide-react';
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

const groupLabel =
  'mb-1.5 block font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-ink-faint';

export default function PatientsToolbar({
  searchQuery, setSearchQuery, sortBy, setSortBy,
  filterMode, setFilterMode, totalCount, filteredCount,
  archived = false,
}: Props) {
  const hasActiveFilters = Boolean(searchQuery.trim()) || (!archived && filterMode !== 'all');

  const clearAll = () => {
    setSearchQuery('');
    if (!archived) setFilterMode('all');
  };

  return (
    <div className="space-y-3 rounded-lg border border-line bg-surface p-4">
      <div className="flex flex-col items-stretch gap-4 lg:flex-row lg:items-end">
        {/* Search */}
        <div className="w-full lg:flex-1">
          <label htmlFor="patient-search" className={groupLabel}>
            Buscar
          </label>
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-ghost"
              strokeWidth={1.75}
            />
            <input
              id="patient-search"
              type="search"
              placeholder="Nombre, apellidos, teléfono o correo..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-md border border-line bg-surface py-2.5 pl-10 pr-10 text-sm text-ink placeholder:text-ink-faint transition-colors hover:border-line-emphasis focus:border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-ring/25 [&::-webkit-search-cancel-button]:appearance-none"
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
        </div>

        {/* Filter tabs */}
        {!archived && (
          <fieldset className="w-full lg:w-auto">
            <legend className={groupLabel}>
              <span className="inline-flex items-center gap-1">
                <SlidersHorizontal className="h-3 w-3" strokeWidth={1.75} />
                Filtrar
              </span>
            </legend>
            <div className="flex flex-wrap items-center gap-1">
              {filterPills.map(({ value, label }) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setFilterMode(value)}
                  aria-pressed={filterMode === value}
                  className={`whitespace-nowrap rounded-md border px-3 py-2 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 ${
                    filterMode === value
                      ? 'border-success-border bg-success-tint text-brand-deep-text'
                      : 'border-transparent text-ink-muted hover:bg-surface-muted hover:text-ink'
                  }`}
                >
                  {label(totalCount)}
                </button>
              ))}
            </div>
          </fieldset>
        )}

        {/* Sort */}
        <div className="w-full lg:w-52">
          <label htmlFor="patient-sort" className={groupLabel}>
            Ordenar
          </label>
          <div className="relative">
            <ArrowUpDown
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-ghost"
              strokeWidth={1.75}
            />
            <select
              id="patient-sort"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortBy)}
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
      </div>

      {/* Counter and clear filters */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line-soft pt-3 text-xs text-ink-muted">
        <span aria-live="polite">
          Mostrando{' '}
          <strong className="font-semibold tabular-nums text-ink">{filteredCount}</strong>
          {' '}de{' '}
          <span className="tabular-nums">{totalCount}</span>
          {' '}{archived ? 'pacientes archivados' : 'pacientes'}
          {!hasActiveFilters && <span className="ml-1 text-ink-faint">(sin búsqueda ni filtros)</span>}
          {hasActiveFilters && (
            <span className="ml-1 text-ink-faint">
              ({searchQuery.trim() ? `búsqueda: "${searchQuery.trim()}"` : 'filtros activos'})
            </span>
          )}
        </span>
        {hasActiveFilters && (
          <button
            type="button"
            onClick={clearAll}
            className="inline-flex items-center gap-1.5 rounded-md border border-line bg-surface px-2.5 py-1.5 text-[11px] font-medium text-ink-soft transition-colors hover:border-line-emphasis hover:bg-surface-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40"
          >
            <X className="h-3.5 w-3.5" strokeWidth={1.75} />
            Limpiar búsqueda y filtros
          </button>
        )}
      </div>
    </div>
  );
}
