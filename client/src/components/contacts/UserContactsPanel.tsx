import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { WarningCircleIcon as WarningCircle, BellSimpleIcon as BellSimple, CheckIcon as Check, DotsThreeIcon as DotsThree, PlusIcon as Plus, MagnifyingGlassIcon as MagnifyingGlass, TrashIcon as Trash, UserPlusIcon as UserPlus, UsersThreeIcon as UsersThree, XIcon as X } from '@phosphor-icons/react';
import Modal from '../ui/Modal';
import DynamicCollapsible from '../ui/DynamicCollapsible';
import NotificationModal from '../notifications/NotificationModal';
import { LoadingSpinner, LoadingStatus, Skeleton } from '../ui/Loading';
import { contactService, type Contact } from '../../services/contact.service';

function errorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : 'Se produjo un error. Inténtalo de nuevo.';
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  const first = parts[0]?.[0] ?? '';
  const last = parts.length > 1 ? parts[parts.length - 1]?.[0] ?? '' : '';
  return `${first}${last}`.toUpperCase();
}

function ContactAvatar({ name }: { name: string }) {
  return (
    <span
      aria-hidden="true"
      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-line bg-surface-muted text-[11px] font-semibold text-ink-soft"
    >
      {initials(name)}
    </span>
  );
}

function ContactsSkeleton() {
  return (
    <div
      role="status"
      aria-label="Cargando contactos"
      className="space-y-2"
    >
      {[0, 1, 2].map((row) => (
        <div
          key={row}
          aria-hidden="true"
          className="flex items-center gap-2.5 rounded-md border border-line bg-surface px-3 py-2.5"
        >
          <Skeleton className="h-8 w-8 shrink-0 rounded-full" />
          <div className="min-w-0 flex-1 space-y-1.5">
            <Skeleton className="h-3 w-2/3" />
            <Skeleton tone="muted" className="h-2.5 w-1/3" />
          </div>
        </div>
      ))}
    </div>
  );
}

interface AddContactModalProps {
  onClose: () => void;
  onAdded: (contact: Contact) => void;
}

function AddContactModal({ onClose, onAdded }: AddContactModalProps) {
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

interface DeleteContactDialogProps {
  contact: Contact;
  deleting: boolean;
  error: string;
  onConfirm: () => void;
  onCancel: () => void;
}

function DeleteContactDialog({
  contact,
  deleting,
  error,
  onConfirm,
  onCancel,
}: DeleteContactDialogProps) {
  return (
    <Modal
      open
      onClose={onCancel}
      titleId="delete-contact-title"
      title="¿Eliminar contacto?"
      role="alertdialog"
      accent="danger"
      icon={<Trash className="h-4 w-4" weight="regular" />}
      iconClassName="text-danger-text"
      maxWidth="max-w-md"
      closeDisabled={deleting}
      mobileSheet
      footer={
        <div className="flex w-full flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onCancel}
            disabled={deleting}
            className="secondary-action min-h-11 w-full disabled:cursor-not-allowed disabled:opacity-60 sm:min-h-10 sm:w-auto"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={deleting}
            className="danger-action min-h-11 w-full disabled:cursor-not-allowed sm:min-h-10 sm:w-auto"
          >
            {deleting && <LoadingSpinner size="sm" className="text-current" />}
            Sí, eliminar contacto
          </button>
        </div>
      }
    >
      <p className="text-sm leading-relaxed text-ink-soft">
        <strong className="font-semibold text-ink">{contact.full_name}</strong>{' '}
        dejará de estar disponible como destinatario de tus notificaciones.
        Las notificaciones ya enviadas no se modificarán.
      </p>
      {error && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2 rounded-md border border-danger-border bg-danger-tint px-3 py-2 text-xs leading-relaxed text-danger-text"
        >
          <WarningCircle
            aria-hidden="true"
            className="mt-0.5 h-3.5 w-3.5 shrink-0"
            weight="regular"
          />
          <span>{error}</span>
        </div>
      )}
    </Modal>
  );
}

export default function UserContactsPanel() {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const [message, setMessage] = useState('');
  const [adding, setAdding] = useState(false);
  const [contactToDelete, setContactToDelete] = useState<Contact | null>(null);
  const [notificationContact, setNotificationContact] = useState<Contact | null>(null);
  const [optionsId, setOptionsId] = useState<number | null>(null);
  const [menuPosition, setMenuPosition] = useState({ top: 0, right: 0 });
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError('');
    contactService
      .list()
      .then((rows) => {
        if (active) setContacts(rows);
      })
      .catch((err: unknown) => {
        if (active) setLoadError(errorMessage(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [revision]);

  const reload = () => setRevision((value) => value + 1);

  useEffect(() => {
    if (optionsId === null) return;
    const close = () => setOptionsId(null);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
    };
    document.addEventListener('click', close);
    document.addEventListener('keydown', onKeyDown);
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    return () => {
      document.removeEventListener('click', close);
      document.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
    };
  }, [optionsId]);

  const query = search.trim().toLocaleLowerCase();
  const filteredContacts = query
    ? contacts.filter((contact) => [contact.full_name, contact.email]
        .some((value) => value.toLocaleLowerCase().includes(query)))
    : contacts;

  const handleConfirmDelete = async () => {
    if (!contactToDelete) return;
    setDeleting(true);
    setDeleteError('');
    try {
      await contactService.remove(contactToDelete.id);
      setMessage(`${contactToDelete.full_name} se eliminó de tus contactos.`);
      setActionError('');
      setContactToDelete(null);
      reload();
    } catch (err) {
      setDeleteError(errorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <section
      aria-labelledby="contacts-title"
      className="panel overflow-hidden"
    >
      <div className="flex items-center gap-2 border-b border-line-soft bg-surface-raised/60 px-4 py-3 sm:gap-3 sm:px-5 sm:py-4">
        <div className="min-w-0 flex-1">
          <h2 id="contacts-title" className="section-title my-auto">
            Contactos
          </h2>
        </div>
        <button
          type="button"
          aria-label={searchOpen ? 'Cerrar búsqueda de contactos' : 'Buscar contactos'}
          aria-expanded={searchOpen}
          title={searchOpen ? 'Cerrar búsqueda' : 'Buscar contactos'}
          onClick={() => {
            setSearchOpen(!searchOpen);
            setSearch('');
          }}
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-surface-muted hover:text-brand-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 sm:h-9 sm:w-9"
        >
          {searchOpen ? <X aria-hidden="true" className="h-4 w-4" /> : <MagnifyingGlass aria-hidden="true" className="h-4 w-4" />}
        </button>
        <button
          type="button"
          disabled={loading}
          onClick={() => {
            setMessage('');
            setActionError('');
            setAdding(true);
          }}
          aria-label="Añadir contacto"
          title="Añadir contacto"
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-surface-muted hover:text-brand-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 disabled:cursor-not-allowed disabled:opacity-60 sm:h-9 sm:w-9"
        >
          <Plus aria-hidden="true" className="h-4 w-4" weight="regular" />
        </button>
      </div>

      <div className="space-y-3 px-3 py-3 sm:px-5 sm:py-4">

        {searchOpen && (
          <div className="relative">
            <MagnifyingGlass aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            <input
              autoComplete="off"
              autoFocus
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Buscar contactos"
              aria-label="Buscar contactos"
              className="form-input min-h-10 pl-9 pr-10 text-base [&::-webkit-search-cancel-button]:appearance-none sm:text-sm"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Limpiar búsqueda"
                title="Limpiar búsqueda"
                className="absolute right-1 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40"
              >
                <X aria-hidden="true" className="h-4 w-4" weight="regular" />
              </button>
            )}
          </div>
        )}

        {message && (
          <div
            role="status"
            className="flex items-start gap-2 rounded-md border border-success-border bg-success-tint px-3 py-2 text-xs leading-relaxed text-success-text"
          >
            <Check
              aria-hidden="true"
              className="mt-0.5 h-3.5 w-3.5 shrink-0"
              weight="bold"
            />
            <span>{message}</span>
          </div>
        )}

        {actionError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-md border border-danger-border bg-danger-tint px-3 py-2 text-xs leading-relaxed text-danger-text"
          >
            <WarningCircle
              aria-hidden="true"
              className="mt-0.5 h-3.5 w-3.5 shrink-0"
              weight="regular"
            />
            <span>{actionError}</span>
          </div>
        )}

        {loading ? (
          <ContactsSkeleton />
        ) : loadError ? (
          <div
            role="alert"
            className="rounded-md border border-danger-border bg-danger-tint px-3 py-2.5 text-xs leading-relaxed text-danger-text"
          >
            <div className="flex items-start gap-2">
              <WarningCircle
                aria-hidden="true"
                className="mt-0.5 h-4 w-4 shrink-0"
                weight="regular"
              />
              <span>{loadError}</span>
            </div>
            <button
              type="button"
              onClick={reload}
              className="mt-2 rounded font-medium underline underline-offset-2 transition-colors hover:text-danger-deep-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40"
            >
              Reintentar
            </button>
          </div>
        ) : contacts.length === 0 ? (
          <div className="rounded-md border border-dashed border-line-emphasis bg-surface-raised px-4 py-6 text-center">
            <div className="mx-auto mb-2 flex h-9 w-9 items-center justify-center rounded-full border border-line bg-surface text-ink-muted">
              <UsersThree
                aria-hidden="true"
                className="h-4 w-4"
                weight="regular"
              />
            </div>
            <p className="text-sm font-medium text-ink-soft">
              Todavía no tienes contactos
            </p>
            <p className="mt-0.5 text-xs leading-relaxed text-ink-muted">
              Añade compañeros del equipo para enviarles notificaciones.
            </p>
          </div>
        ) : filteredContacts.length === 0 ? (
          <div className="rounded-md border border-dashed border-line-emphasis bg-surface-raised px-4 py-6 text-center">
            <p className="text-sm text-ink-muted">No se encontraron contactos.</p>
            <button
              type="button"
              onClick={() => setSearch('')}
              className="secondary-action mt-3 min-h-10"
            >
              Limpiar búsqueda
            </button>
          </div>
        ) : (
          <DynamicCollapsible open>
            <ul className="divide-y divide-line-soft overflow-hidden rounded-md border border-line">
              {filteredContacts.map((contact) => (
                <li
                  key={contact.id}
                  className="group bg-surface transition-colors hover:bg-surface-raised focus-within:bg-surface-raised"
                >
                  <div className="flex items-center justify-between gap-2 px-3 py-2 sm:py-2.5">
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
                    <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:none)]:opacity-100 sm:gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setOptionsId(null);
                          setNotificationContact(contact);
                        }}
                        aria-label={`Nueva notificación para ${contact.full_name}`}
                        title="Nueva notificación"
                        className="inline-flex h-10 w-10 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-surface-muted hover:text-brand-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 sm:h-7 sm:w-7"
                      >
                        <BellSimple
                          aria-hidden="true"
                          className="h-4 w-4"
                          weight="regular"
                        />
                      </button>
                      <button
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          const rect = event.currentTarget.getBoundingClientRect();
                          setMenuPosition({
                            top: rect.bottom + 44 > window.innerHeight ? rect.top - 40 : rect.bottom + 4,
                            right: Math.max(8, window.innerWidth - rect.right),
                          });
                          setOptionsId((current) => current === contact.id ? null : contact.id);
                        }}
                        aria-label={`Opciones de ${contact.full_name}`}
                        aria-expanded={optionsId === contact.id}
                        title="Opciones"
                        className="inline-flex h-10 w-10 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 sm:h-7 sm:w-7"
                      >
                        <DotsThree aria-hidden="true" className="h-4 w-4" weight="regular" />
                      </button>
                    </div>
                  </div>
                  {optionsId === contact.id && createPortal(
                    <div
                      style={{ top: menuPosition.top, right: menuPosition.right }}
                      className="fixed z-50 min-w-max rounded-md border border-line bg-surface p-1 shadow-lg"
                    >
                      <button
                        type="button"
                        autoFocus
                        onClick={() => {
                          setOptionsId(null);
                          setDeleteError('');
                          setContactToDelete(contact);
                        }}
                        className="inline-flex min-h-11 w-full items-center gap-2 rounded-md px-3 py-2 text-xs text-danger-text transition-colors hover:bg-danger-tint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40"
                      >
                        <Trash aria-hidden="true" className="h-3.5 w-3.5" weight="regular" />
                        Eliminar contacto
                      </button>
                    </div>,
                    document.body
                  )}
                </li>
              ))}
            </ul>
          </DynamicCollapsible>
        )}
      </div>

      {adding && (
        <AddContactModal
          onClose={() => setAdding(false)}
          onAdded={() => {
            setMessage('');
            setActionError('');
            reload();
          }}
        />
      )}

      {notificationContact && (
        <NotificationModal
          isOpen
          defaultRecipientId={notificationContact.id}
          onClose={() => setNotificationContact(null)}
        />
      )}

      {contactToDelete && (
        <DeleteContactDialog
          contact={contactToDelete}
          deleting={deleting}
          error={deleteError}
          onConfirm={() => void handleConfirmDelete()}
          onCancel={() => {
            if (!deleting) {
              setContactToDelete(null);
              setDeleteError('');
            }
          }}
        />
      )}
    </section>
  );
}
