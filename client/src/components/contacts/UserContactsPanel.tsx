import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Plus, Search, Trash2, UserPlus, X } from 'lucide-react';
import { contactService, type Contact } from '../../services/contact.service';
import { useFormDialogFocus } from '../ui/useFormDialogFocus';

const roleLabels = { admin: 'Administrador', therapist: 'Terapeuta', assistant: 'Asistente' };

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'Se produjo un error. Inténtalo de nuevo.';
}

function AddContactModal({ onClose, onAdded }: { onClose: () => void; onAdded: () => void }) {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<number | null>(null);
  const [error, setError] = useState('');
  useFormDialogFocus(true, 'add-contact-title', onClose);

  useEffect(() => {
    let active = true;
    contactService.available().then((rows) => {
      if (active) setContacts(rows);
    }).catch((err: unknown) => {
      if (active) setError(errorMessage(err));
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, []);

  const filtered = contacts.filter((contact) =>
    contact.full_name.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()),
  );

  async function add(id: number) {
    setSaving(id);
    setError('');
    try {
      await contactService.add(id);
      onAdded();
      onClose();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(null);
    }
  }

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onMouseDown={onClose}>
      <div role="dialog" aria-modal="true" aria-labelledby="add-contact-title"
        className="flex max-h-[85vh] w-full max-w-md flex-col rounded-lg border border-line bg-surface shadow-lg"
        onMouseDown={(event) => event.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <h3 id="add-contact-title" className="font-serif text-xl text-ink">Añadir contacto</h3>
          <button type="button" onClick={onClose} aria-label="Cerrar" className="rounded-md p-2 text-ink-muted hover:bg-surface-muted focus-visible:outline-brand-ring"><X size={18} /></button>
        </div>
        <div className="min-h-0 space-y-3 overflow-y-auto p-5">
          <label className="flex items-center gap-2 rounded-md border border-line px-3 text-ink-muted">
            <Search size={17} />
            <input value={search} onChange={(event) => setSearch(event.target.value)}
              placeholder="Buscar por nombre" aria-label="Buscar por nombre"
              className="min-h-10 w-full bg-transparent text-ink focus-visible:outline-brand-ring" />
          </label>
          {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
          {loading ? <p role="status" className="text-sm text-ink-muted">Cargando usuarios…</p> :
            filtered.length === 0 ? <p className="text-sm text-ink-muted">No hay usuarios disponibles.</p> :
              <ul className="divide-y divide-line">
                {filtered.map((contact) => (
                  <li key={contact.id} className="flex items-center justify-between gap-3 py-2">
                    <div><p className="text-sm font-medium text-ink">{contact.full_name}</p>
                      <p className="text-xs text-ink-muted">{roleLabels[contact.role]}</p></div>
                    <button type="button" disabled={saving !== null} onClick={() => void add(contact.id)}
                      className="inline-flex min-h-10 items-center gap-1 rounded-md px-2 text-sm text-brand-text hover:bg-surface-muted disabled:opacity-50 focus-visible:outline-brand-ring">
                      <UserPlus size={16} /> {saving === contact.id ? 'Añadiendo…' : 'Añadir'}
                    </button>
                  </li>
                ))}
              </ul>}
        </div>
      </div>
    </div>, document.body,
  );
}

export default function UserContactsPanel() {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<number | null>(null);
  const [pending, setPending] = useState(false);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    contactService.list().then((rows) => {
      if (active) setContacts(rows);
    }).catch((err: unknown) => {
      if (active) setError(errorMessage(err));
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [revision]);

  async function remove(id: number) {
    setPending(true);
    setError('');
    try {
      await contactService.remove(id);
      setRemoving(null);
      setMessage('Contacto eliminado.');
      setRevision((value) => value + 1);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <button type="button" onClick={() => { setMessage(''); setAdding(true); }}
          className="inline-flex min-h-10 items-center gap-2 rounded-md px-3 text-sm font-medium text-brand-text hover:bg-surface-muted focus-visible:outline-brand-ring">
          <Plus size={17} /> Añadir contacto
        </button>
      </div>
      {message && <p role="status" className="text-sm text-brand-text">{message}</p>}
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      {loading ? <p role="status" className="text-sm text-ink-muted">Cargando contactos…</p> :
        contacts.length === 0 ? <p className="text-sm text-ink-muted">Todavía no tienes contactos.</p> :
          <ul className="divide-y divide-line">
            {contacts.map((contact) => (
              <li key={contact.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div><p className="text-sm font-medium text-ink">{contact.full_name}</p>
                  <p className="text-xs text-ink-muted">{roleLabels[contact.role]}</p></div>
                {removing === contact.id ? (
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-ink-muted">¿Eliminar?</span>
                    <button type="button" disabled={pending} onClick={() => void remove(contact.id)} className="min-h-10 px-2 text-sm text-red-600">Confirmar</button>
                    <button type="button" disabled={pending} onClick={() => setRemoving(null)} className="min-h-10 px-2 text-sm text-ink-muted">Cancelar</button>
                  </div>
                ) : <button type="button" onClick={() => setRemoving(contact.id)} aria-label={`Eliminar a ${contact.full_name}`}
                  className="rounded-md p-2.5 text-ink-muted hover:bg-surface-muted hover:text-red-600 focus-visible:outline-brand-ring"><Trash2 size={17} /></button>}
              </li>
            ))}
          </ul>}
      {adding && <AddContactModal onClose={() => setAdding(false)} onAdded={() => {
        setMessage('Contacto añadido.');
        setRevision((value) => value + 1);
      }} />}
    </div>
  );
}
