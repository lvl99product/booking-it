import { useEffect, useRef, useState } from 'react';
import { useAppContext } from '../context/useAppContext';

export function MigrationModal() {
  const { pendingGuestMigration, resolveGuestMigration } = useAppContext();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [busyChoice, setBusyChoice] = useState<'merge' | 'keep-cloud' | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (pendingGuestMigration) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [pendingGuestMigration]);

  const handleChoice = async (choice: 'merge' | 'keep-cloud', downloadBackup = false) => {
    if (busyChoice) return;
    setBusyChoice(choice);
    try {
      await resolveGuestMigration(choice, downloadBackup);
    } finally {
      setBusyChoice(null);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      className="confirm-native-dialog"
      aria-labelledby="migration-dialog-title"
      aria-describedby="migration-dialog-desc"
      {...({ closedby: 'none' } as Record<string, string>)}
      onCancel={e => e.preventDefault()}
    >
      {pendingGuestMigration && (
        <div className="confirm-dialog migration-dialog">
          <div className="confirm-dialog__handle" />
          <h1 id="migration-dialog-title" className="confirm-dialog__title">
            You have guest books in this browser
          </h1>
          <p id="migration-dialog-desc" className="confirm-dialog__message">
            This browser has{' '}
            <strong>
              {pendingGuestMigration.guestBooksCount}{' '}
              {pendingGuestMigration.guestBooksCount === 1 ? 'book' : 'books'}
            </strong>
            {pendingGuestMigration.guestQuotesCount > 0 && (
              <>
                {' '}and{' '}
                <strong>
                  {pendingGuestMigration.guestQuotesCount}{' '}
                  {pendingGuestMigration.guestQuotesCount === 1 ? 'highlight' : 'highlights'}
                </strong>
              </>
            )}{' '}
            saved locally, and your account already has{' '}
            <strong>
              {pendingGuestMigration.cloudBooksCount}{' '}
              {pendingGuestMigration.cloudBooksCount === 1 ? 'book' : 'books'}
            </strong>{' '}
            synced. How would you like to continue?
          </p>

          <div className="migration-dialog__actions">
            <button
              type="button"
              disabled={Boolean(busyChoice)}
              onClick={() => handleChoice('merge', false)}
              className="btn-primary"
              autoFocus
            >
              {busyChoice === 'merge' ? 'Merging…' : 'Merge guest books into account'}
            </button>
            <button
              type="button"
              disabled={Boolean(busyChoice)}
              onClick={() => handleChoice('keep-cloud', true)}
              className="btn-secondary"
            >
              {busyChoice === 'keep-cloud' ? 'Loading…' : 'Download local backup & use cloud'}
            </button>
            <button
              type="button"
              disabled={Boolean(busyChoice)}
              onClick={() => handleChoice('keep-cloud', false)}
              className="onboarding-sample-link"
            >
              Discard local guest data and use cloud
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}
