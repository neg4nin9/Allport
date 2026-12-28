import { useEffect, useMemo, useState } from 'react';
import { api } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { dateFromKey, dateKey, initialRange, statusForPatient, wholeDaysBetween, LOCALE } from './reportUtils';
import type { AdherencePatient, AttendancePeriod, GroupBy, Overview, RangePreset, Therapist } from './reportUtils';

export function useReportsData() {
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

  useEffect(() => {
    if (preset !== 'custom' || draftRangeError || (draftFrom === from && draftTo === to)) return;
    const timeout = window.setTimeout(() => {
      setFrom(draftFrom);
      setTo(draftTo);
      const days = wholeDaysBetween(draftFrom, draftTo) ?? 0;
      setGroupBy(days > 120 ? 'month' : 'week');
    }, 400);
    return () => window.clearTimeout(timeout);
  }, [preset, draftRangeError, draftFrom, draftTo, from, to]);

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

  return {
    isAdmin, preset, from, to, draftFrom, draftTo, therapistId, therapists, overview, timeline,
    groupBy, setGroupBy, loadingSummary, loadingTimeline, summaryError, timelineError, setRetryKey,
    updatedAt, rangeIsValid, rangeError, draftRangeError, reportReady, timelineReady, loading,
    attendance, resolvedCount, notFinalized, goalsTotal, today, followUps, overduePatients,
    maxScheduled, workload, changePreset, setDraftFrom, setDraftTo, setTherapistId,
  };
}
