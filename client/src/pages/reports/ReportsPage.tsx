import { useState } from 'react';
import { CaretDownIcon as CaretDown, DownloadSimpleIcon as DownloadSimple, FileTextIcon as FileText } from '@phosphor-icons/react';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { usePageMeta } from '../../hooks/usePageMeta';
import { LoadingStatus } from '../../components/ui/Loading';
import { formatDate, formatPeriod, percentage, LOCALE } from './reportUtils';
import type { RangePreset } from './reportUtils';
import { useReportsData } from './useReportsData';
import { FollowUpSection } from './FollowUpSection';
import { AttendanceSection } from './AttendanceSection';
import { GoalsSection } from './GoalsSection';
import { WorkloadSection } from './WorkloadSection';

export default function ReportsPage() {
  const {
    isAdmin, preset, from, to, draftFrom, draftTo, therapistId, therapists, overview, timeline,
    groupBy, setGroupBy, loadingSummary, loadingTimeline, summaryError, timelineError, setRetryKey,
    updatedAt, rangeIsValid, rangeError, draftRangeError, reportReady, timelineReady, loading,
    attendance, resolvedCount, notFinalized, goalsTotal, today, followUps, overduePatients,
    maxScheduled, workload, changePreset, setDraftFrom, setDraftTo, setTherapistId,
  } = useReportsData();
  const [showAllPatients, setShowAllPatients] = useState(false);
  const visibleFollowUps = showAllPatients ? followUps : followUps.slice(0, 8);

  usePageMeta('Reportes clínicos', 'Asistencia, continuidad de atención y objetivos terapéuticos.');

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
    <div className="space-y-3 pb-4 md:space-y-5 md:pb-8">
      <header className="flex items-center justify-between gap-2">
        <div className="max-w-2xl">
          <h1 className="page-title">Reportes clínicos</h1>
          <p className="mt-1 text-sm text-ink-muted">Asistencia, continuidad de atención y objetivos terapéuticos.</p>
        </div>
        <details className="group relative">
          <summary aria-label="Opciones de exportación" className="inline-flex min-h-10 cursor-pointer list-none items-center gap-2 rounded-md border border-line bg-surface px-3.5 text-sm font-medium text-ink transition-colors hover:bg-surface-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 [&::-webkit-details-marker]:hidden">
            <DownloadSimple className="h-4 w-4" /><CaretDown className="h-4 w-4 text-ink-muted transition-transform group-open:rotate-180" />
          </summary>
          <div className="popover-enter absolute right-0 z-20 mt-2 rounded-md border border-line bg-surface p-1.5 shadow-lg">
            <button type="button" onClick={(event) => { event.currentTarget.closest('details')?.removeAttribute('open'); exportPdf(); }} disabled={!reportReady || !timelineReady || (preset === 'custom' && (Boolean(draftRangeError) || draftFrom !== from || draftTo !== to))} className="flex w-full items-center gap-2 rounded px-3 py-2 text-left text-sm text-ink hover:bg-surface-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 disabled:cursor-not-allowed disabled:opacity-50">
              <FileText className="h-4 w-4 text-ink-muted" />PDF
            </button>
            <button type="button" onClick={(event) => { event.currentTarget.closest('details')?.removeAttribute('open'); exportCsv(); }} disabled={!reportReady || (preset === 'custom' && (Boolean(draftRangeError) || draftFrom !== from || draftTo !== to))} className="flex w-full items-center gap-2 rounded px-3 py-2 text-left text-sm text-ink hover:bg-surface-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 disabled:cursor-not-allowed disabled:opacity-50">
              <DownloadSimple className="h-4 w-4 text-ink-muted" />CSV
            </button>
          </div>
        </details>
      </header>

      <section aria-label="Filtros de reportes" className="grid grid-cols-2 items-end gap-x-2 gap-y-2 border-y border-line py-2.5 sm:flex sm:flex-wrap sm:gap-3 sm:py-3">
        <label className={`min-w-0 text-xs font-medium text-ink-muted sm:w-48 ${preset === 'custom' ? 'col-span-2' : ''}`}>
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
        {preset === 'custom' && draftRangeError && <p role="alert" className="error-enter col-span-2 w-full text-xs text-danger-text">{draftRangeError} Se mantiene el periodo anterior.</p>}
        <p className="col-span-2 w-full text-xs text-ink-muted" aria-live="polite">
          {loading ? 'Actualizando reportes…' : `Periodo aplicado: ${formatDate(from)} – ${formatDate(to)}`}
        </p>
      </section>

      {rangeError && <div role="alert" className="error-enter rounded-md border border-danger-border bg-danger-tint p-3 text-sm text-danger-text">
        {rangeError}
      </div>}
      {summaryError && <div role="alert" className="error-enter flex flex-wrap items-center justify-between gap-3 rounded-md border border-danger-border bg-danger-tint p-3 text-sm text-danger-text">
        <span>{summaryError}</span>
        <button type="button" onClick={() => setRetryKey((value) => value + 1)} className="rounded-md border border-danger-border px-3 py-1.5 font-medium hover:bg-danger-tint-strong">Reintentar</button>
      </div>}

      {rangeIsValid && !reportReady && loadingSummary && <LoadingStatus label="Cargando actividad del periodo…" className="fade-enter min-h-48" />}

      {reportReady && overview && attendance && <>
        <div key={`${from}-${to}-${therapistId || 'all'}`} className="space-y-3 fade-enter">
          <FollowUpSection followUps={followUps} visibleFollowUps={visibleFollowUps} overduePatients={overduePatients}
            showAllPatients={showAllPatients} setShowAllPatients={setShowAllPatients} />

          <div className="grid gap-3 xl:gap-5 xl:grid-cols-[minmax(0,1.7fr)_minmax(18rem,0.8fr)]">
            <AttendanceSection attendance={attendance} resolvedCount={resolvedCount} groupBy={groupBy} setGroupBy={setGroupBy}
              timelineReady={timelineReady} loadingTimeline={loadingTimeline} timelineError={timelineError}
              onRetry={() => setRetryKey((value) => value + 1)} timeline={timeline} maxScheduled={maxScheduled} />

            <GoalsSection goals={overview.goals} goalsTotal={goalsTotal} />
          </div>

          {isAdmin && workload.length > 0 && <WorkloadSection workload={workload} />}

          <p className="text-xs text-ink-muted" aria-live="polite">{loading ? 'Actualizando…' : updatedAt ? `Actualizado ${updatedAt.toLocaleTimeString(LOCALE, { hour: '2-digit', minute: '2-digit' })}` : ''}</p>
        </div>
      </>}
    </div>
  );
}
