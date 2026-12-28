import { useEffect, useState } from 'react';
import { WarningCircleIcon as WarningCircle, CheckIcon as Check, MagnifyingGlassIcon as MagnifyingGlass, UserPlusIcon as UserPlus, XIcon as X } from '@phosphor-icons/react';
import Modal from '../ui/Modal';
import DynamicCollapsible from '../ui/DynamicCollapsible';
import { LoadingSpinner, LoadingStatus } from '../ui/Loading';
import { contactService, type Contact } from '../../services/contact.service';
import ContactAvatar from './ContactAvatar';
import { errorMessage } from './contactUtils';

interface AddContactModalProps {
  onClose: () => void;
  onAdded: (contact: Contact) => void;
}

export default function AddContactModal({ onClose, onAdded }: AddContactModalProps) {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<number | null>(null);
  const [addedIds, setAddedIds] = useState<Set<number>>(() => new Set());
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    contactService
      .available()
      .then((rows) => {
        if (active) setContacts(rows);
      })
      .catch((err: unknown) => {
        if (active) setError(errorMessage(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const trimmedSearch = search.trim().toLocaleLowerCase();
  const hasQuery = trimmedSearch.length > 0;
  const filtered = hasQuery
    ? contacts.filter((contact) =>
        contact.email.toLocaleLowerCase().includes(trimmedSearch),
      )
    : [];

  async function add(contact: Contact) {
    setSavingId(contact.id);
    setError('');
    try {
      await contactService.add(contact.id);
      setAddedIds((prev) => new Set(prev).add(contact.id));
      onAdded(contact);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSavingId(null);
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      titleId="add-contact-title"
      title="Añadir contacto"
      icon={<UserPlus className="h-4 w-4" weight="regular" />}
      maxWidth="max-w-md"
      closeDisabled={savingId !== null}
      mobileSheet
      bodyClassName="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-5 sm:px-6"
      footer={
        <div className="flex w-full items-center justify-end">
          <button
            type="button"
            onClick={onClose}
            disabled={savingId !== null}
            className="secondary-action min-h-11 w-full disabled:cursor-not-allowed disabled:opacity-60 sm:min-h-10 sm:w-auto"
          >
            Cerrar
          </button>
        </div>
      }
    >
      <div className="group relative">
        <MagnifyingGlass
          aria-hidden="true"
          className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint transition-colors group-focus-within:text-brand-text"
          weight="regular"
        />
        <input
          type="text"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Buscar por correo"
          aria-label="Buscar por correo"
          autoComplete="off"
          className="form-input min-h-10 pl-10 pr-10 text-base sm:text-sm"
        />
        {search && (
          <button
            type="button"
            onClick={() => setSearch('')}
            aria-label="Limpiar búsqueda"
            className="absolute right-1.5 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40"
          >
            <X className="h-3.5 w-3.5" weight="regular" />
          </button>
        )}
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-md border border-danger-border bg-danger-tint px-3 py-2 text-xs leading-relaxed text-danger-text"
        >
          <WarningCircle
            aria-hidden="true"
            className="mt-0.5 h-3.5 w-3.5 shrink-0"
            weight="regular"
          />
          <span>{error}</span>
        </div>
      )}

      <DynamicCollapsible open={hasQuery}>
          {loading ? (
            <LoadingStatus label="Cargando usuarios…" className="py-6" />
          ) : filtered.length === 0 ? (
            <p className="rounded-md border border-dashed border-line-emphasis bg-surface-raised px-4 py-6 text-center text-sm text-ink-muted">
              {contacts.length === 0
                ? 'No hay usuarios disponibles para añadir.'
                : `No se encontraron usuarios con el correo «${search.trim()}».`}
            </p>
          ) : (
            <ul className="divide-y divide-line-soft overflow-hidden rounded-md border border-line">
              {filtered.map((contact) => {
                const saving = savingId === contact.id;
                const added = addedIds.has(contact.id);
                return (
                  <li
                    key={contact.id}
                    className="flex items-center justify-between gap-3 bg-surface px-3 py-2.5"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <ContactAvatar name={contact.full_name} />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-ink">
                          {contact.full_name}
                        </p>
                        <p className="truncate text-xs text-ink-muted">
                          {contact.email}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={savingId !== null || added}
                      onClick={() => void add(contact)}
                      aria-label={
                        added
                          ? `${contact.full_name} añadido`
                          : saving
                            ? `Añadiendo a ${contact.full_name}`
                            : `Añadir a ${contact.full_name}`
                      }
                      title={
                        added
                          ? 'Añadido'
                          : saving
                            ? 'Añadiendo…'
                            : 'Añadir contacto'
                      }
                      className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 disabled:cursor-not-allowed ${
                        added
                          ? 'border-success-border bg-success-tint text-success-text'
                          : 'border-line-strong bg-surface text-brand-text hover:border-line-emphasis hover:bg-surface-muted disabled:opacity-50'
                      }`}
                    >
                      {added ? (
                        <Check
                          aria-hidden="true"
                          className="h-4 w-4"
                          weight="bold"
                        />
                      ) : saving ? (
                        <LoadingSpinner size="sm" className="text-current" />
                      ) : (
                        <UserPlus
                          aria-hidden="true"
                          className="h-4 w-4"
                          weight="regular"
                        />
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
      </DynamicCollapsible>
    </Modal>
  );
}
