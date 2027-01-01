import LegalPageLayout, { LegalSection } from './LegalPageLayout';
import { usePageMeta } from '../../hooks/usePageMeta';

export default function TermsPage() {
  usePageMeta(
    'Términos de uso',
    'Condiciones que rigen el acceso y la utilización de la plataforma Allport.'
  );
  return (
    <LegalPageLayout
      title="Términos de Uso"
      intro="Condiciones que rigen el acceso y la utilización de la plataforma Allport por parte de los profesionales y del personal autorizado."
      updatedAt="Diciembre de 2026"
    >
      <LegalSection title="1. Objeto">
        <p>
          Estos términos regulan el uso de Allport, una aplicación de gestión clínica
          destinada a profesionales de la salud mental y a su equipo. El acceso implica la
          aceptación de estas condiciones.
        </p>
      </LegalSection>

      <LegalSection title="2. Acceso y cuentas">
        <p>
          El acceso requiere credenciales individuales proporcionadas por el
          administrador de la organización. Cada usuario es responsable de mantener la
          confidencialidad de sus credenciales y de toda actividad realizada con su
          cuenta.
        </p>
      </LegalSection>

      <LegalSection title="3. Uso permitido">
        <p>
          La plataforma debe utilizarse exclusivamente para fines asistenciales y de
          gestión clínica legítimos. Queda prohibido:
        </p>
        <ul className="list-disc space-y-1.5 pl-5 marker:text-brand-text">
          <li className="transition-colors hover:text-ink">Acceder a expedientes fuera del alcance clínico autorizado.</li>
          <li className="transition-colors hover:text-ink">Compartir credenciales o ceder el acceso a terceros no autorizados.</li>
          <li className="transition-colors hover:text-ink">Introducir contenido ilícito o que vulnere derechos de terceros.</li>
          <li className="transition-colors hover:text-ink">Intentar comprometer la seguridad o el funcionamiento del servicio.</li>
        </ul>
      </LegalSection>

      <LegalSection title="4. Contenido clínico">
        <p>
          La información registrada en los expedientes es responsabilidad del
          profesional que la introduce. Allport actúa como herramienta de apoyo y no
          sustituye el criterio clínico ni la relación terapéutica.
        </p>
      </LegalSection>

      <LegalSection title="5. Disponibilidad">
        <p>
          Realizamos esfuerzos razonables para mantener el servicio disponible y seguro.
          No obstante, pueden producirse interrupciones por mantenimiento, causas
          técnicas o fuerza mayor. El servicio se presta en las condiciones acordadas con
          la organización contratante.
        </p>
      </LegalSection>

      <LegalSection title="6. Propiedad intelectual">
        <p>
          El software, la marca y los elementos visuales de Allport son propiedad de sus
          titulares. El contenido clínico introducido por los usuarios pertenece a la
          organización responsable del tratamiento.
        </p>
      </LegalSection>

      <LegalSection title="7. Suspensión y baja">
        <p>
          Podemos suspender el acceso ante un uso contrario a estos términos o ante
          riesgos de seguridad. El usuario puede solicitar la baja de su cuenta desde la
          configuración de la aplicación, sin perjuicio de los plazos legales de
          conservación de la documentación clínica.
        </p>
      </LegalSection>

      <LegalSection title="8. Modificaciones">
        <p>
          Podemos actualizar estos términos para reflejar cambios legales o funcionales.
          La versión vigente estará siempre disponible en esta página.
        </p>
      </LegalSection>
    </LegalPageLayout>
  );
}
