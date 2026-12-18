import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarCheck2,
  ChevronDown,
  Download,
  FileText,
  Loader2,
  RefreshCw,
  Target,
  UsersRound,
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { api } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { usePageMeta } from '../../hooks/usePageMeta';

interface Overview {
  attendance: {
    scheduled: number;
    completed: number;
    cancelled: number;
    no_show: number;
    attendance_rate: number;
  };
  goals: { pending: number; in_progress: number; achieved: number };
  workload: Array<{
    therapist_id: number;
    therapist_name: string;
    completed_appointments: number;
    soap_sessions: number;
    active_patients: number;
  }>;
}

interface AdherencePatient {
  id: number;
  first_name: string;
  last_name: string;
  session_frequency_weeks: number | null;
  last_session: string | null;
}

interface Therapist { id: number; full_name: string }

interface AttendancePeriod {
  period: string;
  scheduled: number;
  completed: number;
  cancelled: number;
  no_show: number;
}

type RangePreset = '30' | '90' | '365' | 'custom';
type GroupBy = 'week' | 'month';

const LOCALE = 'es-CR';
const dateKey = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

function initialRange(days: number) {
  const end = new Date();
  const start = new Date(end);
  start.setDate(start.getDate() - days + 1);
  return { from: dateKey(start), to: dateKey(end) };
}

function dateFromKey(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year, month - 1, day, 12);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day
    ? date
    : null;
}

function formatDate(value: string | null, options: Intl.DateTimeFormatOptions = {
  day: 'numeric', month: 'short', year: 'numeric',
}) {
  if (!value) return '—';
  const date = dateFromKey(value.slice(0, 10));
  return date ? date.toLocaleDateString(LOCALE, options) : '—';
}

function formatPeriod(value: string, groupBy: GroupBy) {
  if (groupBy === 'month') {
    return formatDate(`${value}-01`, { month: 'long', year: 'numeric' });
  }
  return `Semana del ${formatDate(value, { day: 'numeric', month: 'short' })}`;
}

function wholeDaysBetween(from: string, to: string) {
  const first = dateFromKey(from);
  const last = dateFromKey(to);
  if (!first || !last) return null;
  const firstUtc = Date.UTC(first.getFullYear(), first.getMonth(), first.getDate());
  const lastUtc = Date.UTC(last.getFullYear(), last.getMonth(), last.getDate());
  return Math.floor((lastUtc - firstUtc) / 86_400_000);
}

function percentage(part: number, total: number) {
  return total ? `${Math.round((part / total) * 100)}%` : '—';
}

function statusForPatient(patient: AdherencePatient, today: string) {
  const daysSince = patient.last_session
    ? wholeDaysBetween(patient.last_session.slice(0, 10), today)
    : null;
  const cadenceDays = patient.session_frequency_weeks
    ? patient.session_frequency_weeks * 7
    : null;
  const overdue = daysSince !== null && cadenceDays !== null && daysSince > cadenceDays;

  if (!patient.last_session) {
    return {
      label: 'Sin sesión registrada',
      style: 'border-warning-border bg-warning-tint text-warning-text',
      priority: 0,
      overdue: false,
      daysSince,
    };
  }
  if (overdue) {
    return {
      label: 'Frecuencia superada',
      style: 'border-danger-border bg-danger-tint text-danger-text',
      priority: 1,
      overdue: true,
      daysSince,
    };
  }
  if (!patient.session_frequency_weeks) {
    return {
      label: 'Sin frecuencia definida',
      style: 'border-line bg-surface-raised text-ink-muted',
      priority: 2,
      overdue: false,
      daysSince,
    };
  }
  return {
    label: 'Sin cita próxima',
    style: 'border-brand-border/40 bg-success-tint text-brand-deep-text',
    priority: 3,
    overdue: false,
    daysSince,
  };
}

export default function ReportsPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const initial = useMemo(() => initialRange(30), []);
  const [preset, setPreset] = useState<RangePreset>('30');
  const [from, setFrom] = useState(initial.from);
  const [to, setTo] = useState(initial.to);
  const [draftFrom, setDraftFrom] = useState(initial.from);
  const [draftTo, setDraftTo] = useState(initial.to);
  const [therapistId, setTherapistId] = useState('');
  const [therapists, setTherapists] = useState<Therapist[]>([]);
  const [overview, setOverview] = useState<Overview | null>(null);
  const [patients, setPatients] = useState<AdherencePatient[]>([]);
  const [timeline, setTimeline] = useState<AttendancePeriod[]>([]);
  const [groupBy, setGroupBy] = useState<GroupBy>('week');
  const [loadingSummary, setLoadingSummary] = useState(true);
  const [loadingTimeline, setLoadingTimeline] = useState(true);
  const [summaryError, setSummaryError] = useState('');
  const [timelineError, setTimelineError] = useState('');
  const [retryKey, setRetryKey] = useState(0);
  const [loadedFilterQuery, setLoadedFilterQuery] = useState('');
  const [loadedTimelineQuery, setLoadedTimelineQuery] = useState('');
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  const [showAllPatients, setShowAllPatients] = useState(false);

  usePageMeta('Reportes clínicos', 'Asistencia, continuidad de atención y objetivos terapéuticos.');

  const rangeIsValid = Boolean(dateFromKey(from) && dateFromKey(to) && from <= to);
  const rangeError = !from || !to
    ? 'Selecciona una fecha de inicio y una fecha de cierre.'
    : !dateFromKey(from) || !dateFromKey(to)
      ? 'El rango contiene una fecha no válida.'
      : from > to
        ? 'La fecha inicial debe ser igual o anterior a la fecha final.'
        : '';
  const draftRangeError = !draftFrom || !draftTo
    ? 'Selecciona las dos fechas.'
    : !dateFromKey(draftFrom) || !dateFromKey(draftTo)
      ? 'El rango contiene una fecha no válida.'
      : draftFrom > draftTo
        ? 'La fecha inicial debe ser igual o anterior a la fecha final.'
        : '';

  const filterQuery = useMemo(() => {
    const params = new URLSearchParams({ from, to });
    if (therapistId && isAdmin) params.set('therapistId', therapistId);
    return params.toString();
  }, [from, to, therapistId, isAdmin]);
  const timelineQuery = useMemo(() => `${filterQuery}&groupBy=${groupBy}`, [filterQuery, groupBy]);

  useEffect(() => {
    if (!isAdmin) return;
    let active = true;
    api.get<{ data: Therapist[]; total: number }>('/users?limit=200&offset=0&role=therapist')
      .then((result) => { if (active) setTherapists(result.data); })
      .catch(() => { if (active) setTherapists([]); });
    return () => { active = false; };
  }, [isAdmin]);

  useEffect(() => {
    if (!rangeIsValid) {
      setLoadingSummary(false);
      return;
    }

    let active = true;
    setLoadingSummary(true);
    setSummaryError('');
    Promise.all([
      api.get<Overview>(`/reports/overview?${filterQuery}`),
      api.get<{ data: AdherencePatient[] }>(`/reports/adherence?${filterQuery}`),
    ])
      .then(([summary, adherence]) => {
        if (!active) return;
        setOverview(summary);
        setPatients(adherence.data);
        setLoadedFilterQuery(filterQuery);
        setUpdatedAt(new Date());
      })
      .catch((cause) => {
        if (active) setSummaryError(cause instanceof Error ? cause.message : 'No se pudieron cargar los datos del reporte.');
      })
      .finally(() => { if (active) setLoadingSummary(false); });

    return () => { active = false; };
  }, [filterQuery, rangeIsValid, retryKey]);

  useEffect(() => {
    if (!rangeIsValid) {
      setLoadingTimeline(false);
      return;
    }

    let active = true;
    setLoadingTimeline(true);
    setTimelineError('');
    api.get<{ data: AttendancePeriod[] }>(`/reports/attendance?${timelineQuery}`)
      .then((attendance) => {
        if (!active) return;
        setTimeline(attendance.data);
        setLoadedTimelineQuery(timelineQuery);
      })
      .catch((cause) => {
        if (active) setTimelineError(cause instanceof Error ? cause.message : 'No se pudo cargar la tendencia de citas.');
      })
      .finally(() => { if (active) setLoadingTimeline(false); });

    return () => { active = false; };
  }, [timelineQuery, rangeIsValid, retryKey]);

  const reportReady = Boolean(overview && loadedFilterQuery === filterQuery && rangeIsValid);
  const timelineReady = loadedTimelineQuery === timelineQuery && rangeIsValid;
  const loading = loadingSummary || loadingTimeline;
  const attendance = overview?.attendance;
  const resolvedCount = attendance
    ? attendance.completed + attendance.cancelled + attendance.no_show
    : 0;
  const notFinalized = attendance ? Math.max(0, attendance.scheduled - resolvedCount) : 0;
  const goalsTotal = overview
    ? overview.goals.pending + overview.goals.in_progress + overview.goals.achieved
    : 0;
  const today = dateKey(new Date());

  const followUps = useMemo(() => patients
    .map((patient) => ({ patient, status: statusForPatient(patient, today) }))
    .sort((left, right) => left.status.priority - right.status.priority
      || (right.status.daysSince ?? -1) - (left.status.daysSince ?? -1)
      || left.patient.last_name.localeCompare(right.patient.last_name, LOCALE)), [patients, today]);
  const overduePatients = followUps.filter((item) => item.status.overdue).length;
  const visibleFollowUps = showAllPatients ? followUps : followUps.slice(0, 8);
  const maxScheduled = timeline.reduce((max, row) => Math.max(max, row.scheduled), 1);
  const workload = useMemo(() => {
    if (!overview) return [];
    return therapistId
      ? overview.workload.filter((row) => row.therapist_id === Number(therapistId))
      : overview.workload;
  }, [overview, therapistId]);

  function changePreset(value: RangePreset) {
    setPreset(value);
    if (value === 'custom') {
      setDraftFrom(from);
      setDraftTo(to);
      return;
    }
    const range = initialRange(Number(value));
    setFrom(range.from);
    setTo(range.to);
    setDraftFrom(range.from);
    setDraftTo(range.to);
    setGroupBy(value === '365' ? 'month' : 'week');
  }

  function applyCustomRange() {
    if (draftRangeError) return;
    setFrom(draftFrom);
    setTo(draftTo);
    const days = wholeDaysBetween(draftFrom, draftTo) ?? 0;
    setGroupBy(days > 120 ? 'month' : 'week');
  }

  function exportCsv() {
    const params = new URLSearchParams({ from, to });
    if (therapistId && isAdmin) params.set('therapistId', therapistId);
    window.location.assign(`/api/reports/export.csv?${params.toString()}`);
  }

  function exportPdf() {
    if (!overview || !reportReady || !timelineReady) return;
    const document = new jsPDF();
    const printable = document as jsPDF & { lastAutoTable?: { finalY: number } };
    document.setProperties({ title: 'Reporte clínico', subject: `Actividad del ${from} al ${to}` });
    document.setFontSize(18);
    document.text('Reporte clínico', 14, 18);
    document.setFontSize(10);
    document.text(`Periodo de actividad: ${formatDate(from)} al ${formatDate(to)}`, 14, 26);
    if (therapistId && isAdmin) {
      const therapistName = therapists.find((therapist) => therapist.id === Number(therapistId))?.full_name;
      if (therapistName) document.text(`Terapeuta: ${therapistName}`, 14, 32);
    }

    let cursor = therapistId && isAdmin ? 40 : 34;
    const addSection = (title: string) => {
      if (cursor > 270) {
        document.addPage();
        cursor = 20;
      }
      document.setFontSize(12);
      document.text(title, 14, cursor);
      cursor += 4;
    };
    const addTable = (head: string[], body: string[][]) => {
      const startY = cursor;
      autoTable(document, {
        startY,
        head: [head],
        body,
        theme: 'grid',
        styles: { font: 'helvetica', fontSize: 9, cellPadding: 2.5 },
        headStyles: { fillColor: [63, 94, 77], textColor: [255, 255, 255] },
        margin: { left: 14, right: 14 },
      });
      cursor = (printable.lastAutoTable?.finalY ?? startY + 12) + 9;
    };

    addSection('Resultados de citas');
    addTable(['Indicador', 'Resultado'], [
      ['Citas en el periodo', String(attendance?.scheduled ?? 0)],
      ['Completadas', String(attendance?.completed ?? 0)],
      ['Tasa de asistencia', resolvedCount ? `${percentage(attendance?.completed ?? 0, resolvedCount)} (${attendance?.completed ?? 0} de ${resolvedCount})` : 'Sin citas con estado final'],
      ['Ausencias', String(attendance?.no_show ?? 0)],
      ['Canceladas', String(attendance?.cancelled ?? 0)],
      ['Pendientes o confirmadas', String(notFinalized)],
    ]);

    addSection(`Citas por ${groupBy === 'week' ? 'semana' : 'mes'}`);
    addTable(['Periodo', 'Total', 'Completadas', 'Ausencias', 'Canceladas'], timeline.length
      ? timeline.map((row) => [formatPeriod(row.period, groupBy), row.scheduled, row.completed, row.no_show, row.cancelled].map(String))
      : [['Sin citas en este periodo', '0', '0', '0', '0']]);

    addSection('Objetivos terapéuticos · estado actual');
    addTable(['Estado', 'Cantidad'], [
      ['En progreso', String(overview.goals.in_progress)],
      ['Pendientes', String(overview.goals.pending)],
      ['Alcanzados', String(overview.goals.achieved)],
      ['Total registrado', String(goalsTotal)],
    ]);

    addSection(`Seguimiento al ${formatDate(today)}`);
    addTable(['Paciente', 'Última sesión', 'Frecuencia', 'Revisión'], followUps.length
      ? followUps.map(({ patient, status }) => [
          `${patient.first_name} ${patient.last_name}`,
          formatDate(patient.last_session),
          patient.session_frequency_weeks ? `Cada ${patient.session_frequency_weeks} semanas` : 'Sin definir',
          status.label,
        ])
      : [['No hay pacientes activos sin cita próxima', '—', '—', '—']]);

    if (isAdmin && workload.length) {
      addSection('Carga por terapeuta');
      addTable(['Terapeuta', 'Citas completadas', 'Sesiones', 'Pacientes activos'], workload.map((row) => [
        row.therapist_name,
        String(row.completed_appointments),
        String(row.soap_sessions),
        String(row.active_patients),
      ]));
    }
    document.save(`reporte-clinico_${from}_${to}.pdf`);
  }

  return (
    <div className="space-y-6 pb-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <p className="mb-1 text-xs font-semibold uppercase tracking-[0.12em] text-brand-text">Actividad clínica</p>
          <h1 className="page-title">Reportes clínicos</h1>
          <p className="mt-1 text-sm text-ink-muted">Asistencia, continuidad de atención y objetivos terapéuticos.</p>
        </div>
        <details className="group relative">
          <summary aria-label="Opciones de exportación" className="inline-flex min-h-10 cursor-pointer list-none items-center gap-2 rounded-md border border-line bg-surface px-3.5 text-sm font-medium text-ink transition-colors hover:bg-surface-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 [&::-webkit-details-marker]:hidden">
            <Download className="h-4 w-4" />Exportar<ChevronDown className="h-4 w-4 text-ink-muted transition-transform group-open:rotate-180" />
          </summary>
          <div className="absolute right-0 z-20 mt-2 w-56 rounded-md border border-line bg-surface p-1.5 shadow-lg">
            <button type="button" onClick={(event) => { event.currentTarget.closest('details')?.removeAttribute('open'); exportPdf(); }} disabled={!reportReady || !timelineReady} className="flex w-full items-center gap-2 rounded px-3 py-2 text-left text-sm text-ink hover:bg-surface-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 disabled:cursor-not-allowed disabled:opacity-50">
              <FileText className="h-4 w-4 text-ink-muted" />PDF · reporte completo
            </button>
            <button type="button" onClick={(event) => { event.currentTarget.closest('details')?.removeAttribute('open'); exportCsv(); }} disabled={!reportReady} className="flex w-full items-center gap-2 rounded px-3 py-2 text-left text-sm text-ink hover:bg-surface-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 disabled:cursor-not-allowed disabled:opacity-50">
              <Download className="h-4 w-4 text-ink-muted" />CSV · citas y seguimiento
            </button>
          </div>
        </details>
      </header>

      <section aria-label="Filtros de reportes" className="flex flex-col gap-3 rounded-lg border border-line bg-surface p-4 sm:flex-row sm:flex-wrap sm:items-end">
        <label className="min-w-0 text-xs font-medium text-ink-muted sm:w-48">
          Periodo
          <select value={preset} onChange={(event) => changePreset(event.target.value as RangePreset)} className="mt-1 block min-h-10 w-full rounded-md border border-line bg-surface px-3 py-2 text-sm text-ink focus:border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-ring/20">
            <option value="30">Últimos 30 días</option>
            <option value="90">Últimos 90 días</option>
            <option value="365">Últimos 12 meses</option>
            <option value="custom">Personalizado</option>
          </select>
        </label>
        {preset === 'custom' && <>
          <label className="min-w-0 text-xs font-medium text-ink-muted sm:w-44">
            Desde
            <input type="date" value={draftFrom} onChange={(event) => setDraftFrom(event.target.value)} className="mt-1 block min-h-10 w-full rounded-md border border-line bg-surface px-3 py-2 text-sm text-ink focus:border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-ring/20" />
          </label>
          <label className="min-w-0 text-xs font-medium text-ink-muted sm:w-44">
            Hasta
            <input type="date" value={draftTo} onChange={(event) => setDraftTo(event.target.value)} className="mt-1 block min-h-10 w-full rounded-md border border-line bg-surface px-3 py-2 text-sm text-ink focus:border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-ring/20" />
          </label>
        </>}
        {isAdmin && <label className="min-w-0 text-xs font-medium text-ink-muted sm:w-56">
          Terapeuta
          <select value={therapistId} onChange={(event) => setTherapistId(event.target.value)} className="mt-1 block min-h-10 w-full rounded-md border border-line bg-surface px-3 py-2 text-sm text-ink focus:border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-ring/20">
            <option value="">Todos los terapeutas</option>
            {therapists.map((therapist) => <option key={therapist.id} value={therapist.id}>{therapist.full_name}</option>)}
          </select>
        </label>}
        {preset === 'custom' && <button type="button" onClick={applyCustomRange} disabled={Boolean(draftRangeError) || !rangeIsValid || loading} className="inline-flex min-h-10 items-center justify-center rounded-md bg-brand-text px-3.5 text-sm font-medium text-white transition-colors hover:bg-brand-deep-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 disabled:cursor-not-allowed disabled:opacity-50">
          Aplicar fechas
        </button>}
        <button type="button" onClick={() => setRetryKey((value) => value + 1)} disabled={!rangeIsValid || loading} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md border border-line bg-surface px-3 text-sm font-medium text-ink transition-colors hover:bg-surface-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 disabled:cursor-not-allowed disabled:opacity-50" aria-label="Actualizar reportes">
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />Actualizar
        </button>
        {preset === 'custom' && draftRangeError && <p role="alert" className="w-full text-sm text-danger-text">{draftRangeError}</p>}
        {preset === 'custom' && !draftRangeError && (draftFrom !== from || draftTo !== to)
          ? <p className="w-full text-xs text-ink-muted">Se muestra {formatDate(from)} – {formatDate(to)}; aplica las fechas nuevas para actualizar.</p>
          : <p className="w-full text-xs text-ink-muted">Periodo aplicado: {formatDate(from)} – {formatDate(to)}</p>}
      </section>

      {rangeError && <div role="alert" className="rounded-md border border-danger-border bg-danger-tint p-3 text-sm text-danger-text">
        {rangeError}
      </div>}
      {summaryError && <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-danger-border bg-danger-tint p-3 text-sm text-danger-text">
        <span>{summaryError}</span>
        <button type="button" onClick={() => setRetryKey((value) => value + 1)} className="rounded-md border border-danger-border px-3 py-1.5 font-medium hover:bg-danger-tint-strong">Reintentar</button>
      </div>}

      {rangeIsValid && !reportReady && loadingSummary && <div className="flex min-h-48 items-center justify-center gap-2 text-sm text-ink-muted" role="status">
        <Loader2 className="h-4 w-4 animate-spin text-brand-text" />Cargando actividad del periodo…
      </div>}

      {reportReady && overview && attendance && <>
        <section aria-labelledby="follow-up-title" className="overflow-hidden rounded-lg border border-line bg-surface">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line p-5">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 rounded-md border border-line bg-surface-raised p-2 text-brand-text"><UsersRound className="h-4 w-4" /></div>
              <div>
                <h2 id="follow-up-title" className="font-semibold text-ink">Continuidad de atención</h2>
                <p className="mt-1 text-xs text-ink-muted">Pacientes activos sin cita futura registrada · datos de hoy.</p>
              </div>
            </div>
            {followUps.length > 0 && <div className="text-right text-xs text-ink-muted">
              <p><span className="font-semibold tabular-nums text-ink">{followUps.length}</span> sin cita próxima</p>
              <p className={overduePatients ? 'text-danger-text' : ''}>{overduePatients} con frecuencia superada</p>
            </div>}
          </div>
          {followUps.length === 0 ? <div className="p-5">
            <p className="text-sm font-medium text-ink">Sin revisiones de agenda pendientes</p>
            <p className="mt-1 text-sm text-ink-muted">Todos los pacientes activos tienen una cita futura registrada.</p>
          </div> : <>
            <div className="hidden grid-cols-[minmax(12rem,1fr)_9rem_10rem_minmax(10rem,auto)] gap-3 bg-surface-raised px-5 py-2 text-xs font-medium text-ink-muted xl:grid">
              <span>Paciente</span><span>Última sesión</span><span>Frecuencia</span><span>Agenda</span>
            </div>
            <div className="divide-y divide-line">
              {visibleFollowUps.map(({ patient, status }) => <article key={patient.id} className="grid gap-3 px-5 py-4 xl:grid-cols-[minmax(12rem,1fr)_9rem_10rem_minmax(10rem,auto)] xl:items-center">
                <div className="min-w-0">
                  <Link className="truncate text-sm font-medium text-brand-text hover:underline focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40" to={`/pacientes/${patient.id}`}>
                    {patient.first_name} {patient.last_name}
                  </Link>
                </div>
                <div>
                  <p className="text-[11px] font-medium text-ink-muted xl:hidden">Última sesión</p>
                  <p className="mt-0.5 text-sm text-ink">{formatDate(patient.last_session)}</p>
                </div>
                <div>
                  <p className="text-[11px] font-medium text-ink-muted xl:hidden">Frecuencia</p>
                  <p className="mt-0.5 text-sm text-ink">{patient.session_frequency_weeks ? `Cada ${patient.session_frequency_weeks} semanas` : 'Sin definir'}</p>
                </div>
                <span className={`inline-flex w-fit items-center rounded-full border px-2.5 py-1 text-xs font-medium ${status.style}`}>{status.label}</span>
              </article>)}
            </div>
            {followUps.length > 5 && <div className="border-t border-line px-5 py-3">
              <button type="button" onClick={() => setShowAllPatients((value) => !value)} className="text-sm font-medium text-brand-text hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40">
                {showAllPatients ? 'Mostrar menos' : `Ver los ${followUps.length} pacientes`}
              </button>
            </div>}
            <p className="border-t border-line bg-surface-raised/50 px-5 py-3 text-xs leading-relaxed text-ink-muted">
              La frecuencia se compara con los días desde la última sesión. Es una señal para revisar la agenda, no una valoración clínica.
            </p>
          </>}
        </section>

        <section aria-labelledby="activity-summary-title" className="rounded-lg border border-line bg-surface p-4 sm:p-5">
          <h2 id="activity-summary-title" className="sr-only">Resumen de actividad del periodo</h2>
          <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <div className="min-w-0 rounded-md bg-surface-raised p-3.5">
              <dt className="text-xs font-medium text-ink-muted">Citas completadas</dt>
              <dd className="mt-1 text-2xl font-semibold tabular-nums text-ink">{attendance.completed}</dd>
              <p className="mt-0.5 text-xs text-ink-muted">de {attendance.scheduled} citas registradas</p>
            </div>
            <div className="min-w-0 rounded-md bg-surface-raised p-3.5">
              <dt className="text-xs font-medium text-ink-muted">Tasa de asistencia</dt>
              <dd className="mt-1 text-2xl font-semibold tabular-nums text-ink">{resolvedCount ? `${(attendance.attendance_rate * 100).toFixed(1)}%` : '—'}</dd>
              <p className="mt-0.5 text-xs text-ink-muted">de {resolvedCount} citas con estado final</p>
            </div>
            <div className="min-w-0 rounded-md bg-surface-raised p-3.5">
              <dt className="text-xs font-medium text-ink-muted">Ausencias</dt>
              <dd className="mt-1 text-2xl font-semibold tabular-nums text-ink">{attendance.no_show}</dd>
              <p className="mt-0.5 text-xs text-ink-muted">{percentage(attendance.no_show, resolvedCount)} de estados finales</p>
            </div>
            <div className="min-w-0 rounded-md bg-surface-raised p-3.5">
              <dt className="text-xs font-medium text-ink-muted">Canceladas</dt>
              <dd className="mt-1 text-2xl font-semibold tabular-nums text-ink">{attendance.cancelled}</dd>
              <p className="mt-0.5 text-xs text-ink-muted">{percentage(attendance.cancelled, resolvedCount)} de estados finales</p>
            </div>
          </dl>
          <p className="mt-3 border-t border-line pt-3 text-xs text-ink-muted">
            {notFinalized} citas pendientes o confirmadas; se excluyen del cálculo de asistencia.
          </p>
        </section>

        <div className="grid gap-5 xl:grid-cols-[minmax(0,1.7fr)_minmax(18rem,0.8fr)]">
          <section aria-labelledby="attendance-trend-title" className="rounded-lg border border-line bg-surface p-5">
            <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 id="attendance-trend-title" className="font-semibold text-ink">Citas por periodo</h2>
                <p className="mt-1 text-xs text-ink-muted">El ancho compara el volumen; los colores muestran el estado.</p>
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
              ? <div className="flex min-h-24 items-center gap-2 text-sm text-ink-muted" role="status"><Loader2 className="h-4 w-4 animate-spin text-brand-text" />Cargando tendencia…</div>
              : <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-danger-tint p-4 text-sm text-danger-text"><span>{timelineError || 'No se pudo cargar la tendencia de citas.'}</span><button type="button" onClick={() => setRetryKey((value) => value + 1)} className="font-medium underline underline-offset-2">Reintentar</button></div>
              : timeline.length === 0 || timeline.every((row) => row.scheduled === 0) ? <p className="rounded-md bg-surface-raised p-4 text-sm text-ink-muted">No hay citas en este periodo.</p> : <>
              <ul className="max-h-80 space-y-3 overflow-y-auto pr-1" aria-label={`Citas agrupadas por ${groupBy === 'week' ? 'semana' : 'mes'}`}>
                {timeline.map((row) => {
                  const open = Math.max(0, row.scheduled - row.completed - row.cancelled - row.no_show);
                  const totalWidth = (row.scheduled / maxScheduled) * 100;
                  const attendedWidth = (row.completed / row.scheduled) * 100;
                  const noShowWidth = (row.no_show / row.scheduled) * 100;
                  const cancelledWidth = (row.cancelled / row.scheduled) * 100;
                  const openWidth = (open / row.scheduled) * 100;
                  return <li key={row.period} className="grid grid-cols-[5.5rem_minmax(0,1fr)_4.5rem] items-center gap-3 text-xs sm:grid-cols-[8rem_minmax(0,1fr)_5rem]">
                    <span className="truncate text-ink-muted" title={formatPeriod(row.period, groupBy)}>{formatPeriod(row.period, groupBy)}</span>
                    <div role="img" title={`${row.scheduled} citas · ${row.completed} completadas · ${row.no_show} ausencias · ${row.cancelled} canceladas · ${open} pendientes o confirmadas`} aria-label={`${formatPeriod(row.period, groupBy)}: ${row.scheduled} citas; ${row.completed} completadas, ${row.no_show} ausencias, ${row.cancelled} canceladas y ${open} pendientes o confirmadas`}>
                      {row.scheduled === 0 ? <span className="text-[11px] text-ink-faint">Sin citas</span> : <div className="flex h-3 overflow-hidden rounded-full" style={{ width: `${totalWidth}%` }}>
                        <span className="h-full bg-brand-text" style={{ width: `${attendedWidth}%` }} />
                        <span className="h-full bg-danger-text" style={{ width: `${noShowWidth}%` }} />
                        <span className="h-full bg-warning-accent-text" style={{ width: `${cancelledWidth}%` }} />
                        <span className="h-full bg-ink-ghost/45" style={{ width: `${openWidth}%` }} />
                      </div>}
                    </div>
                    <span className="text-right tabular-nums text-ink" aria-label={`${row.completed} completadas de ${row.scheduled} citas`} title="Completadas / total">{row.completed}/{row.scheduled}</span>
                  </li>;
                })}
              </ul>
              <div className="mt-5 flex flex-wrap gap-x-4 gap-y-2 border-t border-line pt-4 text-xs text-ink-muted" aria-label="Leyenda de estados">
                <span className="inline-flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-brand-text" />Completadas</span>
                <span className="inline-flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-danger-text" />Ausencias</span>
                <span className="inline-flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-warning-accent-text" />Canceladas</span>
                <span className="inline-flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-ink-ghost/45" />Pendientes o confirmadas</span>
              </div>
            </>}
          </section>

          <section aria-labelledby="goals-title" className="rounded-lg border border-line bg-surface p-5">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 rounded-md border border-line bg-surface-raised p-2 text-brand-text"><Target className="h-4 w-4" /></div>
              <div>
                <h2 id="goals-title" className="font-semibold text-ink">Objetivos terapéuticos</h2>
                <p className="mt-1 text-xs text-ink-muted">Estado actual · fuera del rango de fechas</p>
              </div>
            </div>
            {goalsTotal === 0 ? <p className="mt-5 rounded-md bg-surface-raised p-4 text-sm text-ink-muted">No hay objetivos terapéuticos registrados.</p> : <>
              <div className="mt-5 flex items-baseline justify-between gap-3">
                <p className="text-3xl font-semibold tabular-nums text-ink">{goalsTotal}</p>
                <p className="text-xs text-ink-muted">{percentage(overview.goals.achieved, goalsTotal)} alcanzados</p>
              </div>
              <div className="mt-3 flex h-2.5 overflow-hidden rounded-full bg-surface-muted" role="img" aria-label={`${overview.goals.achieved} alcanzados, ${overview.goals.in_progress} en progreso, ${overview.goals.pending} pendientes`}>
                <span className="bg-brand-text" style={{ width: `${(overview.goals.achieved / goalsTotal) * 100}%` }} />
                <span className="bg-warning-accent2-text" style={{ width: `${(overview.goals.in_progress / goalsTotal) * 100}%` }} />
                <span className="bg-ink-ghost/45" style={{ width: `${(overview.goals.pending / goalsTotal) * 100}%` }} />
              </div>
              <dl className="mt-4 divide-y divide-line text-sm">
                <div className="flex items-center justify-between gap-3 py-2"><dt className="flex items-center gap-2 text-ink-muted"><i className="h-2 w-2 rounded-full bg-brand-text" />Alcanzados</dt><dd className="font-medium tabular-nums text-ink">{overview.goals.achieved}</dd></div>
                <div className="flex items-center justify-between gap-3 py-2"><dt className="flex items-center gap-2 text-ink-muted"><i className="h-2 w-2 rounded-full bg-warning-accent2-text" />En progreso</dt><dd className="font-medium tabular-nums text-ink">{overview.goals.in_progress}</dd></div>
                <div className="flex items-center justify-between gap-3 py-2"><dt className="flex items-center gap-2 text-ink-muted"><i className="h-2 w-2 rounded-full bg-ink-ghost/45" />Pendientes</dt><dd className="font-medium tabular-nums text-ink">{overview.goals.pending}</dd></div>
              </dl>
            </>}
          </section>
        </div>

        {isAdmin && workload.length > 0 && <section aria-labelledby="workload-title" className="overflow-hidden rounded-lg border border-line bg-surface">
          <div className="flex items-start gap-3 border-b border-line p-5">
            <div className="mt-0.5 rounded-md border border-line bg-surface-raised p-2 text-brand-text"><CalendarCheck2 className="h-4 w-4" /></div>
            <div>
              <h2 id="workload-title" className="font-semibold text-ink">Carga del equipo</h2>
              <p className="mt-1 text-xs text-ink-muted">Citas y sesiones realizadas en el periodo; pacientes activos actuales.</p>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[36rem] text-left text-sm">
              <thead className="bg-surface-raised text-xs font-medium text-ink-muted"><tr>
                <th scope="col" className="px-5 py-3">Terapeuta</th>
                <th scope="col" className="px-5 py-3 text-right">Citas completadas</th>
                <th scope="col" className="px-5 py-3 text-right">Sesiones registradas</th>
                <th scope="col" className="px-5 py-3 text-right">Pacientes activos</th>
              </tr></thead>
              <tbody>{workload.map((row) => <tr key={row.therapist_id} className="border-t border-line">
                <th scope="row" className="px-5 py-3 font-medium text-ink">{row.therapist_name}</th>
                <td className="px-5 py-3 text-right tabular-nums text-ink">{row.completed_appointments}</td>
                <td className="px-5 py-3 text-right tabular-nums text-ink">{row.soap_sessions}</td>
                <td className="px-5 py-3 text-right tabular-nums text-ink">{row.active_patients}</td>
              </tr>)}</tbody>
            </table>
          </div>
        </section>}

        <p className="text-xs text-ink-muted" aria-live="polite">{loading ? 'Actualizando…' : updatedAt ? `Actualizado ${updatedAt.toLocaleTimeString(LOCALE, { hour: '2-digit', minute: '2-digit' })}` : ''}</p>
      </>}
    </div>
  );
}
