import { useCallback, useEffect, useState } from 'react';
import { DownloadSimpleIcon as DownloadSimple, ArrowsClockwiseIcon as ArrowsClockwise, XIcon as X } from '@phosphor-icons/react';
import { api } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { LoadingStatus } from '../components/ui/Loading';
import { usePresence } from '../hooks/usePresence';

interface AuditRow {
  id: number;
  actor_id: number | null;
  actor_name: string | null;
  actor_email: string | null;
  actor_role: string | null;
  entity_type: string;
  entity_id: number | null;
  patient_id: number | null;
  patient_name: string | null;
  action: string;
  summary: string | null;
  metadata_json: string | null;
  ip_address: string | null;
  user_agent: string | null;
  created_at: string;
}

const actionLabels: Record<string, string> = {
  login_success: 'Inicio de sesión',
  login_failed: 'Intento fallido',
  logout: 'Cierre de sesión',
  created: 'Creación',
  updated: 'Actualización',
  deleted: 'Eliminación',
  archived: 'Archivado',
  restored: 'Restaurado',
  downloaded: 'Descarga',
  exported: 'Exportación',
  shared: 'Compartido',
  revoked: 'Acceso revocado',
  transferred: 'Transferencia',
  password_changed: 'Contraseña',
};

export default function AuditPage() {
  const { user } = useAuth();
  const [rows, setRows] = useState<AuditRow[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [actorId, setActorId] = useState('');
  const [entityType, setEntityType] = useState('');
  const [action, setAction] = useState('');
  const [patientId, setPatientId] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [selected, setSelected] = useState<AuditRow | null>(null);
  const [drawerRow, setDrawerRow] = useState<AuditRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const drawer = usePresence(selected !== null, 200);

  useEffect(() => {
    if (selected) setDrawerRow(selected);
    else if (!drawer.mounted) setDrawerRow(null);
  }, [selected, drawer.mounted]);

  const load = useCallback(async (cursor?: string) => {
    setLoading(true);
    setError('');
    const params = new URLSearchParams({ limit: '50' });
    if (actorId) params.set('actorId', actorId);
    if (entityType) params.set('entityType', entityType);
    if (action) params.set('action', action);
    if (patientId) params.set('patientId', patientId);
    if (from) params.set('from', `${from}T00:00:00.000Z`);
    if (to) params.set('to', `${to}T23:59:59.999Z`);
    if (cursor) params.set('cursor', cursor);
    try {
      const result = await api.get<{ data: AuditRow[]; nextCursor: string | null }>(`/audit?${params}`);
      setRows((previous) => cursor ? [...previous, ...result.data] : result.data);
      setNextCursor(result.nextCursor);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo cargar la auditoría.');
    } finally {
      setLoading(false);
    }
  }, [actorId, entityType, action, patientId, from, to]);

  useEffect(() => {
    if (user?.role === 'admin') void load();
  }, [load, user?.role]);

  const exportCsv = () => {
    const params = new URLSearchParams({ format: 'csv' });
    if (actorId) params.set('actorId', actorId);
    if (entityType) params.set('entityType', entityType);
    if (action) params.set('action', action);
    if (patientId) params.set('patientId', patientId);
    if (from) params.set('from', `${from}T00:00:00.000Z`);
    if (to) params.set('to', `${to}T23:59:59.999Z`);
    window.location.assign(`/api/audit?${params}`);
  };

  if (user?.role !== 'admin') {
    return <div role="alert" className="rounded-md border border-danger-border bg-danger-tint p-4 text-sm text-danger-text">Acceso reservado a administradores.</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <h1 className="page-title">Auditoría de actividad</h1>
        </div>
        <button onClick={exportCsv} className="inline-flex items-center gap-2 rounded-md border border-line bg-surface px-3 py-2 text-sm font-medium text-ink hover:bg-surface-raised"><DownloadSimple className="h-4 w-4" />Exportar CSV</button>
      </div>

      <section className="grid gap-3 rounded-lg border border-line bg-surface p-4 sm:grid-cols-2 xl:grid-cols-6">
        <label className="text-xs font-medium text-ink-muted">Actor ID<input autoComplete="off" value={actorId} onChange={(e) => setActorId(e.target.value)} className="mt-1 block w-full rounded-md border border-line bg-surface px-3 py-2 text-sm text-ink" /></label>
        <label className="text-xs font-medium text-ink-muted">Entidad<select value={entityType} onChange={(e) => setEntityType(e.target.value)} className="mt-1 block w-full rounded-md border border-line bg-surface px-3 py-2 text-sm text-ink"><option value="">Todas</option>{['auth','patient','session','appointment','quick_note','file','user','share','goal'].map((value) => <option key={value} value={value}>{value}</option>)}</select></label>
        <label className="text-xs font-medium text-ink-muted">Acción<input autoComplete="off" value={action} onChange={(e) => setAction(e.target.value)} placeholder="created" className="mt-1 block w-full rounded-md border border-line bg-surface px-3 py-2 text-sm text-ink" /></label>
        <label className="text-xs font-medium text-ink-muted">Paciente ID<input autoComplete="off" value={patientId} onChange={(e) => setPatientId(e.target.value)} className="mt-1 block w-full rounded-md border border-line bg-surface px-3 py-2 text-sm text-ink" /></label>
        <label className="text-xs font-medium text-ink-muted">Desde<input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="mt-1 block w-full rounded-md border border-line bg-surface px-3 py-2 text-sm text-ink" /></label>
        <label className="text-xs font-medium text-ink-muted">Hasta<input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="mt-1 block w-full rounded-md border border-line bg-surface px-3 py-2 text-sm text-ink" /></label>
      </section>

      {error && <div role="alert" className="rounded-md border border-danger-border bg-danger-tint p-3 text-sm text-danger-text">{error}</div>}

      <section className="overflow-hidden rounded-lg border border-line bg-surface">
        <div className="flex items-center justify-between border-b border-line p-4">
          <p className="text-sm text-ink-muted">{rows.length} registros cargados</p>
          <button onClick={() => { setRows([]); void load(); }} className="rounded-md p-2 text-ink-muted hover:bg-surface-raised" aria-label="Actualizar auditoría"><ArrowsClockwise className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /></button>
        </div>
        <div className="overflow-x-auto">
          <table
            key={`${actorId}|${entityType}|${action}|${patientId}|${from}|${to}|${rows.length}`}
            className="fade-enter w-full text-left text-sm"
          >
            <thead className="bg-surface-raised text-xs uppercase text-ink-muted"><tr><th className="px-4 py-3">Fecha</th><th className="px-4 py-3">Actor</th><th className="px-4 py-3">Entidad</th><th className="px-4 py-3">Acción</th><th className="px-4 py-3">Paciente</th><th className="px-4 py-3"></th></tr></thead>
            <tbody className="stagger-list">{rows.map((row) => <tr key={row.id} className="border-t border-line transition-colors hover:bg-surface-raised"><td className="whitespace-nowrap px-4 py-3 text-ink-muted">{row.created_at.replace('T', ' ').slice(0, 19)}</td><td className="px-4 py-3"><div className="font-medium text-ink">{row.actor_name ?? 'Sistema / eliminado'}</div><div className="text-xs text-ink-muted">{row.actor_role ?? ''}</div></td><td className="px-4 py-3 text-ink">{row.entity_type}{row.entity_id ? ` #${row.entity_id}` : ''}</td><td className="px-4 py-3"><span className="rounded-full border border-line bg-surface-raised px-2 py-1 text-xs text-ink">{actionLabels[row.action] ?? row.action}</span></td><td className="px-4 py-3 text-ink-muted">{row.patient_name ?? (row.patient_id ? `#${row.patient_id}` : '—')}</td><td className="px-4 py-3"><button onClick={() => { setDrawerRow(row); setSelected(row); }} className="rounded-sm text-sm font-medium text-brand-text hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40">Detalle</button></td></tr>)}</tbody>
          </table>
        </div>
        {loading && rows.length === 0 && <LoadingStatus label="Cargando actividad..." className="justify-start p-5" />}
        {!loading && rows.length === 0 && <p className="p-5 text-sm text-ink-muted">No hay eventos para los filtros seleccionados.</p>}
        {nextCursor && <div className="border-t border-line p-4"><button onClick={() => void load(nextCursor)} disabled={loading} aria-busy={loading} className="inline-flex items-center gap-2 rounded-md border border-line px-3 py-2 text-sm text-ink transition-colors hover:bg-surface-raised disabled:cursor-not-allowed disabled:opacity-50">{loading && <ArrowsClockwise className="h-4 w-4 animate-spin motion-reduce:animate-none" />}{loading ? 'Cargando...' : 'Cargar más'}</button></div>}
      </section>

      {drawer.mounted && drawerRow && (
        <div
          className={`fixed inset-0 z-50 flex justify-end bg-black/30 ${drawer.exiting ? 'drawer-backdrop-exit' : 'drawer-backdrop-enter'}`}
          onMouseDown={(e) => { if (e.target === e.currentTarget) setSelected(null); }}
        >
          <aside className={`h-full w-full max-w-md overflow-y-auto bg-surface p-6 shadow-xl ${drawer.exiting ? 'drawer-panel-exit' : 'drawer-panel-enter'}`}>
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs uppercase tracking-wide text-ink-muted">Evento #{drawerRow.id}</p>
                <h2 className="mt-1 text-lg font-semibold text-ink">{actionLabels[drawerRow.action] ?? drawerRow.action}</h2>
              </div>
              <button onClick={() => setSelected(null)} aria-label="Cerrar detalle" className="rounded-md p-2 text-ink-muted hover:bg-surface-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40">
                <X className="h-5 w-5" />
              </button>
            </div>
            <dl className="mt-6 space-y-4 text-sm">
              <div><dt className="text-ink-muted">Resumen</dt><dd className="mt-1 text-ink">{drawerRow.summary ?? '—'}</dd></div>
              <div><dt className="text-ink-muted">Dirección IP</dt><dd className="mt-1 text-ink">{drawerRow.ip_address ?? '—'}</dd></div>
              <div><dt className="text-ink-muted">User-Agent</dt><dd className="mt-1 break-all text-ink">{drawerRow.user_agent ?? '—'}</dd></div>
              <div><dt className="text-ink-muted">Metadatos JSON</dt><dd className="mt-1"><pre className="overflow-x-auto whitespace-pre-wrap rounded-md border border-line bg-surface-raised p-3 text-xs text-ink">{drawerRow.metadata_json ? JSON.stringify(JSON.parse(drawerRow.metadata_json), null, 2) : '—'}</pre></dd></div>
            </dl>
          </aside>
        </div>
      )}
    </div>
  );
}
