import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { WarningCircleIcon as WarningCircle, BellSimpleIcon as BellSimple, CheckIcon as Check, DotsThreeIcon as DotsThree, PlusIcon as Plus, MagnifyingGlassIcon as MagnifyingGlass, TrashIcon as Trash, UsersThreeIcon as UsersThree, XIcon as X } from '@phosphor-icons/react';
import { usePresence } from '../../hooks/usePresence';
import DynamicCollapsible from '../ui/DynamicCollapsible';
import NotificationModal from '../notifications/NotificationModal';
import { Skeleton } from '../ui/Loading';
import type { Contact } from '../../services/contact.service';
import AddContactModal from './AddContactModal';
import ContactAvatar from './ContactAvatar';
import DeleteContactDialog from './DeleteContactDialog';
import { useUserContacts } from './useUserContacts';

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

export default function UserContactsPanel() {
  const {
    contacts, loading, loadError, actionError, setActionError, message, setMessage,
    contactToDelete, setContactToDelete, deleting, deleteError, setDeleteError,
    reload, handleConfirmDelete,
  } = useUserContacts();
  const [searchOpen, setSearchOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [adding, setAdding] = useState(false);
  const [notificationContact, setNotificationContact] = useState<Contact | null>(null);
  const [optionsId, setOptionsId] = useState<number | null>(null);
  const [menuContact, setMenuContact] = useState<Contact | null>(null);
  const [menuPosition, setMenuPosition] = useState({ top: 0, right: 0 });
  const menuTriggerRef = useRef<HTMLButtonElement | null>(null);
  const menuPresence = usePresence(optionsId !== null, 120);

  useEffect(() => {
    if (optionsId === null && !menuPresence.mounted) setMenuContact(null);
  }, [menuPresence.mounted, optionsId]);

  useEffect(() => {
    if (optionsId === null) return;
    const close = () => setOptionsId(null);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        menuTriggerRef.current?.focus();
        close();
      }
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
          ref={menuTriggerRef}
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
                    <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:none)]:opacity-100 sm:gap-1">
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
                          menuTriggerRef.current = event.currentTarget;
                          const rect = event.currentTarget.getBoundingClientRect();
                          setMenuPosition({
                            top: rect.bottom + 44 > window.innerHeight ? rect.top - 40 : rect.bottom + 4,
                            right: Math.max(8, window.innerWidth - rect.right),
                          });
                          setMenuContact(contact);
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
                </li>
              ))}
            </ul>
          </DynamicCollapsible>
        )}
        {menuPresence.mounted && menuContact && createPortal(
          <div
            aria-hidden={menuPresence.exiting || undefined}
            ref={(element) => { element?.toggleAttribute('inert', menuPresence.exiting); }}
            style={{ top: menuPosition.top, right: menuPosition.right }}
            className={`fixed z-50 min-w-max rounded-md border border-line bg-surface p-1 shadow-lg ${
              menuPresence.exiting
                ? 'popover-exit'
                : 'popover-enter'
            }`}
          >
            <button
              type="button"
              autoFocus
              onClick={() => {
                setOptionsId(null);
                setDeleteError('');
                setContactToDelete(menuContact);
              }}
              className="inline-flex min-h-11 w-full items-center gap-2 rounded-md px-3 py-2 text-xs text-danger-text transition-colors hover:bg-danger-tint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40"
            >
              <Trash aria-hidden="true" className="h-3.5 w-3.5" weight="regular" />
              Eliminar contacto
            </button>
          </div>,
          document.body,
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
