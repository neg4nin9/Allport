import { Link } from 'react-router-dom';
import { Phone, Mail, HeartPulse, Eye, Edit2, Trash2 } from 'lucide-react';
import type { Patient } from '../../types/patient';

function calculateAge(dobString: string | null): number | null {
  if (!dobString) return null;
  const birthDate = new Date(dobString);
  if (isNaN(birthDate.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - birthDate.getFullYear();
  const m = today.getMonth() - birthDate.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) age--;
  return age;
}

interface Props {
  patient: Patient;
  onEdit: (patient: Patient) => void;
  onDelete: (patient: Patient) => void;
}

export default function PatientCard({ patient, onEdit, onDelete }: Props) {
  const age = calculateAge(patient.dob);
  const initials = `${patient.first_name[0] || ''}${patient.last_name[0] || ''}`.toUpperCase();

  return (
    <div className="group relative flex flex-col justify-between rounded-lg border border-[#E6E1D8] bg-[#FDFCFA] p-5 transition-colors hover:border-[#3F5E4D]/40 hover:bg-[#FCFAF6]">
      <div>
        {/* Avatar & Name */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-md border border-[#E6E1D8] bg-[#F2EEE6] text-sm font-semibold tracking-wide text-[#3F5E4D]">
              {initials}
            </div>
            <div className="min-w-0">
              <Link
                to={`/pacientes/${patient.id}`}
                className="line-clamp-1 text-base font-semibold text-[#2C2824] decoration-[#3F5E4D]/40 underline-offset-2 transition-colors hover:text-[#2E4739] hover:underline focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3F5E4D]/40"
              >
                {patient.first_name} {patient.last_name}
              </Link>
              <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#7A7269]">
                {age !== null ? (
                  <span className="font-medium tabular-nums text-[#5C554E]">{age} años</span>
                ) : (
                  <span className="italic text-[#A39B91]">Edad sin especificar</span>
                )}
                {patient.dob && (
                  <>
                    <span aria-hidden="true" className="text-[#C9C2B8]">·</span>
                    <span className="font-mono text-[11px] tabular-nums text-[#8A8278]">{patient.dob}</span>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Contact */}
        <div className="mt-4 space-y-1.5 border-t border-[#EDE9E0] pt-3 text-xs text-[#5C554E]">
          <div className="flex items-center gap-2">
            <Phone className="h-3.5 w-3.5 flex-shrink-0 text-[#8A8278]" strokeWidth={1.75} />
            {patient.phone
              ? (
                <a
                  href={`tel:${patient.phone}`}
                  className="tabular-nums transition-colors hover:text-[#2E4739] hover:underline hover:underline-offset-2 focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3F5E4D]/40"
                >
                  {patient.phone}
                </a>
              )
              : <span className="italic text-[#A39B91]">Sin teléfono</span>}
          </div>
          <div className="flex items-center gap-2">
            <Mail className="h-3.5 w-3.5 flex-shrink-0 text-[#8A8278]" strokeWidth={1.75} />
            {patient.email
              ? (
                <a
                  href={`mailto:${patient.email}`}
                  className="truncate transition-colors hover:text-[#2E4739] hover:underline hover:underline-offset-2 focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3F5E4D]/40"
                >
                  {patient.email}
                </a>
              )
              : <span className="italic text-[#A39B91]">Sin correo</span>}
          </div>
          {patient.emergency_contact_name && (
            <div className="flex items-center gap-2">
              <HeartPulse className="h-3.5 w-3.5 flex-shrink-0 text-[#8E3B33]" strokeWidth={1.75} />
              <span className="truncate">
                <span className="text-[#8A8278]">Emergencia:</span>{' '}
                {patient.emergency_contact_name}
                {patient.emergency_contact_phone ? (
                  <span className="tabular-nums text-[#8A8278]"> ({patient.emergency_contact_phone})</span>
                ) : ''}
              </span>
            </div>
          )}
        </div>

        {/* Medical History Snippet */}
        {patient.medical_history && (
          <div className="mt-3 border-l-2 border-[#D5CEC2] pl-3 text-xs leading-relaxed text-[#5C554E] line-clamp-2">
            <strong className="text-[11px] font-medium uppercase tracking-wider text-[#8A8278]">
              Antecedentes
            </strong>{' '}
            {patient.medical_history}
          </div>
        )}
      </div>

      {/* Actions */}
      <div className="mt-5 flex items-center justify-between gap-2 border-t border-[#EDE9E0] pt-3">
        <Link
          to={`/pacientes/${patient.id}`}
          className="inline-flex items-center gap-1.5 rounded-md border border-[#E6E1D8] bg-[#FDFCFA] px-3 py-1.5 text-xs font-medium text-[#2E4739] transition-colors hover:border-[#3F5E4D]/40 hover:bg-[#EFF4F0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3F5E4D]/40 active:bg-[#F2EEE6]"
        >
          <Eye className="h-3.5 w-3.5" strokeWidth={1.75} />
          Ver Perfil
        </Link>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onEdit(patient)}
            title="Editar paciente"
            aria-label={`Editar paciente ${patient.first_name} ${patient.last_name}`}
            className="rounded-md p-1.5 text-[#8A8278] transition-colors hover:bg-[#F2EEE6] hover:text-[#2C2824] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3F5E4D]/40 active:bg-[#E6E1D8]"
          >
            <Edit2 className="h-4 w-4" strokeWidth={1.75} />
          </button>
          <button
            type="button"
            onClick={() => onDelete(patient)}
            title="Eliminar paciente"
            aria-label={`Eliminar paciente ${patient.first_name} ${patient.last_name}`}
            className="rounded-md p-1.5 text-[#8A8278] transition-colors hover:bg-[#F9ECEA] hover:text-[#8E3B33] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8E3B33]/40 active:bg-[#F4E1DE]"
          >
            <Trash2 className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>
      </div>
    </div>
  );
}
