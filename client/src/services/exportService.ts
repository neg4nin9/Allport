import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { api } from './api';

export interface PatientExport {
  patient: {
    id: number;
    therapist_id: number;
    first_name: string;
    last_name: string;
    dob: string | null;
    phone: string | null;
    email: string | null;
    emergency_contact_name: string | null;
    emergency_contact_phone: string | null;
    medical_history: string | null;
    status: string;
    session_frequency_weeks: number | null;
    created_at: string;
    updated_at: string;
  };
  responsible: { id: number; full_name: string; email: string } | null;
  sessions: Array<Record<string, unknown>>;
  appointments: Array<Record<string, unknown>>;
  quick_notes: Array<Record<string, unknown>>;
  goals: Array<Record<string, unknown>>;
  files: Array<Record<string, unknown>>;
  audit: Array<Record<string, unknown>>;
}

export const exportService = {
  async getPatientExport(patientId: number): Promise<PatientExport> {
    return api.get<PatientExport>(`/patients/${patientId}/export`);
  },

  async downloadPatientPdf(patientId: number): Promise<void> {
    const data = await this.getPatientExport(patientId);
    const patientName = `${data.patient.first_name} ${data.patient.last_name}`;
    const doc = new jsPDF();

    doc.setProperties({
      title: `Expediente clinico - ${patientName}`,
      subject: `Expediente del paciente ${patientName}`,
    });

    doc.setFontSize(18);
    doc.text('Expediente clinico', 14, 18);
    doc.setFontSize(11);
    doc.text(patientName, 14, 26);

    const personalRows = [
      ['Expediente', `#${data.patient.id}`],
      ['Fecha de nacimiento', data.patient.dob || '-'],
      ['Telefono', data.patient.phone || '-'],
      ['Correo', data.patient.email || '-'],
      ['Responsable', data.responsible?.full_name || '-'],
      ['Contacto de emergencia', data.patient.emergency_contact_name || '-'],
      ['Telefono de emergencia', data.patient.emergency_contact_phone || '-'],
      ['Estado', data.patient.status === 'archived' ? 'Archivado' : 'Activo'],
      ['Frecuencia de sesiones', data.patient.session_frequency_weeks
        ? `${data.patient.session_frequency_weeks} semanas`
        : '-'],
      ['Antecedentes medicos', data.patient.medical_history || '-'],
    ];

    autoTable(doc, {
      startY: 34,
      head: [['Dato', 'Valor']],
      body: personalRows,
      styles: { fontSize: 9, cellPadding: 2.5 },
      headStyles: { fillColor: [63, 94, 77] },
    });

    autoTable(doc, {
      head: [['Fecha', 'Subjetivo', 'Objetivo', 'Evaluacion', 'Plan']],
      body: data.sessions.map((session) => [
        String(session.session_date || '-'),
        String(session.subjective || '-'),
        String(session.objective || '-'),
        String(session.assessment || '-'),
        String(session.plan || '-'),
      ]),
      styles: { fontSize: 7, cellPadding: 2, overflow: 'linebreak' },
      headStyles: { fillColor: [63, 94, 77] },
    });

    autoTable(doc, {
      head: [['Inicio', 'Titulo', 'Estado', 'Notas']],
      body: data.appointments.map((appointment) => [
        String(appointment.start_datetime || '-'),
        String(appointment.title || '-'),
        String(appointment.status || '-'),
        String(appointment.notes || '-'),
      ]),
      styles: { fontSize: 8, overflow: 'linebreak' },
      headStyles: { fillColor: [63, 94, 77] },
    });

    autoTable(doc, {
      head: [['Nota', 'Categoria', 'Fecha']],
      body: data.quick_notes.map((note) => [
        String(note.content || '-'),
        String(note.category_tag || '-'),
        String(note.created_at || '-'),
      ]),
      styles: { fontSize: 8, overflow: 'linebreak' },
      headStyles: { fillColor: [63, 94, 77] },
    });

    autoTable(doc, {
      head: [['Objetivo', 'Descripcion', 'Estado', 'Fecha objetivo']],
      body: data.goals.map((goal) => [
        String(goal.title || '-'),
        String(goal.description || '-'),
        String(goal.status || '-'),
        String(goal.target_date || '-'),
      ]),
      styles: { fontSize: 8, overflow: 'linebreak' },
      headStyles: { fillColor: [63, 94, 77] },
    });

    autoTable(doc, {
      head: [['Archivo', 'Tipo', 'Tamano', 'Fecha']],
      body: data.files.map((file) => [
        String(file.original_name || '-'),
        String(file.mime_type || '-'),
        `${Math.ceil(Number(file.size || 0) / 1024)} KB`,
        String(file.created_at || '-'),
      ]),
      styles: { fontSize: 8, overflow: 'linebreak' },
      headStyles: { fillColor: [63, 94, 77] },
    });

    const safeName = patientName
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .toLowerCase();
    doc.save(`expediente-${safeName || patientId}.pdf`);
  },
};
