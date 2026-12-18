import { useLayoutEffect, useRef } from 'react';

const focusable = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function visibleControls(dialog: Element): HTMLElement[] {
  return Array.from(dialog.querySelectorAll<HTMLElement>(focusable))
    .filter((element) => element.getClientRects().length > 0 && !element.closest('[inert]'));
}

export function useFormDialogFocus(open: boolean, titleId: string, onEscape?: () => void) {
  const escapeRef = useRef(onEscape);
  escapeRef.current = onEscape;
  useLayoutEffect(() => {
    if (!open) return;
    const dialog = document.getElementById(titleId)?.closest('[role="dialog"], [role="alertdialog"]');
    if (!dialog) return;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (!dialog.contains(document.activeElement)) {
      const controls = visibleControls(dialog);
      const firstField = controls.find((element) => element.matches('input, select, textarea'));
      (firstField || controls[0])?.focus();
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Tab' && event.key !== 'Escape') return;
      const dialogs = Array.from(document.querySelectorAll('[aria-modal="true"]'));
      if (dialogs[dialogs.length - 1] !== dialog) return;
      if (event.key === 'Escape' && escapeRef.current) {
        event.preventDefault();
        event.stopPropagation();
        escapeRef.current();
        return;
      }
      if (event.key !== 'Tab') return;
      const controls = visibleControls(dialog);
      const first = controls[0];
      const last = controls[controls.length - 1];
      if (!first || !last) return;
      if (event.shiftKey && (document.activeElement === first || !dialog.contains(document.activeElement))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (document.activeElement === last || !dialog.contains(document.activeElement))) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown, true);
    return () => {
      document.removeEventListener('keydown', onKeyDown, true);
      if (dialog.contains(document.activeElement) && previous?.isConnected) previous.focus();
    };
  }, [open, titleId]);
}
