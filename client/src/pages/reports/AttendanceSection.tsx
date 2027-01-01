import { LoadingStatus } from '../../components/ui/Loading';
import { formatDate, formatPeriod } from './reportUtils';
import type { AttendancePeriod, GroupBy, Overview } from './reportUtils';

interface Props {
  attendance: Overview['attendance'];
  resolvedCount: number;
  groupBy: GroupBy;
  setGroupBy: (value: GroupBy) => void;
  timelineReady: boolean;
  loadingTimeline: boolean;
  timelineError: string;
  onRetry: () => void;
  timeline: AttendancePeriod[];
  maxScheduled: number;
}

export function AttendanceSection({ attendance, resolvedCount, groupBy, setGroupBy, timelineReady, loadingTimeline, timelineError, onRetry, timeline, maxScheduled }: Props) {
  return (
    <section aria-labelledby="attendance-trend-title" className="rounded-lg border border-line bg-surface p-3 sm:p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 id="attendance-trend-title" className="font-semibold text-ink">Citas por periodo</h2>
          <p className="mt-1 text-xs text-ink-muted">
            {attendance.scheduled} citas · {resolvedCount ? `${(attendance.attendance_rate * 100).toFixed(1)}% de asistencia` : 'Sin citas con estado final'}
          </p>
        </div>
        <label className="text-xs font-medium text-ink-muted">
          Intervalo
          <select value={groupBy} onChange={(event) => setGroupBy(event.target.value as GroupBy)} className="ml-2 min-h-9 rounded-md border border-line bg-surface px-2.5 text-sm text-ink focus:border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-ring/20">
            <option value="week">Semana</option>
            <option value="month">Mes</option>
          </select>
        </label>
      </div>
      {!timelineReady ? loadingTimeline
        ? <LoadingStatus label="Cargando tendencia…" className="fade-enter min-h-24 justify-start" />
        : <div role="alert" className="error-enter flex flex-wrap items-center justify-between gap-3 rounded-md bg-danger-tint p-4 text-sm text-danger-text"><span>{timelineError || 'No se pudo cargar la tendencia de citas.'}</span><button type="button" onClick={onRetry} className="font-medium underline underline-offset-2">Reintentar</button></div>
        : timeline.length === 0 || timeline.every((row) => row.scheduled === 0) ? <p className="rounded-md bg-surface-raised p-4 text-sm text-ink-muted">No hay citas en este periodo.</p> : <>
        <ul key={groupBy} className="stagger-list max-h-80 space-y-2 overflow-y-auto pr-1" aria-label={`Citas agrupadas por ${groupBy === 'week' ? 'semana' : 'mes'}`}>
          {timeline.map((row, index) => {
            const open = Math.max(0, row.scheduled - row.completed - row.cancelled - row.no_show);
            const totalWidth = (row.scheduled / maxScheduled) * 100;
            const attendedWidth = row.scheduled ? (row.completed / row.scheduled) * 100 : 0;
            const noShowWidth = row.scheduled ? (row.no_show / row.scheduled) * 100 : 0;
            const cancelledWidth = row.scheduled ? (row.cancelled / row.scheduled) * 100 : 0;
            const openWidth = row.scheduled ? (open / row.scheduled) * 100 : 0;
            const rowDelay = Math.min(index, 7) * 30;
            return <li key={`${row.period}-${row.scheduled}-${row.completed}-${row.no_show}-${row.cancelled}`} className="grid grid-cols-[minmax(0,7rem)_minmax(0,1fr)_2.5rem] items-center gap-2 rounded-md px-1 text-xs transition-colors hover:bg-surface-raised sm:grid-cols-[8rem_minmax(0,1fr)_5rem]">
              <span className="truncate text-ink-muted" title={formatPeriod(row.period, groupBy)}>{groupBy === 'week' && <span className="sm:hidden">Sem. del {formatDate(row.period, { day: 'numeric', month: 'short' })}</span>}<span className={groupBy === 'week' ? 'hidden sm:inline' : ''}>{formatPeriod(row.period, groupBy)}</span></span>
              <div role="img" title={`${row.scheduled} citas · ${row.completed} completadas · ${row.no_show} ausencias · ${row.cancelled} canceladas · ${open} pendientes o confirmadas`} aria-label={`${formatPeriod(row.period, groupBy)}: ${row.scheduled} citas; ${row.completed} completadas, ${row.no_show} ausencias, ${row.cancelled} canceladas y ${open} pendientes o confirmadas`}>
                {row.scheduled === 0 ? <span className="text-[11px] text-ink-faint">Sin citas</span> : <div className="flex h-3 overflow-hidden rounded-full" style={{ width: `${totalWidth}%` }}>
                  <span key={`${row.period}-completed-${row.completed}`} className="report-bar h-full bg-brand-text" style={{ width: `${attendedWidth}%`, animationDelay: `${rowDelay}ms` }} />
                  <span key={`${row.period}-no-show-${row.no_show}`} className="report-bar h-full bg-danger-text" style={{ width: `${noShowWidth}%`, animationDelay: `${rowDelay + 40}ms` }} />
                  <span key={`${row.period}-cancelled-${row.cancelled}`} className="report-bar h-full bg-warning-accent-text" style={{ width: `${cancelledWidth}%`, animationDelay: `${rowDelay + 80}ms` }} />
                  <span key={`${row.period}-open-${open}`} className="report-bar h-full bg-ink-ghost/45" style={{ width: `${openWidth}%`, animationDelay: `${rowDelay + 120}ms` }} />
                </div>}
              </div>
              <span className="text-right tabular-nums text-ink" aria-label={`${row.completed} completadas de ${row.scheduled} citas`} title="Completadas / total">{row.completed}/{row.scheduled}</span>
            </li>;
          })}
        </ul>
        <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1.5 border-t border-line pt-2.5 text-xs text-ink-muted" aria-label="Leyenda de estados">
          <span className="inline-flex items-center gap-1.5 transition-colors hover:text-ink"><i className="h-2 w-2 rounded-full bg-brand-text" />Completadas</span>
          <span className="inline-flex items-center gap-1.5 transition-colors hover:text-ink"><i className="h-2 w-2 rounded-full bg-danger-text" />Ausencias</span>
          <span className="inline-flex items-center gap-1.5 transition-colors hover:text-ink"><i className="h-2 w-2 rounded-full bg-warning-accent-text" />Canceladas</span>
          <span className="inline-flex items-center gap-1.5 transition-colors hover:text-ink"><i className="h-2 w-2 rounded-full bg-ink-ghost/45" />Pendientes o confirmadas</span>
        </div>
        <p className="mt-2 text-xs text-ink-muted">La asistencia se calcula sobre {resolvedCount} citas con estado final.</p>
      </>}
    </section>
  );
}
