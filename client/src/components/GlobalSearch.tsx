import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FileText, Search, StickyNote, UserRound, X } from 'lucide-react';
import {
  searchService,
  type GlobalSearchResults,
} from '../services/search.service';
import { formatDate } from '../utils/dateFormat';

interface GlobalSearchProps {
  open: boolean;
  onClose: () => void;
}

const EMPTY_RESULTS: GlobalSearchResults = {
  patients: [],
  sessions: [],
  quick_notes: [],
};

export default function GlobalSearch({ open, onClose }: GlobalSearchProps) {
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<GlobalSearchResults>(EMPTY_RESULTS);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setResults(EMPTY_RESULTS);
    setError('');
    window.setTimeout(() => inputRef.current?.focus(), 0);
  }, [open]);

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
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
        if (!cancelled) setResults(next);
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

  if (!open) return null;

  const hasResults =
    results.patients.length > 0 ||
    results.sessions.length > 0 ||
    results.quick_notes.length > 0;

  const goTo = (path: string) => {
    onClose();
    navigate(path);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-[#2C2824]/35 px-4 pt-[12vh] backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Búsqueda global"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl overflow-hidden rounded-xl border border-line border-t-2 border-t-brand-border bg-surface shadow-2xl">
        <div className="flex items-center gap-3 border-b border-line px-4 py-3">
          <Search className="h-5 w-5 shrink-0 text-ink-muted" strokeWidth={1.75} />
          <input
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
            <X className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>

        <div className="max-h-[55vh] overflow-y-auto p-2">
          {isLoading ? (
            <p className="px-3 py-8 text-center text-sm text-ink-muted">Buscando...</p>
          ) : error ? (
            <p role="alert" className="mx-2 my-3 rounded-md border border-danger-border bg-danger-tint px-3 py-2 text-sm text-danger-text">
              {error}
            </p>
          ) : !query.trim() ? (
            <p className="px-3 py-8 text-center text-sm text-ink-muted">
              Escribe para buscar en pacientes, sesiones y notas rápidas.
            </p>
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
                      onClick={() => goTo(`/pacientes/${patient.id}`)}
                      className="flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left hover:bg-surface-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30"
                    >
                      <UserRound className="h-4 w-4 shrink-0 text-brand-text" strokeWidth={1.75} />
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
                      onClick={() => goTo(`/pacientes/${session.patient_id}?tab=sesiones`)}
                      className="flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left hover:bg-surface-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30"
                    >
                      <FileText className="h-4 w-4 shrink-0 text-brand-text" strokeWidth={1.75} />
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
                      onClick={() => goTo(`/pacientes/${note.patient_id}?tab=notas`)}
                      className="flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left hover:bg-surface-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30"
                    >
                      <StickyNote className="h-4 w-4 shrink-0 text-brand-text" strokeWidth={1.75} />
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
