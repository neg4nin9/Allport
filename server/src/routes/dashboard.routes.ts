import { Router, Request, Response } from 'express';
import { verifyToken } from '../middlewares/auth.middleware';
import { db } from '../db/connection';
import { getAccessibleTherapistScope } from '../utils/authorization';

const router = Router();

router.use(verifyToken);

function localDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

// GET /api/dashboard/stats – Summary metrics for the dashboard
router.get('/stats', (req: Request, res: Response) => {
  try {
    const access = getAccessibleTherapistScope(req.user!);
    if (access.scope === 'none') {
      res.json({
        totalPatients: 0,
        todayAppointments: 0,
        pendingAppointments: 0,
        totalSessions: 0,
        recentPatients: 0,
      });
      return;
    }

    const today = localDateString();
    const startOfDay = `${today}T00:00:00`;
    const endOfDay = `${today}T23:59:59`;
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    const recentSince = sevenDaysAgo.toISOString();

    if (access.scope === 'therapist') {
      const tid = access.therapistId;

      const totalPatients = (
        db
          .prepare('SELECT COUNT(*) as count FROM patients WHERE therapist_id = ?')
          .get(tid) as { count: number }
      ).count;

      const todayAppointments = (
        db
          .prepare(
            `SELECT COUNT(*) as count
             FROM appointments a
             INNER JOIN patients p ON a.patient_id = p.id
             WHERE p.therapist_id = ? AND a.start_datetime >= ? AND a.start_datetime <= ?`
          )
          .get(tid, startOfDay, endOfDay) as { count: number }
      ).count;

      const pendingAppointments = (
        db
          .prepare(
            `SELECT COUNT(*) as count
             FROM appointments a
             INNER JOIN patients p ON a.patient_id = p.id
             WHERE p.therapist_id = ? AND a.status = 'pending' AND a.start_datetime >= ?`
          )
          .get(tid, startOfDay) as { count: number }
      ).count;

      const totalSessions = (
        db
          .prepare(
            `SELECT COUNT(*) as count
             FROM sessions s
             INNER JOIN patients p ON s.patient_id = p.id
             WHERE p.therapist_id = ?`
          )
          .get(tid) as { count: number }
      ).count;

      const recentPatients = (
        db
          .prepare('SELECT COUNT(*) as count FROM patients WHERE therapist_id = ? AND created_at >= ?')
          .get(tid, recentSince) as { count: number }
      ).count;

      res.json({
        totalPatients,
        todayAppointments,
        pendingAppointments,
        totalSessions,
        recentPatients,
      });
      return;
    }

    const totalPatients = (db.prepare('SELECT COUNT(*) as count FROM patients').get() as { count: number }).count;

    const todayAppointments = db.prepare(
      'SELECT COUNT(*) as count FROM appointments WHERE start_datetime >= ? AND start_datetime <= ?'
    ).get(startOfDay, endOfDay) as { count: number };

    const pendingAppointments = db.prepare(
      "SELECT COUNT(*) as count FROM appointments WHERE status = 'pending' AND start_datetime >= ?"
    ).get(startOfDay) as { count: number };

    const totalSessions = (db.prepare('SELECT COUNT(*) as count FROM sessions').get() as { count: number }).count;

    const recentPatients = (db.prepare(
      'SELECT COUNT(*) as count FROM patients WHERE created_at >= ?'
    ).get(recentSince) as { count: number }).count;

    res.json({
      totalPatients,
      todayAppointments: todayAppointments.count,
      pendingAppointments: pendingAppointments.count,
      totalSessions,
      recentPatients,
    });
  } catch (error) {
    console.error('Dashboard stats error:', error);
    res.status(500).json({ message: 'Error al obtener estadísticas del dashboard' });
  }
});

// GET /api/dashboard/today-appointments – Today's appointments list
router.get('/today-appointments', (req: Request, res: Response) => {
  try {
    const access = getAccessibleTherapistScope(req.user!);
    if (access.scope === 'none') {
      res.json({ appointments: [] });
      return;
    }

    const today = localDateString();
    const startOfDay = `${today}T00:00:00`;
    const endOfDay = `${today}T23:59:59`;

    const whereExtra = access.scope === 'therapist' ? 'AND p.therapist_id = ?' : '';
    const params: unknown[] =
      access.scope === 'therapist'
        ? [startOfDay, endOfDay, access.therapistId]
        : [startOfDay, endOfDay];

    const appointments = db.prepare(`
      SELECT 
        a.id, a.title, a.start_datetime, a.end_datetime, a.status, a.type_color,
        p.first_name || ' ' || p.last_name as patient_name,
        p.id as patient_id
      FROM appointments a
      LEFT JOIN patients p ON a.patient_id = p.id
      WHERE a.start_datetime >= ? AND a.start_datetime <= ?
      ${whereExtra}
      ORDER BY a.start_datetime ASC
    `).all(...params);

    res.json({ appointments });
  } catch (error) {
    console.error('Today appointments error:', error);
    res.status(500).json({ message: 'Error al obtener citas del día' });
  }
});

export default router;
