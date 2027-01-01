import { FileTextIcon as FileText } from '@phosphor-icons/react';
import type { SessionItem } from '../../types/session';
import DynamicCollapsible from '../ui/DynamicCollapsible';

interface SessionTimelineDetailsProps {
  session: SessionItem;
  expanded: boolean;
}

export default function SessionTimelineDetails({ session, expanded }: SessionTimelineDetailsProps) {
  const soapMeta = {
    S: { label: 'S', bg: 'bg-surface-muted', border: 'border-line-emphasis', text: 'text-ink-soft', accentBg: 'bg-surface-hover', accentText: 'text-ink-soft' },
    O: { label: 'O', bg: 'bg-success-tint', border: 'border-success-border', text: 'text-brand-deep-text', accentBg: 'bg-success-tint-strong', accentText: 'text-brand-deep-text' },
    A: { label: 'A', bg: 'bg-surface-muted', border: 'border-line-emphasis', text: 'text-warning-deep-text', accentBg: 'bg-warning-tint-strong', accentText: 'text-warning-deep-text' },
    P: { label: 'P', bg: 'bg-surface-elevated', border: 'border-line-emphasis', text: 'text-ink-strong', accentBg: 'bg-surface-chip', accentText: 'text-ink-strong' },
  };

  return (
    <>
    <div id={`session-details-${session.id}`}>
      <DynamicCollapsible open={expanded}>
        <div className="p-3 sm:p-5 space-y-2 sm:space-y-4">
      {(session.subjective?.trim() || session.objective?.trim() || session.assessment?.trim() || session.plan?.trim()) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 sm:gap-3">
          {session.subjective?.trim() && (
            <div className={`rounded-lg border ${soapMeta.S.border} ${soapMeta.S.bg} p-2.5 sm:p-4 space-y-1 sm:space-y-2`}>
              <div className="flex items-center gap-2">
                <span className={`flex h-5 w-5 items-center justify-center rounded bg-surface-hover text-ink-soft font-bold text-[10px] font-mono`}>
                  S
                </span>
                <span className="text-[11px] font-semibold tracking-[0.08em] uppercase text-ink-soft">
                  Subjetivo
                </span>
              </div>
              <p className="text-xs text-ink-soft leading-relaxed whitespace-pre-wrap">
                {session.subjective}
              </p>
          </div>
          )}

          {session.objective?.trim() && (
            <div className={`rounded-lg border ${soapMeta.O.border} ${soapMeta.O.bg} p-2.5 sm:p-4 space-y-1 sm:space-y-2`}>
              <div className="flex items-center gap-2">
                <span className="flex h-5 w-5 items-center justify-center rounded bg-[#4A7260] text-white font-bold text-[10px] font-mono">
                  O
                </span>
                <span className="text-[11px] font-semibold tracking-[0.08em] uppercase text-brand-deep-text">
                  Objetivo
                </span>
              </div>
              <p className="text-xs text-brand-deep-text leading-relaxed whitespace-pre-wrap">
                {session.objective}
              </p>
          </div>
          )}

          {session.assessment?.trim() && (
            <div className={`rounded-lg border ${soapMeta.A.border} ${soapMeta.A.bg} p-2.5 sm:p-4 space-y-1 sm:space-y-2`}>
              <div className="flex items-center gap-2">
                <span className="flex h-5 w-5 items-center justify-center rounded bg-[#7A6035] text-white font-bold text-[10px] font-mono">
                  A
                </span>
                <span className="text-[11px] font-semibold tracking-[0.08em] uppercase text-warning-deep-text">
                  Evaluación
                </span>
              </div>
              <p className="text-xs text-warning-deep-text leading-relaxed whitespace-pre-wrap">
                {session.assessment}
              </p>
          </div>
          )}

          {session.plan?.trim() && (
            <div className={`rounded-lg border ${soapMeta.P.border} ${soapMeta.P.bg} p-2.5 sm:p-4 space-y-1 sm:space-y-2`}>
              <div className="flex items-center gap-2">
                <span className="flex h-5 w-5 items-center justify-center rounded bg-[#5C554E] text-white font-bold text-[10px] font-mono">
                  P
                </span>
                <span className="text-[11px] font-semibold tracking-[0.08em] uppercase text-ink-strong">
                  Plan
                </span>
              </div>
              <p className="text-xs text-ink-strong leading-relaxed whitespace-pre-wrap">
                {session.plan}
              </p>
          </div>
          )}
        </div>
      )}

      {session.general_notes?.trim() && (
        <div className="rounded-lg border border-line bg-surface-raised p-2.5 sm:p-3.5 flex items-start gap-2 border-l-2 border-l-line-emphasis">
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
      </DynamicCollapsible>
    </div>
    {!expanded && (
    <div
      className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm text-ink-muted sm:px-5"
    >
      <div className="min-w-0 flex-1 break-words text-ink-soft">
        <span className="font-semibold text-ink">Resumen: </span>
        {session.assessment || session.subjective || session.general_notes || 'Detalles registrados'}
      </div>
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
    </>
  );
}
