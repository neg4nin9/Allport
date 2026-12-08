import { withApi } from '../../lib/http';
import { getDatabase } from '../../lib/db';
import { requireAuth } from '../../lib/auth';
import { clinicalScope, patientAccessCondition } from '../../lib/patients';
import { object, parseQuery, string } from '../../lib/validation';

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (character) => `\\${character}`);
}

interface PatientSearchRow {
  id: number;
  first_name: string;
  last_name: string;
  email: string | null;
}

interface SessionSearchRow {
  id: number;
  patient_id: number;
  patient_first_name: string;
  patient_last_name: string;
  session_date: string;
  subjective: string | null;
  objective: string | null;
  assessment: string | null;
  plan: string | null;
  general_notes: string | null;
}

interface QuickNoteSearchRow {
  id: number;
  patient_id: number;
  patient_first_name: string;
  patient_last_name: string;
  content: string;
  category_tag: string;
  created_at: string;
}

export const onRequestGet: PagesFunction<Env> = withApi<Env>(async (context) => {
  const actor = await requireAuth(context);
  const scope = clinicalScope(actor);
  const access = patientAccessCondition(scope);

  const query = parseQuery(context.request, object({
    q: string({ trim: true, min: 1, max: 100 }),
  }));

  const db = getDatabase(context.env);
  const pattern = `%${escapeLike(query.q)}%`;

  const [patients, sessions, quickNotes] = await Promise.all([
    db.all<PatientSearchRow>(
      `SELECT p.id, p.first_name, p.last_name, p.email
       FROM patients p
       WHERE ${access.sql}
         AND (p.first_name LIKE ? ESCAPE '\\'
           OR p.last_name LIKE ? ESCAPE '\\'
           OR p.email LIKE ? ESCAPE '\\')
       ORDER BY p.last_name ASC, p.first_name ASC, p.id ASC
       LIMIT 10`,
      [...access.params, pattern, pattern, pattern],
    ),
    db.all<SessionSearchRow>(
      `SELECT s.id, s.patient_id,
              p.first_name AS patient_first_name,
              p.last_name AS patient_last_name,
              s.session_date, s.subjective, s.objective, s.assessment,
              s.plan, s.general_notes
       FROM sessions s
       JOIN patients p ON p.id = s.patient_id
       WHERE ${access.sql}
         AND (s.subjective LIKE ? ESCAPE '\\'
           OR s.objective LIKE ? ESCAPE '\\'
           OR s.assessment LIKE ? ESCAPE '\\'
           OR s.plan LIKE ? ESCAPE '\\'
           OR s.general_notes LIKE ? ESCAPE '\\')
       ORDER BY s.session_date DESC, s.id DESC
       LIMIT 10`,
      [...access.params, pattern, pattern, pattern, pattern, pattern],
    ),
    db.all<QuickNoteSearchRow>(
      `SELECT q.id, q.patient_id,
              p.first_name AS patient_first_name,
              p.last_name AS patient_last_name,
              q.content, q.category_tag, q.created_at
       FROM quick_notes q
       JOIN patients p ON p.id = q.patient_id
       WHERE ${access.sql}
         AND q.content LIKE ? ESCAPE '\\'
       ORDER BY q.created_at DESC, q.id DESC
       LIMIT 10`,
      [...access.params, pattern],
    ),
  ]);

  return context.ok({
    patients,
    sessions,
    quick_notes: quickNotes,
  });
});
