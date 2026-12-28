import { useEffect, useState } from 'react';
import { contactService, type Contact } from '../../services/contact.service';
import { errorMessage } from './contactUtils';

export function useUserContacts() {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const [message, setMessage] = useState('');
  const [contactToDelete, setContactToDelete] = useState<Contact | null>(null);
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

  return {
    contacts, loading, loadError, actionError, setActionError, message, setMessage,
    contactToDelete, setContactToDelete, deleting, deleteError, setDeleteError,
    reload, handleConfirmDelete,
  };
}
