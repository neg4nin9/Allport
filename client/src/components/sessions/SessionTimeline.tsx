import { useState } from 'react';
import {
  Calendar,
  Clock,
  User,
  Edit2,
  Trash2,
  ChevronDown,
  ChevronUp,
  FileText,
  Plus,
} from 'lucide-react';
import type { SessionItem } from '../../types/session';

interface SessionTimelineProps {
  sessions: SessionItem[];
  loading?: boolean;
  onNewSession: () => void;
  onEditSession: (session: SessionItem) => void;
  onDeleteSession: (session: SessionItem) => void;
}

export default function SessionTimeline({
  sessions,
  loading = false,
  onNewSession,
  onEditSession,
  onDeleteSession,
}: SessionTimelineProps) {
  // Mantener registro de sesiones desplegadas individualmente (por defecto las 2 más recientes abiertas)
  const [expandedIds, setExpandedIds] = useState<Record<number, boolean>>({});

  const toggleExpand = (id: number) => {
    setExpandedIds((prev) => ({
      ...prev,
      [id]: prev[id] === undefined ? false : !prev[id],
    }));
  };

  const isExpanded = (id: number, index: number) => {
    if (expandedIds[id] !== undefined) {
      return expandedIds[id];
    }
    // Primeras 2 sesiones expandidas por defecto
    return index < 2;
  };

  /* ── Estado de carga ── */
  if (loading) {
    return (
      <div className="space-y-4" role="status" aria-label="Cargando sesiones">
        {[1, 2, 3].map((i) => (
          <div
            key={i}
            className="flex gap-5 rounded-lg border border-line bg-surface p-5 animate-pulse"
          >
            <div className="h-9 w-9 rounded-lg bg-surface-hover flex-shrink-0" />
            <div className="flex-1 space-y-2.5">
              <div className="h-3 w-1/3 rounded bg-surface-hover" />
              <div className="h-16 w-full rounded bg-surface-muted" />
              <div className="h-3 w-1/4 rounded bg-surface-hover" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  /* ── Estado vacío ── */
  if (sessions.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-line-emphasis bg-surface p-12 text-center">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-lg bg-surface-muted border border-line">
          <FileText className="h-6 w-6 text-ink-faint" />
        </div>
        <h4 className="text-sm font-semibold text-ink">
          Sin sesiones clínicas registradas
        </h4>
        <p className="mt-1.5 text-xs text-ink-muted max-w-sm mx-auto leading-relaxed">
          Aún no se han documentado consultas o notas SOAP para este paciente. Agrega la primera
          sesión para iniciar la línea de tiempo clínica.
        </p>
        <button
          type="button"
          onClick={onNewSession}
          className="mt-5 inline-flex items-center gap-1.5 rounded-lg bg-[#3F5E4D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#35503F] active:bg-[#2E4739] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
        >
          <Plus className="h-4 w-4" />
          Registrar Primera Sesión
        </button>
      </div>
    );
  }

  /* ── Tokens SOAP por cuadrante ── */
  const soapMeta = {
    S: { label: 'S', bg: 'bg-surface-muted', border: 'border-line-emphasis', text: 'text-ink-soft', accentBg: 'bg-surface-hover', accentText: 'text-ink-soft' },
    O: { label: 'O', bg: 'bg-success-tint', border: 'border-success-border', text: 'text-brand-deep-text', accentBg: 'bg-success-tint-strong', accentText: 'text-brand-deep-text' },
    A: { label: 'A', bg: 'bg-surface-muted', border: 'border-line-emphasis', text: 'text-warning-deep-text', accentBg: 'bg-warning-tint-strong', accentText: 'text-warning-deep-text' },
    P: { label: 'P', bg: 'bg-surface-elevated', border: 'border-line-emphasis', text: 'text-ink-strong', accentBg: 'bg-surface-chip', accentText: 'text-ink-strong' },
  };

  return (
    <div className="relative">
      {/* Línea vertical cronológica — margen de cuaderno */}
      <div className="absolute left-[17px] sm:left-[19px] top-8 bottom-8 w-px bg-surface-chip -z-0" />

      <div className="space-y-5 relative z-10">
        {sessions.map((session, index) => {
          const expanded = isExpanded(session.id, index);

          return (
            <div key={session.id} className="flex items-start gap-4 sm:gap-5 group">
              {/* Nodo indicador en la línea de tiempo */}
              <div className="flex flex-col items-center flex-shrink-0 mt-1">
                <div
                  className={`flex h-9 w-9 items-center justify-center rounded-lg border transition-all ${
                    index === 0
                      ? 'bg-[#3F5E4D] border-brand-border text-white'
                      : 'bg-surface-muted border-line-emphasis text-ink-ghost group-hover:border-brand-border/50 group-hover:text-brand-text'
                  }`}
                >
                  {/* Número secuencial como folio */}
                  <span className="font-mono text-[11px] font-bold tabular-nums leading-none">
                    {String(sessions.length - index).padStart(2, '0')}
                  </span>
                </div>
                <span className="font-mono text-[9px] text-[#C9C2B8] mt-1 tabular-nums">
                  #{session.id}
                </span>
              </div>

              {/* Tarjeta de sesión — hoja clínica */}
              <div className="flex-1 rounded-lg border border-line bg-surface overflow-hidden hover:border-line-emphasis transition-colors">
                {/* Cabecera */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line-soft px-4 sm:px-5 py-3 bg-surface-raised">
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4">
                    <div className="flex items-center gap-1.5 text-sm font-semibold text-ink" style={{ fontFamily: 'Georgia, serif' }}>
                      <Calendar className="h-3.5 w-3.5 text-brand-text" />
                      <span>Sesión del {session.session_date}</span>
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
                        {new Date(session.created_at).toLocaleDateString()}{' '}
                        {new Date(session.created_at).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                  </div>

                  {/* Acciones */}
                  <div className="flex items-center gap-1 ml-auto">
                    <button
                      type="button"
                      onClick={() => onEditSession(session)}
                      title="Editar Sesión"
                      className="rounded-md p-1.5 text-ink-faint hover:bg-surface-hover hover:text-brand-text active:bg-surface-chip transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30"
                    >
                      <Edit2 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteSession(session)}
                      title="Eliminar Sesión"
                      className="rounded-md p-1.5 text-ink-faint hover:bg-danger-tint hover:text-danger-text active:bg-danger-tint-strong transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger-text/30"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleExpand(session.id)}
                      title={expanded ? 'Colapsar detalles' : 'Expandir detalles'}
                      className="flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold text-ink-muted hover:bg-surface-hover hover:text-ink active:bg-surface-chip transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30"
                    >
                      {expanded ? (
                        <>
                          <span>Ocultar</span>
                          <ChevronUp className="h-3.5 w-3.5" />
                        </>
                      ) : (
                        <>
                          <span>Ver</span>
                          <ChevronDown className="h-3.5 w-3.5" />
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {/* Cuerpo expandido — cuatro cuadrantes SOAP en estética papel */}
                {expanded ? (
                  <div className="p-4 sm:p-5 space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {/* S: Subjetivo */}
                      <div className={`rounded-lg border ${soapMeta.S.border} ${soapMeta.S.bg} p-4 space-y-2`}>
                        <div className="flex items-center gap-2">
                          <span className={`flex h-5 w-5 items-center justify-center rounded bg-[#3F5E4D] text-white font-bold text-[10px] font-mono`}>
                            S
                          </span>
                          <span className="text-[11px] font-semibold tracking-[0.08em] uppercase text-ink-soft">
                            Subjetivo
                          </span>
                        </div>
                        <p className="text-xs text-ink-soft leading-relaxed whitespace-pre-wrap">
                          {session.subjective || (
                            <span className="italic text-ink-faint">Sin observaciones subjetivas</span>
                          )}
                        </p>
                      </div>

                      {/* O: Objetivo */}
                      <div className={`rounded-lg border ${soapMeta.O.border} ${soapMeta.O.bg} p-4 space-y-2`}>
                        <div className="flex items-center gap-2">
                          <span className="flex h-5 w-5 items-center justify-center rounded bg-[#4A7260] text-white font-bold text-[10px] font-mono">
                            O
                          </span>
                          <span className="text-[11px] font-semibold tracking-[0.08em] uppercase text-brand-deep-text">
                            Objetivo
                          </span>
                        </div>
                        <p className="text-xs text-brand-deep-text leading-relaxed whitespace-pre-wrap">
                          {session.objective || (
                            <span className="italic text-brand-soft-text">Sin observaciones objetivas</span>
                          )}
                        </p>
                      </div>

                      {/* A: Evaluación */}
                      <div className={`rounded-lg border ${soapMeta.A.border} ${soapMeta.A.bg} p-4 space-y-2`}>
                        <div className="flex items-center gap-2">
                          <span className="flex h-5 w-5 items-center justify-center rounded bg-[#7A6035] text-white font-bold text-[10px] font-mono">
                            A
                          </span>
                          <span className="text-[11px] font-semibold tracking-[0.08em] uppercase text-warning-deep-text">
                            Evaluación
                          </span>
                        </div>
                        <p className="text-xs text-warning-deep-text leading-relaxed whitespace-pre-wrap">
                          {session.assessment || (
                            <span className="italic text-warning-muted2-text">Sin evaluación diagnóstica</span>
                          )}
                        </p>
                      </div>

                      {/* P: Plan */}
                      <div className={`rounded-lg border ${soapMeta.P.border} ${soapMeta.P.bg} p-4 space-y-2`}>
                        <div className="flex items-center gap-2">
                          <span className="flex h-5 w-5 items-center justify-center rounded bg-[#5C554E] text-white font-bold text-[10px] font-mono">
                            P
                          </span>
                          <span className="text-[11px] font-semibold tracking-[0.08em] uppercase text-ink-strong">
                            Plan
                          </span>
                        </div>
                        <p className="text-xs text-ink-strong leading-relaxed whitespace-pre-wrap">
                          {session.plan || (
                            <span className="italic text-ink-faint">Sin plan de intervención</span>
                          )}
                        </p>
                      </div>
                    </div>

                    {/* Notas adicionales como nota al margen */}
                    {session.general_notes && (
                      <div className="rounded-lg border border-line bg-surface-raised p-3.5 flex items-start gap-2.5 border-l-2 border-l-line-emphasis">
                        <FileText className="h-3.5 w-3.5 text-ink-faint flex-shrink-0 mt-0.5" />
                        <div className="text-xs">
                          <span className="font-semibold tracking-[0.08em] uppercase text-[9px] text-ink-ghost">
                            Notas adicionales
                          </span>
                          <p className="mt-1 text-ink-soft leading-relaxed whitespace-pre-wrap">
                            {session.general_notes}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  /* Resumen compacto colapsado — clic para expandir */
                  <div
                    onClick={() => toggleExpand(session.id)}
                    className="px-4 sm:px-5 py-3 cursor-pointer hover:bg-surface flex flex-wrap items-center gap-3 text-xs text-ink-muted transition-colors"
                  >
                    <div className="flex-1 min-w-[200px] truncate text-ink-soft">
                      <span className="font-semibold text-ink">Resumen: </span>
                      {session.assessment || session.subjective || session.general_notes || 'Detalles registrados'}
                    </div>
                    {/* Sellos SOAP presentes */}
                    <div className="flex items-center gap-1.5 text-[10px]">
                      {session.subjective && (
                        <span className="rounded bg-surface-hover px-1.5 py-0.5 text-ink-soft font-mono font-bold tabular-nums">
                          S
                        </span>
                      )}
                      {session.objective && (
                        <span className="rounded bg-success-tint-strong px-1.5 py-0.5 text-brand-deep-text font-mono font-bold tabular-nums">
                          O
                        </span>
                      )}
                      {session.assessment && (
                        <span className="rounded bg-warning-tint-strong px-1.5 py-0.5 text-warning-deep-text font-mono font-bold tabular-nums">
                          A
                        </span>
                      )}
                      {session.plan && (
                        <span className="rounded bg-surface-chip px-1.5 py-0.5 text-ink-strong font-mono font-bold tabular-nums">
                          P
                        </span>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
