import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, FileBarChart, Loader2, RefreshCw } from 'lucide-react';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { api } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';

interface Overview {
  attendance: { scheduled: number; completed: number; cancelled: number; no_show: number; attendance_rate: number };
  goals: { pending: number; in_progress: number; achieved: number };
  workload: Array<{ therapist_id: number; therapist_name: string; completed_appointments: number; soap_sessions: number; active_patients: number }>;
}
interface AdherencePatient { id: number; first_name: string; last_name: string; session_frequency_weeks: number | null; last_session: string | null }
interface Therapist { id: number; full_name: string }

function dateOnly(date: Date) { return date.toISOString().slice(0, 10); }

export default function ReportsPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const [preset, setPreset] = useState('30');
  const [from, setFrom] = useState(() => dateOnly(new Date(Date.now() - 29 * 86400000)));
  const [to, setTo] = useState(() => dateOnly(new Date()));
  const [therapistId, setTherapistId] = useState('');
  const [therapists, setTherapists] = useState<Therapist[]>([]);
  const [overview, setOverview] = useState<Overview | null>(null);
  const [patients, setPatients] = useState<AdherencePatient[]>([]);
  const [timeline, setTimeline] = useState<Array<{ period: string; scheduled: number; completed: number; cancelled: number; no_show: number }>>([]);
  const [groupBy, setGroupBy] = useState<'week' | 'month'>('week');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const period = useCallback((value: string) => {
    const end = new Date();
    const start = new Date(end);
    if (value === 'quarter') start.setDate(start.getDate() - 89);
    else if (value === 'year') start.setDate(start.getDate() - 364);
    else start.setDate(start.getDate() - 29);
    setFrom(dateOnly(start)); setTo(dateOnly(end)); setPreset(value);
  }, []);

  const query = useMemo(() => {
    const params = new URLSearchParams({ from, to, groupBy });
    if (therapistId && isAdmin) params.set('therapistId', therapistId);
    return params.toString();
  }, [from, to, groupBy, therapistId, isAdmin]);

  useEffect(() => {
    if (!isAdmin) return;
    api.get<{ data: Therapist[]; total: number }>('/users?limit=200&offset=0&role=therapist')
      .then((result) => setTherapists(result.data))
      .catch(() => setTherapists([]));
  }, [isAdmin]);

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const [summary, adherence, attendance] = await Promise.all([
        api.get<Overview>(`/reports/overview?${query}`),
        api.get<{ data: AdherencePatient[] }>(`/reports/adherence?${query}`),
        api.get<{ data: typeof timeline }>(`/reports/attendance?${query}`),
      ]);
      setOverview(summary); setPatients(adherence.data); setTimeline(attendance.data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudieron cargar los reportes.');
    } finally { setLoading(false); }
  }, [query]);

  useEffect(() => { void load(); }, [load]);

  const exportCsv = () => {
    const params = new URLSearchParams({ from, to });
    if (therapistId && isAdmin) params.set('therapistId', therapistId);
    window.location.assign(`/api/reports/export.csv?${params.toString()}`);
  };

  const exportPdf = () => {
    if (!overview) return;
    const document = new jsPDF();
    document.setFontSize(18);
    document.text('Reporte clínico ejecutivo', 14, 18);
    document.setFontSize(10);
    document.text(`Periodo: ${from} a ${to}`, 14, 26);
    autoTable(document, {
      startY: 34,
      head: [['Indicador', 'Resultado']],
      body: [
        ['Citas programadas', String(overview.attendance.scheduled)],
        ['Completadas', String(overview.attendance.completed)],
        ['Canceladas', String(overview.attendance.cancelled)],
        ['Ausencias', String(overview.attendance.no_show)],
        ['Tasa de asistencia', `${(overview.attendance.attendance_rate * 100).toFixed(1)}%`],
        ['Objetivos pendientes', String(overview.goals.pending)],
        ['Objetivos en progreso', String(overview.goals.in_progress)],
        ['Objetivos alcanzados', String(overview.goals.achieved)],
      ],
    });
    autoTable(document, {
      head: [['Paciente sin próxima cita', 'Última sesión', 'Frecuencia (semanas)']],
      body: patients.map((patient) => [
        `${patient.first_name} ${patient.last_name}`,
        patient.last_session?.slice(0, 10) ?? 'Sin sesiones',
        String(patient.session_frequency_weeks ?? 'Sin configurar'),
      ]),
    });
    if (isAdmin && overview.workload.length) {
      autoTable(document, {
        head: [['Terapeuta', 'Citas completas', 'Sesiones SOAP', 'Pacientes activos']],
        body: overview.workload.map((row) => [row.therapist_name, row.completed_appointments, row.soap_sessions, row.active_patients].map(String)),
      });
    }
    document.save('reporte-clinico.pdf');
  };

  const Kpi = ({ label, value, note }: { label: string; value: string | number; note?: string }) => (
    <div className="rounded-lg border border-line bg-surface p-5">
      <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">{label}</p>
      <p className="mt-2 text-3xl font-semibold text-ink">{value}</p>
      {note && <p className="mt-1 text-xs text-ink-muted">{note}</p>}
    </div>
  );

  return (
    <main className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6 lg:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div><div className="flex items-center gap-2 text-brand-text"><FileBarChart className="h-5 w-5" /><span className="text-xs font-semibold uppercase tracking-widest">Clínica</span></div>
          <h1 className="mt-2 text-2xl font-semibold text-ink">Reportes y analítica</h1>
          <p className="mt-1 text-sm text-ink-muted">Asistencia, seguimiento y objetivos terapéuticos.</p>
        </div>
        <div className="flex gap-2"><button onClick={exportCsv} className="inline-flex items-center gap-2 rounded-md border border-line bg-surface px-3 py-2 text-sm font-medium text-ink hover:bg-surface-raised"><Download className="h-4 w-4" />CSV</button><button onClick={exportPdf} disabled={!overview} className="inline-flex items-center gap-2 rounded-md border border-line bg-surface px-3 py-2 text-sm font-medium text-ink hover:bg-surface-raised disabled:opacity-50"><Download className="h-4 w-4" />PDF ejecutivo</button></div>
      </div>

      <section className="flex flex-wrap items-end gap-3 rounded-lg border border-line bg-surface p-4">
        <label className="min-w-48 flex-1 text-xs font-medium text-ink-muted">Periodo
          <select value={preset} onChange={(e) => { if (e.target.value === 'custom') setPreset('custom'); else period(e.target.value); }} className="mt-1 block w-full rounded-md border border-line bg-surface px-3 py-2 text-sm text-ink">
            <option value="30">Últimos 30 días</option><option value="quarter">Últimos 90 días</option><option value="year">Últimos 12 meses</option><option value="custom">Personalizado</option>
          </select>
        </label>
        <label className="text-xs font-medium text-ink-muted">Desde<input type="date" value={from} onChange={(e) => { setFrom(e.target.value); setPreset('custom'); }} className="mt-1 block rounded-md border border-line bg-surface px-3 py-2 text-sm text-ink" /></label>
        <label className="text-xs font-medium text-ink-muted">Hasta<input type="date" value={to} onChange={(e) => { setTo(e.target.value); setPreset('custom'); }} className="mt-1 block rounded-md border border-line bg-surface px-3 py-2 text-sm text-ink" /></label>
        {isAdmin && <label className="min-w-48 text-xs font-medium text-ink-muted">Terapeuta<select value={therapistId} onChange={(e) => setTherapistId(e.target.value)} className="mt-1 block w-full rounded-md border border-line bg-surface px-3 py-2 text-sm text-ink"><option value="">Todos</option>{therapists.map((t) => <option key={t.id} value={t.id}>{t.full_name}</option>)}</select></label>}
        <button onClick={() => void load()} className="rounded-md p-2 text-ink-muted hover:bg-surface-raised" aria-label="Actualizar reportes"><RefreshCw className="h-4 w-4" /></button>
      </section>

      {error && <div role="alert" className="rounded-md border border-danger-border bg-danger-tint p-3 text-sm text-danger-text">{error}</div>}
      {loading && <div className="flex items-center gap-2 py-4 text-sm text-ink-muted"><Loader2 className="h-4 w-4 animate-spin" />Cargando reportes...</div>}
      {!loading && overview && <>
        <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Kpi label="Citas programadas" value={overview.attendance.scheduled} />
          <Kpi label="Asistencia" value={`${(overview.attendance.attendance_rate * 100).toFixed(1)}%`} note={`${overview.attendance.completed} citas completadas`} />
          <Kpi label="Ausencias" value={overview.attendance.no_show} note={`${overview.attendance.cancelled} canceladas`} />
          <Kpi label="Objetivos alcanzados" value={overview.goals.achieved} note={`${overview.goals.in_progress} en progreso · ${overview.goals.pending} pendientes`} />
        </section>

        <section className="rounded-lg border border-line bg-surface p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-semibold text-ink">Tendencia de asistencia</h2><p className="text-xs text-ink-muted">Citas según el inicio de su periodo.</p></div>
            <select value={groupBy} onChange={(e) => setGroupBy(e.target.value as 'week' | 'month')} className="rounded-md border border-line bg-surface px-3 py-2 text-sm text-ink"><option value="week">Por semana</option><option value="month">Por mes</option></select>
          </div>
          <div className="space-y-3">{timeline.length === 0 && <p className="text-sm text-ink-muted">Sin citas en este periodo.</p>}{timeline.map((row) => {
            const ratio = row.scheduled ? (row.completed / row.scheduled) * 100 : 0;
            return <div key={row.period} className="grid grid-cols-[6rem_1fr_5rem] items-center gap-3 text-sm"><span className="text-ink-muted">{row.period}</span><div className="h-2 overflow-hidden rounded-full bg-surface-muted"><div className="h-full rounded-full bg-brand-text" style={{ width: `${ratio}%` }} /></div><span className="text-right tabular-nums text-ink">{row.completed}/{row.scheduled}</span></div>;
          })}</div>
        </section>

        <section className="rounded-lg border border-line bg-surface">
          <div className="border-b border-line p-5"><h2 className="font-semibold text-ink">Pacientes activos sin próxima cita</h2><p className="mt-1 text-xs text-ink-muted">Revisa su frecuencia configurada y la última sesión.</p></div>
          {patients.length === 0 ? <p className="p-5 text-sm text-ink-muted">Todos los pacientes activos tienen una cita futura.</p> : <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="bg-surface-raised text-xs uppercase text-ink-muted"><tr><th className="px-5 py-3">Paciente</th><th className="px-5 py-3">Última sesión</th><th className="px-5 py-3">Frecuencia</th></tr></thead><tbody>{patients.map((patient) => <tr key={patient.id} className="border-t border-line"><td className="px-5 py-3"><Link className="font-medium text-brand-text hover:underline" to={`/pacientes/${patient.id}`}>{patient.first_name} {patient.last_name}</Link></td><td className="px-5 py-3 text-ink-muted">{patient.last_session?.slice(0, 10) ?? 'Sin sesiones registradas'}</td><td className="px-5 py-3 text-ink-muted">{patient.session_frequency_weeks ? `Cada ${patient.session_frequency_weeks} semanas` : 'Sin configurar'}</td></tr>)}</tbody></table></div>}
        </section>

        {isAdmin && overview.workload.length > 0 && <section className="rounded-lg border border-line bg-surface"><div className="border-b border-line p-5"><h2 className="font-semibold text-ink">Carga por terapeuta</h2><p className="mt-1 text-xs text-ink-muted">Actividad registrada en el periodo seleccionado.</p></div><div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="bg-surface-raised text-xs uppercase text-ink-muted"><tr><th className="px-5 py-3">Terapeuta</th><th className="px-5 py-3">Citas completas</th><th className="px-5 py-3">Sesiones SOAP</th><th className="px-5 py-3">Pacientes activos</th></tr></thead><tbody>{overview.workload.map((row) => <tr key={row.therapist_id} className="border-t border-line"><td className="px-5 py-3 font-medium text-ink">{row.therapist_name}</td><td className="px-5 py-3">{row.completed_appointments}</td><td className="px-5 py-3">{row.soap_sessions}</td><td className="px-5 py-3">{row.active_patients}</td></tr>)}</tbody></table></div></section>}
      </>}
    </main>
  );
}
