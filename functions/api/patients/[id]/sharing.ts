import { withApi } from '../../../lib/http';
import { getDatabase } from '../../../lib/db';
import { requireAuth } from '../../../lib/auth';
import {
  findPatientOwnerName,
  listAvailableTherapists,
  listPatientShares,
  requirePatientAccess,
} from '../../../lib/patients';
import { idParam, object, parseParams } from '../../../lib/validation';

const idSchema = object({ id: idParam() });

export const onRequestGet: PagesFunction<Env> = withApi<Env>(async (context) => {
  const actor = await requireAuth(context);
  const { id } = parseParams(context.params, idSchema);
  const db = getDatabase(context.env);

  // Cualquier rol con acceso puede consultar quién comparte el paciente.
  const patient = await requirePatientAccess(db, actor, id);
  const [shares, ownerName, therapists] = await Promise.all([
    listPatientShares(db, id),
    findPatientOwnerName(db, patient.therapist_id),
    listAvailableTherapists(db, id, patient.therapist_id),
  ]);

  return context.ok({
    patient_id: patient.id,
    therapist_id: patient.therapist_id,
    therapist_name: ownerName,
    shares,
    therapists,
  });
});
