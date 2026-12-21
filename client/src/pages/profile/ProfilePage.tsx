import { useState } from 'react';
import { CalendarDays, IdCard, Mail, Pencil, UserRound, type LucideIcon } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { usePageMeta } from '../../hooks/usePageMeta';
import { formatDate } from '../../utils/dateFormat';
import type { UserRole } from '../../types/auth';
import UserModal from '../../components/users/UserModal';
import UserContactsPanel from '../../components/contacts/UserContactsPanel';
import SessionTemplatesManager from '../../components/settings/SessionTemplatesManager';

const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Administrador',
  therapist: 'Terapeuta',
  assistant: 'Asistente',
};

function DetailRow({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: string }) {
  return (
    <div className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-ink-faint" aria-hidden="true" />
      <div className="min-w-0">
        <dt className="text-[10px] font-medium uppercase tracking-[0.14em] text-ink-faint">{label}</dt>
        <dd className="mt-0.5 break-words text-sm text-ink">{value}</dd>
      </div>
    </div>
  );
}

export default function ProfilePage() {
  const { user, updateUser } = useAuth();
  const [editing, setEditing] = useState(false);
  const [saved, setSaved] = useState(false);
  usePageMeta('Mi perfil', 'Consulta tu perfil, contactos y plantillas SOAP.');

  if (!user) return null;

  return (
    <div className="space-y-5">
      <div className="border-b border-line pb-5">
        <h1 className="page-title">Mi perfil</h1>
      </div>
      <section aria-labelledby="personal-title" className="rounded-lg border border-line bg-surface">
        <div className="flex items-center justify-between gap-3 border-b border-line-soft px-5 py-4 sm:px-6">
          <h2 id="personal-title" className="section-title">Información personal</h2>
          <button type="button" aria-label="Editar información personal" onClick={() => { setSaved(false); setEditing(true); }}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-line text-ink-soft hover:bg-surface-muted focus-visible:ring-2 focus-visible:ring-brand-ring/40">
            <Pencil className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <div className="px-5 py-5 sm:px-6">
          <dl className="divide-y divide-line-soft">
            <DetailRow icon={UserRound} label="Nombre completo" value={user.full_name || '—'} />
            <DetailRow icon={Mail} label="Correo electrónico" value={user.email || '—'} />
            <DetailRow icon={IdCard} label="Rol" value={ROLE_LABELS[user.role] || user.role} />
            <DetailRow icon={CalendarDays} label="Fecha de incorporación" value={user.created_at ? formatDate(user.created_at) : '—'} />
          </dl>
          {saved && <p role="status" className="mt-3 text-sm text-success-text">Perfil actualizado correctamente.</p>}
        </div>
      </section>
      <section aria-labelledby="contacts-title" className="rounded-lg border border-line bg-surface">
        <div className="border-b border-line-soft px-5 py-4 sm:px-6">
          <h2 id="contacts-title" className="section-title">Contactos</h2>
        </div>
        <div className="px-5 py-5 sm:px-6"><UserContactsPanel /></div>
      </section>
      <section aria-labelledby="templates-title" className="rounded-lg border border-line bg-surface">
        <div className="border-b border-line-soft px-5 py-4 sm:px-6">
          <h2 id="templates-title" className="section-title">Plantillas SOAP</h2>
        </div>
        <div className="px-5 py-5 sm:px-6"><SessionTemplatesManager /></div>
      </section>
      <UserModal isOpen={editing} onClose={() => setEditing(false)} userToEdit={user} profileMode
        onSaved={(updated) => { updateUser(updated); setEditing(false); setSaved(true); }} />
    </div>
  );
}
