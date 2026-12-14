import { withApi } from '../../../lib/http';
import { getDatabase } from '../../../lib/db';
import { notFound, serviceUnavailable } from '../../../lib/errors';
import { requireAuth } from '../../../lib/auth';
import { requirePatientAccess } from '../../../lib/patients';
import { downloadHeaders, findPatientFileById } from '../../../lib/files';
import { idParam, object, parseParams } from '../../../lib/validation';
import { recordActivityAudit, requestIpAddress, requestUserAgent } from '../../../lib/activity-audit';

const paramsSchema = object({ id: idParam() });

export const onRequestGet: PagesFunction<Env> = withApi<Env>(async (context) => {
  const actor = await requireAuth(context);
  const { id } = parseParams(context.params, paramsSchema);
  const db = getDatabase(context.env);

  const file = await findPatientFileById(db, id);
  if (!file) throw notFound('El archivo solicitado no existe.');

  await requirePatientAccess(db, actor, file.patient_id);

  let object: R2ObjectBody | null;
  try {
    object = await context.env.FILES.get(file.object_key);
  } catch {
    throw serviceUnavailable('No se pudo recuperar el archivo. Inténtalo de nuevo más tarde.');
  }

  // D1 tiene metadatos pero R2 no tiene el objeto: 404 sin revelar la clave.
  if (!object) {
    throw notFound('El archivo solicitado no está disponible.');
  }

  await recordActivityAudit(db, {
    actorId: actor.id,
    actorRole: actor.role,
    entityType: 'file',
    entityId: file.id,
    patientId: file.patient_id,
    action: 'downloaded',
    summary: 'Descarga de archivo clínico',
    metadata: { mime_type: file.mime_type, size: file.size },
    ipAddress: requestIpAddress(context.request),
    userAgent: requestUserAgent(context.request),
  });

  return new Response(object.body, {
    status: 200,
    headers: downloadHeaders(file),
  });
});
