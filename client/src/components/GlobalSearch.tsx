import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FileTextIcon as FileText, MagnifyingGlassIcon as MagnifyingGlass, NoteIcon as Note, UserCircleIcon as UserCircle, XIcon as X } from '@phosphor-icons/react';
import {
  searchService,
  type SearchPatientResult,
  type SearchQuickNoteResult,
  type SearchSessionResult,
  type GlobalSearchResults,
} from '../services/search.service';
import { formatDate } from '../utils/dateFormat';
import { LoadingStatus } from './ui/Loading';
import { usePresence } from '../hooks/usePresence';

interface GlobalSearchProps {
  open: boolean;
  onClose: () => void;
}

const EMPTY_RESULTS: GlobalSearchResults = {
  patients: [],
  sessions: [],
  quick_notes: [],
};
const RECENT_SEARCHES_KEY = 'allport.globalSearch.recentTerms';
type RecentResult =
  | { type: 'patient'; item: SearchPatientResult }
  | { type: 'session'; item: SearchSessionResult }
  | { type: 'note'; item: SearchQuickNoteResult };

function readRecentSearches(): RecentResult[] {
  try {
    const stored = window.localStorage.getItem(RECENT_SEARCHES_KEY);
    const parsed: unknown = stored ? JSON.parse(stored) : [];
    return Array.isArray(parsed)
      ? parsed.filter((entry): entry is RecentResult =>
          entry && typeof entry === 'object' &&
          ['patient', 'session', 'note'].includes((entry as RecentResult).type) &&
          !!(entry as RecentResult).item,
        ).slice(0, 3)
      : [];
  } catch {
    return [];
  }
}

export default function GlobalSearch({ open, onClose }: GlobalSearchProps) {
  const navigate = useNavigate();
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<GlobalSearchResults>(EMPTY_RESULTS);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [recentSearches, setRecentSearches] = useState<RecentResult[]>(readRecentSearches);
  const { mounted, exiting } = usePresence(open, 150);

  const rememberResult = (result: RecentResult) => {
    setRecentSearches((current) => {
      return [result, ...current.filter((entry) =>
        entry.type !== result.type || entry.item.id !== result.item.id,
      )].slice(0, 3);
    });
  };

  useEffect(() => {
    try {
      window.localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(recentSearches));
    } catch {
      // El historial seguirá disponible mientras este componente permanezca montado.
    }
  }, [recentSearches]);

  useEffect(() => {
    if (!open) return;
    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setQuery('');
    setResults(EMPTY_RESULTS);
    setError('');
    const focusTimeout = window.setTimeout(() => inputRef.current?.focus(), 0);
    return () => {
      window.clearTimeout(focusTimeout);
      if (previousFocusRef.current?.isConnected) previousFocusRef.current.focus();
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
        return;
      }
      if (event.key !== 'Tab') return;

      const controls = Array.from(
        dialogRef.current?.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ) ?? [],
      ).filter((element) => element.getClientRects().length > 0 && !element.closest('[inert]'));
      const first = controls[0];
      const last = controls[controls.length - 1];
      if (!first || !last) return;
      if (event.shiftKey && (document.activeElement === first || !dialogRef.current?.contains(document.activeElement))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (document.activeElement === last || !dialogRef.current?.contains(document.activeElement))) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    const trimmed = query.trim();
    if (!trimmed) {
      setResults(EMPTY_RESULTS);
      setIsLoading(false);
      setError('');
      return;
    }

    let cancelled = false;
    setIsLoading(true);
    setError('');
    const timeout = window.setTimeout(async () => {
      try {
        const next = await searchService.search(trimmed);
        if (!cancelled) {
          setResults(next);
        }
      } catch (caught) {
        if (!cancelled) {
          setError(caught instanceof Error ? caught.message : 'No se pudo realizar la búsqueda.');
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }, 250);

    return () => {
      cancelled = true;
      window.clearTimeout(timeout);
    };
  }, [query, open]);

  if (!mounted) return null;

  const hasResults =
    results.patients.length > 0 ||
    results.sessions.length > 0 ||
    results.quick_notes.length > 0;

  const goTo = (path: string, result?: RecentResult) => {
    if (result) rememberResult(result);
    onClose();
    navigate(path);
  };

  return (
    <div
      ref={(element) => {
        dialogRef.current = element;
        element?.toggleAttribute('inert', exiting);
      }}
      className={`fixed inset-0 z-50 flex items-start justify-center bg-[#2C2824]/35 px-4 pt-[12vh] backdrop-blur-[2px] ${
        exiting ? 'modal-backdrop-exit' : 'modal-backdrop-enter'
      }`}
      role="dialog"
      aria-modal={!exiting}
      aria-label="Búsqueda global"
      aria-hidden={exiting || undefined}
      onMouseDown={(event) => {
        if (!exiting && event.target === event.currentTarget) onClose();
      }}
    >
      <div className={`w-full max-w-2xl overflow-hidden rounded-xl border border-line border-t-2 border-t-brand-border bg-surface shadow-2xl ${
        exiting ? 'modal-panel-exit' : 'modal-panel-enter'
      }`}>
        <div className="flex items-center gap-3 border-b border-line px-4 py-3">
          <MagnifyingGlass className="h-5 w-5 shrink-0 text-ink-muted" weight="regular" />
          <input
            autoComplete="off"
            ref={inputRef}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Buscar pacientes, sesiones o notas..."
            className="min-w-0 flex-1 bg-transparent text-[15px] text-ink outline-none placeholder:text-ink-ghost"
            aria-label="Término de búsqueda"
          />
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 text-ink-muted hover:bg-surface-raised hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40"
            aria-label="Cerrar búsqueda"
          >
            <X className="h-4 w-4" weight="regular" />
          </button>
        </div>

        <div className="max-h-[55vh] overflow-y-auto p-2">
          {isLoading ? (
            <LoadingStatus label="Buscando..." className="px-3 py-8" />
          ) : error ? (
            <p role="alert" className="mx-2 my-3 rounded-md border border-danger-border bg-danger-tint px-3 py-2 text-sm text-danger-text">
              {error}
            </p>
          ) : !query.trim() ? (
            recentSearches.length > 0 ? (
              <section className="py-1">
                <div className="flex items-center justify-between px-3 py-1.5">
                  <h3 className="text-[10px] font-semibold uppercase tracking-[0.16em] text-ink-faint">
                    Búsquedas recientes
                  </h3>
                  <button
                    type="button"
                    onClick={() => setRecentSearches([])}
                    className="text-xs text-ink-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30"
                  >
                    Limpiar
                  </button>
                </div>
                {recentSearches.map((result) => (
                  <button
                    key={`${result.type}-${result.item.id}`}
                    type="button"
                    onClick={() => goTo(
                      result.type === 'patient'
                        ? `/pacientes/${result.item.id}`
                        : `/pacientes/${result.item.patient_id}?tab=${result.type === 'session' ? 'expediente' : 'notas'}`,
                      result,
                    )}
                    className="flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left text-sm text-ink-soft hover:bg-surface-raised hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30"
                  >
                    {result.type === 'patient' ? (
                      <UserCircle className="h-4 w-4 shrink-0 text-brand-text" weight="regular" />
                    ) : result.type === 'session' ? (
                      <FileText className="h-4 w-4 shrink-0 text-brand-text" weight="regular" />
                    ) : (
                      <Note className="h-4 w-4 shrink-0 text-brand-text" weight="regular" />
                    )}
                    <span className="truncate">
                      {result.type === 'patient'
                        ? `${result.item.first_name} ${result.item.last_name}`
                        : result.type === 'session'
                          ? `${result.item.patient_first_name} ${result.item.patient_last_name} · Sesión ${formatDate(result.item.session_date)}`
                          : `${result.item.content} · ${result.item.patient_first_name} ${result.item.patient_last_name}`}
                    </span>
                  </button>
                ))}
              </section>
            ) : (
              <p className="px-3 py-8 text-center text-sm text-ink-muted">
                Escribe para buscar en pacientes, sesiones y notas rápidas.
              </p>
            )
          ) : !hasResults ? (
            <p className="px-3 py-8 text-center text-sm text-ink-muted">
              No se encontraron resultados.
            </p>
          ) : (
            <div className="space-y-3 py-1">
              {results.patients.length > 0 && (
                <section>
                  <h3 className="px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-ink-faint">
                    Pacientes
                  </h3>
                  {results.patients.map((patient) => (
                    <button
                      key={patient.id}
                      type="button"
                      onClick={() => goTo(`/pacientes/${patient.id}`, { type: 'patient', item: patient })}
                      className="flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left hover:bg-surface-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30"
                    >
                      <UserCircle className="h-4 w-4 shrink-0 text-brand-text" weight="regular" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-ink">
                          {patient.first_name} {patient.last_name}
                        </p>
                        {patient.email && (
                          <p className="truncate text-xs text-ink-muted">{patient.email}</p>
                        )}
                      </div>
                    </button>
                  ))}
                </section>
              )}

              {results.sessions.length > 0 && (
                <section>
                  <h3 className="px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-ink-faint">
                    Sesiones
                  </h3>
                  {results.sessions.map((session) => (
                    <button
                      key={session.id}
                      type="button"
                      onClick={() => goTo(`/pacientes/${session.patient_id}?tab=expediente`, { type: 'session', item: session })}
                      className="flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left hover:bg-surface-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30"
                    >
                      <FileText className="h-4 w-4 shrink-0 text-brand-text" weight="regular" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-ink">
                          {session.patient_first_name} {session.patient_last_name}
                        </p>
                        <p className="truncate text-xs text-ink-muted">
                          Sesión · {formatDate(session.session_date)}
                        </p>
                      </div>
                    </button>
                  ))}
                </section>
              )}

              {results.quick_notes.length > 0 && (
                <section>
                  <h3 className="px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-ink-faint">
                    Notas rápidas
                  </h3>
                  {results.quick_notes.map((note) => (
                    <button
                      key={note.id}
                      type="button"
                      onClick={() => goTo(`/pacientes/${note.patient_id}?tab=notas`, { type: 'note', item: note })}
                      className="flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left hover:bg-surface-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30"
                    >
                      <Note className="h-4 w-4 shrink-0 text-brand-text" weight="regular" />
                      <div className="min-w-0">
                        <p className="line-clamp-2 text-sm font-medium text-ink">{note.content}</p>
                        <p className="mt-0.5 truncate text-xs text-ink-muted">
                          {note.patient_first_name} {note.patient_last_name}
                        </p>
                      </div>
                    </button>
                  ))}
                </section>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
