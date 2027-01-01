import SessionTimelineDetails from './SessionTimelineDetails';
import { useEffect, useRef, useState } from 'react';
import { CalendarIcon as Calendar, ClockIcon as Clock, UserIcon as User, PencilSimpleIcon as PencilSimple, TrashIcon as Trash, FileTextIcon as FileText, DotsThreeVerticalIcon as DotsThreeVertical } from '@phosphor-icons/react';
import type { SessionItem } from '../../types/session';
import { formatDate, formatDateTime } from '../../utils/dateFormat';
import EmptyState from '../EmptyState';
import { Skeleton } from '../ui/Loading';
import { usePresence } from '../../hooks/usePresence';

interface SessionTimelineProps {
  sessions: SessionItem[];
  loading?: boolean;
  onEditSession: (session: SessionItem) => void;
  onDeleteSession: (session: SessionItem) => void;
}

export default function SessionTimeline({
  sessions,
  loading = false,
  onEditSession,
  onDeleteSession,
}: SessionTimelineProps) {
  const [expandedIds, setExpandedIds] = useState<Record<number, boolean>>({});
  const [openMenuId, setOpenMenuId] = useState<number | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const { mounted: menuMounted, exiting: menuExiting } = usePresence(openMenuId !== null, 120);
  const [renderedMenuId, setRenderedMenuId] = useState<number | null>(null);

  useEffect(() => {
    if (!menuMounted) setRenderedMenuId(null);
  }, [menuMounted]);

  useEffect(() => {
    if (openMenuId === null) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setOpenMenuId(null);
    };
    const handleKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        menuRef.current?.querySelector('button')?.focus();
        setOpenMenuId(null);
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [openMenuId]);

  const toggleExpand = (id: number, index: number) => {
    setExpandedIds((prev) => ({
      ...prev,
      [id]: !(prev[id] ?? index === 0),
    }));
  };

  const isExpanded = (id: number, index: number) => {
    if (expandedIds[id] !== undefined) {
      return expandedIds[id];
    }
    return index === 0;
  };

  if (loading) {
    return (
      <div className="space-y-4" role="status" aria-label="Cargando sesiones">
        {[1, 2, 3].map((i) => (
          <div
            key={i}
            className="flex gap-5 rounded-lg border border-line bg-surface p-5"
          >
            <Skeleton className="h-9 w-9 flex-shrink-0 rounded-lg" />
            <div className="flex-1 space-y-2.5">
              <Skeleton className="h-3 w-1/3" />
              <Skeleton tone="muted" className="h-16 w-full" />
              <Skeleton className="h-3 w-1/4" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (sessions.length === 0) {
    return (
      <EmptyState
        icon={FileText}
        title="Sin sesiones clínicas registradas"
        description="Este paciente aún no tiene consultas o notas SOAP. Registra la primera sesión para iniciar su historial clínico."
      />
    );
  }



  return (
    <div className="relative">
      <div aria-hidden="true" className="absolute left-[17px] sm:left-[19px] top-8 bottom-8 hidden w-px bg-surface-chip sm:block" />

      <div className="space-y-5 relative z-10">
        {sessions.map((session, index) => {
          const expanded = isExpanded(session.id, index);

          return (
            <div key={session.id} className="flex items-start gap-4 sm:gap-5 group">
              <div aria-hidden="true" className="mt-1 hidden shrink-0 flex-col items-center sm:flex">
                <div
                  className={`flex h-9 w-9 items-center justify-center rounded-lg border transition-all ${
                    index === 0
                      ? 'bg-[#3F5E4D] border-brand-border text-white'
                      : 'bg-surface-muted border-line-emphasis text-ink-ghost group-hover:border-brand-border/50 group-hover:text-brand-text'
                  }`}
                >
                  <span className="font-mono text-[11px] font-bold tabular-nums leading-none">
                    {String(sessions.length - index).padStart(2, '0')}
                  </span>
                </div>
              </div>

              <div className="card-interactive min-w-0 flex-1 rounded-lg border border-line bg-surface hover:border-line-emphasis">
                <div className="relative flex items-start justify-between gap-2 rounded-t-lg border-b border-line-soft px-3 sm:px-5 py-2.5 sm:py-3 bg-surface-raised">
                  <button
                    type="button"
                    onClick={() => toggleExpand(session.id, index)}
                    aria-expanded={expanded}
                    aria-controls={`session-details-${session.id}`}
                    aria-label={`${expanded ? 'Contraer' : 'Expandir'} sesi�n del ${formatDate(session.session_date)}`}
                    className="absolute inset-0 rounded-t-lg hover:bg-surface-hover/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-ring/40"
                  />
                  <div className="flex min-w-0 flex-col sm:flex-row sm:flex-wrap sm:items-center gap-1 sm:gap-4">
                    <div className="flex items-center gap-1.5 text-sm font-semibold text-ink">
                      <Calendar className="h-3.5 w-3.5 text-brand-text" />
                      <span>Sesión del {formatDate(session.session_date)}</span>
                    </div>
                    {session.therapist_name && (
                      <div className="flex items-center gap-1 text-xs text-ink-muted">
                        <User className="h-3 w-3 text-ink-faint" />
                        <span>{session.therapist_name}</span>
                      </div>
                    )}
                    <div className="flex items-center gap-1 text-[11px] text-ink-faint">
                      <Clock className="h-3 w-3" />
                      <span className="font-mono tabular-nums">
                        {formatDateTime(session.created_at)}
                      </span>
                    </div>
                  </div>

                  <div className="relative z-10 ml-auto flex shrink-0 flex-col items-end">
                    <div ref={openMenuId === session.id ? menuRef : undefined} className="relative">
                      <button
                        type="button"
                        onClick={() => {
                          const nextMenuId = openMenuId === session.id ? null : session.id;
                          if (nextMenuId !== null) setRenderedMenuId(nextMenuId);
                          setOpenMenuId(nextMenuId);
                        }}
                        aria-label="Opciones de sesión"
                        aria-expanded={openMenuId === session.id}
                        className="flex h-9 w-9 items-center justify-center rounded-md text-ink-muted hover:bg-surface-hover hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30"
                      >
                        <DotsThreeVertical className="h-5 w-5" />
                      </button>
                      {menuMounted && (openMenuId === session.id || (menuExiting && renderedMenuId === session.id)) && (
                        <div className={`absolute right-0 top-full z-20 min-w-36 rounded-md border border-line bg-surface-raised p-1 shadow-lg ${
                          menuExiting ? 'popover-exit' : 'popover-enter'
                        }`}>
                          <button
                            type="button"
                            onClick={() => { setOpenMenuId(null); onEditSession(session); }}
                            className="flex min-h-10 w-full items-center gap-2 rounded px-2 text-left text-sm text-ink hover:bg-surface-hover"
                          >
                            <PencilSimple className="h-4 w-4" /> Editar
                          </button>
                          <button
                            type="button"
                            onClick={() => { setOpenMenuId(null); onDeleteSession(session); }}
                            className="flex min-h-10 w-full items-center gap-2 rounded px-2 text-left text-sm text-danger-text hover:bg-danger-tint"
                          >
                            <Trash className="h-4 w-4" /> Eliminar
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <SessionTimelineDetails session={session} expanded={expanded} />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
