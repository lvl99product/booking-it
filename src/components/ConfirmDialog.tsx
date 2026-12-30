import { useEffect, useRef } from 'react';
import { useAppContext } from '../context/useAppContext';

export function ConfirmDialog() {
  const { confirmOptions, dismissConfirm } = useAppContext();
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (confirmOptions) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [confirmOptions]);

  // Light-dismiss fallback for browsers without <dialog closedby="any"> (e.g. Safari)
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || 'closedBy' in HTMLDialogElement.prototype) return;

    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };

    let pressedOutside = false;
    const onPointerDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const onPointerUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) {
        dialog.close('cancel');
      }
      pressedOutside = false;
    };

    dialog.addEventListener('pointerdown', onPointerDown);
    dialog.addEventListener('pointerup', onPointerUp);
    return () => {
      dialog.removeEventListener('pointerdown', onPointerDown);
      dialog.removeEventListener('pointerup', onPointerUp);
    };
  }, []);

  const handleClose = () => {
    const dialog = dialogRef.current;
    const result = dialog?.returnValue || '';
    if (dialog) dialog.returnValue = '';

    const opts = confirmOptions;
    dismissConfirm();
    if (result === 'confirm' && opts) {
      opts.onConfirm();
    }
  };

  return (
    <dialog
      ref={dialogRef}
      className="confirm-native-dialog"
      aria-labelledby="confirm-dialog-title"
      aria-describedby="confirm-dialog-message"
      {...({ closedby: 'any' } as Record<string, string>)}
      onClose={handleClose}
    >
      {confirmOptions && (
        <div className="confirm-dialog">
          <div className="confirm-dialog__handle" />
          <h1 id="confirm-dialog-title" className="confirm-dialog__title">
            {confirmOptions.title}
          </h1>
          <p id="confirm-dialog-message" className="confirm-dialog__message">
            {confirmOptions.message}
          </p>
          <form method="dialog" className="confirm-dialog__actions">
            <button
              type="submit"
              value="cancel"
              autoFocus={Boolean(confirmOptions.isDanger)}
              className="btn-secondary confirm-dialog__cancel"
            >
              Cancel
            </button>
            <button
              type="submit"
              value="confirm"
              autoFocus={!confirmOptions.isDanger}
              className={confirmOptions.isDanger ? 'btn-danger' : 'btn-primary'}
            >
              {confirmOptions.confirmLabel ?? 'Confirm'}
            </button>
          </form>
        </div>
      )}
    </dialog>
  );
}
