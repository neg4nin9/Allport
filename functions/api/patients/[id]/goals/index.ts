import { withApi } from '../../../../lib/http';
import { getDatabase } from '../../../../lib/db';
import { requireAuth } from '../../../../lib/auth';
import { requirePatientAccess } from '../../../../lib/patients';
import {
  createPatientGoal,
  listPatientGoals,
  THERAPEUTIC_GOAL_STATUSES,
} from '../../../../lib/goals';
import {
  dateOnly,
  idParam,
  nullable,
  object,
  oneOf,
  optional,
  parseBody,
  parseParams,
  parseQuery,
  string,
} from '../../../../lib/validation';
import { recordActivityAudit, requestIpAddress, requestUserAgent } from '../../../../lib/activity-audit';

const paramsSchema = object({ id: idParam() });

const listGoalsQuerySchema = object({
  status: optional(oneOf(THERAPEUTIC_GOAL_STATUSES)),
});

const createGoalSchema = object({
  title: string({ trim: true, min: 1, max: 255 }),
  description: nullable(optional(string({ trim: true, min: 1, max: 5000 }))),
  status: oneOf(THERAPEUTIC_GOAL_STATUSES).default('pending'),
  target_date: nullable(optional(dateOnly())),
});

export const onRequestGet: PagesFunction<Env> = withApi<Env>(async (context) => {
  const user = await requireAuth(context);
  const { id: patientId } = parseParams(context.params, paramsSchema);
  const db = getDatabase(context.env);

  await requirePatientAccess(db, user, patientId);

  const query = parseQuery(context.request, listGoalsQuerySchema);
  const goals = await listPatientGoals(db, patientId, {
    status: query.status,
  });

  return context.ok({ data: goals });
});

export const onRequestPost: PagesFunction<Env> = withApi<Env>(async (context) => {
  const user = await requireAuth(context);
  const { id: patientId } = parseParams(context.params, paramsSchema);
  const db = getDatabase(context.env);

  await requirePatientAccess(db, user, patientId);

  const body = await parseBody(context.request, createGoalSchema);
  const goal = await createPatientGoal(db, {
    patient_id: patientId,
    created_by_id: user.id,
    title: body.title,
    description: body.description ?? null,
    status: body.status,
    target_date: body.target_date ?? null,
  });
  await recordActivityAudit(db, {
    actorId: user.id,
    actorRole: user.role,
    entityType: 'goal',
    entityId: goal.id,
    patientId: patientId,
    action: 'created',
    summary: 'Objetivo terapéutico creado',
    ipAddress: requestIpAddress(context.request),
    userAgent: requestUserAgent(context.request),
  });

  return context.created(goal);
});
