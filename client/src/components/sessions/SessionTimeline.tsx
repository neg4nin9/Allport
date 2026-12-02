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
            className="flex gap-5 rounded-lg border border-[#E6E1D8] bg-[#FDFCFA] p-5 animate-pulse"
          >
            <div className="h-9 w-9 rounded-lg bg-[#EDE9E0] flex-shrink-0" />
            <div className="flex-1 space-y-2.5">
              <div className="h-3 w-1/3 rounded bg-[#EDE9E0]" />
              <div className="h-16 w-full rounded bg-[#F2EEE6]" />
              <div className="h-3 w-1/4 rounded bg-[#EDE9E0]" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  /* ── Estado vacío ── */
  if (sessions.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-[#D5CEC2] bg-[#FDFCFA] p-12 text-center">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-lg bg-[#F2EEE6] border border-[#E6E1D8]">
          <FileText className="h-6 w-6 text-[#A39B91]" />
        </div>
        <h4 className="text-sm font-semibold text-[#2C2824]">
          Sin sesiones clínicas registradas
        </h4>
        <p className="mt-1.5 text-xs text-[#7A7269] max-w-sm mx-auto leading-relaxed">
          Aún no se han documentado consultas o notas SOAP para este paciente. Agrega la primera
          sesión para iniciar la línea de tiempo clínica.
        </p>
        <button
          type="button"
          onClick={onNewSession}
          className="mt-5 inline-flex items-center gap-1.5 rounded-lg bg-[#3F5E4D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#35503F] active:bg-[#2E4739] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3F5E4D]/40 focus-visible:ring-offset-2 focus-visible:ring-offset-[#FDFCFA]"
        >
          <Plus className="h-4 w-4" />
          Registrar Primera Sesión
        </button>
      </div>
    );
  }

  /* ── Tokens SOAP por cuadrante ── */
  const soapMeta = {
    S: { label: 'S', bg: 'bg-[#F2EEE6]', border: 'border-[#DED7C9]', text: 'text-[#5C554E]', accentBg: 'bg-[#EDE9E0]', accentText: 'text-[#5C554E]' },
    O: { label: 'O', bg: 'bg-[#EFF4F0]', border: 'border-[#C9D9CB]', text: 'text-[#2E4739]', accentBg: 'bg-[#DCE9DE]', accentText: 'text-[#2E4739]' },
    A: { label: 'A', bg: 'bg-[#F7F5EE]', border: 'border-[#E0D8C6]', text: 'text-[#5C4A2A]', accentBg: 'bg-[#EDE7D2]', accentText: 'text-[#5C4A2A]' },
    P: { label: 'P', bg: 'bg-[#F4F3F0]', border: 'border-[#D8D3CB]', text: 'text-[#4A4740]', accentBg: 'bg-[#E6E3DC]', accentText: 'text-[#4A4740]' },
  };

  return (
    <div className="relative">
      {/* Línea vertical cronológica — margen de cuaderno */}
      <div className="absolute left-[17px] sm:left-[19px] top-8 bottom-8 w-px bg-[#DED7C9] -z-0" />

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
                      ? 'bg-[#3F5E4D] border-[#3F5E4D] text-white'
                      : 'bg-[#F2EEE6] border-[#DED7C9] text-[#8A8278] group-hover:border-[#3F5E4D]/50 group-hover:text-[#3F5E4D]'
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
              <div className="flex-1 rounded-lg border border-[#E6E1D8] bg-[#FDFCFA] overflow-hidden hover:border-[#D5CEC2] transition-colors">
                {/* Cabecera */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EDE9E0] px-4 sm:px-5 py-3 bg-[#F7F4EE]">
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4">
                    <div className="flex items-center gap-1.5 text-sm font-semibold text-[#2C2824]" style={{ fontFamily: 'Georgia, serif' }}>
                      <Calendar className="h-3.5 w-3.5 text-[#3F5E4D]" />
                      <span>Sesión del {session.session_date}</span>
                    </div>
                    {session.therapist_name && (
                      <div className="flex items-center gap-1 text-xs text-[#7A7269]">
                        <User className="h-3 w-3 text-[#A39B91]" />
                        <span>{session.therapist_name}</span>
                      </div>
                    )}
                    <div className="flex items-center gap-1 text-[11px] text-[#A39B91]">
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
                      className="rounded-md p-1.5 text-[#A39B91] hover:bg-[#EDE9E0] hover:text-[#3F5E4D] active:bg-[#E6E1D8] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3F5E4D]/30"
                    >
                      <Edit2 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteSession(session)}
                      title="Eliminar Sesión"
                      className="rounded-md p-1.5 text-[#A39B91] hover:bg-[#F9ECEA] hover:text-[#8E3B33] active:bg-[#F4DFDC] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8E3B33]/30"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleExpand(session.id)}
                      title={expanded ? 'Colapsar detalles' : 'Expandir detalles'}
                      className="flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold text-[#7A7269] hover:bg-[#EDE9E0] hover:text-[#2C2824] active:bg-[#E6E1D8] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3F5E4D]/30"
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
                          <span className="text-[11px] font-semibold tracking-[0.08em] uppercase text-[#5C554E]">
                            Subjetivo
                          </span>
                        </div>
                        <p className="text-xs text-[#5C554E] leading-relaxed whitespace-pre-wrap">
                          {session.subjective || (
                            <span className="italic text-[#A39B91]">Sin observaciones subjetivas</span>
                          )}
                        </p>
                      </div>

                      {/* O: Objetivo */}
                      <div className={`rounded-lg border ${soapMeta.O.border} ${soapMeta.O.bg} p-4 space-y-2`}>
                        <div className="flex items-center gap-2">
                          <span className="flex h-5 w-5 items-center justify-center rounded bg-[#4A7260] text-white font-bold text-[10px] font-mono">
                            O
                          </span>
                          <span className="text-[11px] font-semibold tracking-[0.08em] uppercase text-[#2E4739]">
                            Objetivo
                          </span>
                        </div>
                        <p className="text-xs text-[#2E4739] leading-relaxed whitespace-pre-wrap">
                          {session.objective || (
                            <span className="italic text-[#7A9B8A]">Sin observaciones objetivas</span>
                          )}
                        </p>
                      </div>

                      {/* A: Evaluación */}
                      <div className={`rounded-lg border ${soapMeta.A.border} ${soapMeta.A.bg} p-4 space-y-2`}>
                        <div className="flex items-center gap-2">
                          <span className="flex h-5 w-5 items-center justify-center rounded bg-[#7A6035] text-white font-bold text-[10px] font-mono">
                            A
                          </span>
                          <span className="text-[11px] font-semibold tracking-[0.08em] uppercase text-[#5C4A2A]">
                            Evaluación
                          </span>
                        </div>
                        <p className="text-xs text-[#5C4A2A] leading-relaxed whitespace-pre-wrap">
                          {session.assessment || (
                            <span className="italic text-[#A09070]">Sin evaluación diagnóstica</span>
                          )}
                        </p>
                      </div>

                      {/* P: Plan */}
                      <div className={`rounded-lg border ${soapMeta.P.border} ${soapMeta.P.bg} p-4 space-y-2`}>
                        <div className="flex items-center gap-2">
                          <span className="flex h-5 w-5 items-center justify-center rounded bg-[#5C554E] text-white font-bold text-[10px] font-mono">
                            P
                          </span>
                          <span className="text-[11px] font-semibold tracking-[0.08em] uppercase text-[#4A4740]">
                            Plan
                          </span>
                        </div>
                        <p className="text-xs text-[#4A4740] leading-relaxed whitespace-pre-wrap">
                          {session.plan || (
                            <span className="italic text-[#A39B91]">Sin plan de intervención</span>
                          )}
                        </p>
                      </div>
                    </div>

                    {/* Notas adicionales como nota al margen */}
                    {session.general_notes && (
                      <div className="rounded-lg border border-[#E6E1D8] bg-[#F7F4EE] p-3.5 flex items-start gap-2.5 border-l-2 border-l-[#C9C2B8]">
                        <FileText className="h-3.5 w-3.5 text-[#A39B91] flex-shrink-0 mt-0.5" />
                        <div className="text-xs">
                          <span className="font-semibold tracking-[0.08em] uppercase text-[9px] text-[#8A8278]">
                            Notas adicionales
                          </span>
                          <p className="mt-1 text-[#5C554E] leading-relaxed whitespace-pre-wrap">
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
                    className="px-4 sm:px-5 py-3 cursor-pointer hover:bg-[#FCFAF6] flex flex-wrap items-center gap-3 text-xs text-[#7A7269] transition-colors"
                  >
                    <div className="flex-1 min-w-[200px] truncate text-[#5C554E]">
                      <span className="font-semibold text-[#2C2824]">Resumen: </span>
                      {session.assessment || session.subjective || session.general_notes || 'Detalles registrados'}
                    </div>
                    {/* Sellos SOAP presentes */}
                    <div className="flex items-center gap-1.5 text-[10px]">
                      {session.subjective && (
                        <span className="rounded bg-[#EDE9E0] px-1.5 py-0.5 text-[#5C554E] font-mono font-bold tabular-nums">
                          S
                        </span>
                      )}
                      {session.objective && (
                        <span className="rounded bg-[#DCE9DE] px-1.5 py-0.5 text-[#2E4739] font-mono font-bold tabular-nums">
                          O
                        </span>
                      )}
                      {session.assessment && (
                        <span className="rounded bg-[#EDE7D2] px-1.5 py-0.5 text-[#5C4A2A] font-mono font-bold tabular-nums">
                          A
                        </span>
                      )}
                      {session.plan && (
                        <span className="rounded bg-[#E6E3DC] px-1.5 py-0.5 text-[#4A4740] font-mono font-bold tabular-nums">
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
