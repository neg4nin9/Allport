import LegalPageLayout, { LegalSection } from './LegalPageLayout';
import { usePageMeta } from '../../hooks/usePageMeta';

export default function PrivacyPage() {
  usePageMeta(
    'Política de privacidad',
    'Cómo Allport recopila, utiliza y protege la información de los profesionales y de los pacientes.'
  );
  return (
    <LegalPageLayout
      title="Política de Privacidad"
      intro="Cómo Allport recopila, utiliza y protege la información de los profesionales y de los pacientes que gestionan la plataforma."
      updatedAt="Diciembre de 2026"
    >
      <LegalSection title="1. Responsable del tratamiento">
        <p>
          Allport es una plataforma de gestión clínica destinada a profesionales de la
          salud mental. El responsable del tratamiento de los datos es la clínica o el
          profesional que contrata el servicio y que determina las finalidades y los
          medios del tratamiento de los expedientes clínicos.
        </p>
      </LegalSection>

      <LegalSection title="2. Datos que tratamos">
        <p>La plataforma puede tratar las siguientes categorías de datos:</p>
        <ul className="list-disc space-y-1.5 pl-5 marker:text-brand-text">
          <li className="transition-colors hover:text-ink">Datos de cuenta del profesional: nombre, correo electrónico y rol.</li>
          <li className="transition-colors hover:text-ink">
            Datos de pacientes: identificación, datos de contacto y la información
            clínica que el profesional decida registrar (sesiones SOAP, citas, notas y
            archivos adjuntos).
          </li>
          <li className="transition-colors hover:text-ink">Datos técnicos de uso necesarios para la seguridad y el funcionamiento del servicio.</li>
        </ul>
      </LegalSection>

      <LegalSection title="3. Finalidad y base legal">
        <p>
          Los datos se tratan para prestar el servicio de gestión clínica, mantener la
          continuidad asistencial y garantizar la seguridad de la información. El
          tratamiento de datos de salud se ampara en la prestación de asistencia
          sanitaria y en el consentimiento informado del paciente, conforme a la
          normativa aplicable en materia de protección de datos.
        </p>
      </LegalSection>

      <LegalSection title="4. Conservación">
        <p>
          Los expedientes clínicos se conservan durante el plazo legalmente exigido para
          la documentación sanitaria. Los datos de cuenta se mantienen mientras la cuenta
          permanezca activa y, tras su eliminación, durante los plazos necesarios para
          atender obligaciones legales.
        </p>
      </LegalSection>

      <LegalSection title="5. Destinatarios y encargados">
        <p>
          No compartimos datos clínicos con terceros ajenos a la prestación del servicio.
          Los proveedores de infraestructura actúan como encargados del tratamiento bajo
          las garantías contractuales correspondientes y no utilizan la información para
          fines propios.
        </p>
      </LegalSection>

      <LegalSection title="6. Seguridad">
        <p>
          Aplicamos medidas técnicas y organizativas orientadas a proteger la
          confidencialidad, integridad y disponibilidad de la información, incluyendo
          cifrado en tránsito, control de acceso por roles y registro de actividad sobre
          los expedientes.
        </p>
      </LegalSection>

      <LegalSection title="7. Derechos de las personas">
        <p>
          Las personas interesadas pueden ejercer sus derechos de acceso, rectificación,
          supresión, oposición, limitación y portabilidad dirigiéndose al profesional o
          a la clínica responsable. También pueden presentar una reclamación ante la
          autoridad de protección de datos competente.
        </p>
      </LegalSection>

      <LegalSection title="8. Contacto">
        <p>
          Para cualquier consulta relacionada con esta política, contacta con el
          responsable del tratamiento a través de los canales habituales de la clínica.
        </p>
      </LegalSection>
    </LegalPageLayout>
  );
}
