import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import type { Book } from '../types';
import { useAppContext } from '../context/AppContext';
import { BookCover } from './BookCover';
import { getLocalDateString } from '../services/storage';

const XIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
  </svg>
);

interface ProgressDrawerProps {
  book: Book;
  onClose: () => void;
  onMarkFinished?: (finishedBook: Book) => void;
}

export function ProgressDrawer({ book, onClose, onMarkFinished }: ProgressDrawerProps) {
  const { updateBook, logReadingToday, showToast } = useAppContext();

  const [currentPageStr, setCurrentPageStr] = useState(
    book.currentPage !== undefined ? String(book.currentPage) : ''
  );
  const [totalPagesStr, setTotalPagesStr] = useState(
    book.totalPages !== undefined ? String(book.totalPages) : ''
  );

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const parsedCurrent = currentPageStr.trim() === '' ? undefined : parseInt(currentPageStr, 10);
  const parsedTotal = totalPagesStr.trim() === '' ? undefined : parseInt(totalPagesStr, 10);

  const computedPercent =
    parsedCurrent !== undefined && parsedTotal && parsedTotal > 0
      ? Math.min(100, Math.max(0, Math.round((parsedCurrent / parsedTotal) * 100)))
      : null;

  const isAtEnd = Boolean(
    parsedTotal && parsedTotal > 0 && parsedCurrent !== undefined && parsedCurrent >= parsedTotal
  );

  const bumpPages = (delta: number) => {
    const base = parsedCurrent ?? 0;
    const rawNext = Math.max(0, base + delta);
    const next = parsedTotal && parsedTotal > 0 ? Math.min(parsedTotal, rawNext) : rawNext;
    setCurrentPageStr(String(next));
  };

  const buildUpdatedBook = (markFinished: boolean): Book => {
    const nextTotalPages = parsedTotal && parsedTotal > 0 ? parsedTotal : undefined;
    const clampedCurrent =
      parsedCurrent !== undefined
        ? nextTotalPages
          ? Math.min(nextTotalPages, Math.max(0, parsedCurrent))
          : Math.max(0, parsedCurrent)
        : undefined;

    if (markFinished) {
      return {
        ...book,
        status: 'finished',
        endDate: book.endDate || getLocalDateString(),
        totalPages: nextTotalPages,
        currentPage: nextTotalPages ?? clampedCurrent,
      };
    }

    return {
      ...book,
      currentPage: clampedCurrent,
      totalPages: nextTotalPages,
    };
  };

  const handleSave = (e: React.FormEvent, markFinished = false) => {
    e.preventDefault();
    if (parsedCurrent === undefined && !markFinished) {
      showToast('Enter a page number to update progress', 'error');
      return;
    }

    const updated = buildUpdatedBook(markFinished);
    updateBook(updated);
    const newlyLogged = logReadingToday(true);

    if (markFinished) {
      showToast(`Finished "${book.title}"`);
      onClose();
      onMarkFinished?.(updated);
      return;
    }

    showToast(newlyLogged ? 'Progress saved and day logged' : 'Reading progress updated');
    onClose();
  };

  return createPortal(
    <div
      className="drawer-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="progress-drawer-title"
      onClick={onClose}
    >
      <div className="drawer-content" onClick={e => e.stopPropagation()}>
        <div className="drawer-handle" />
        <div className="drawer-header">
          <div className="drawer-header-book">
            <BookCover
              coverColor={book.coverColor}
              coverUrl={book.coverUrl}
              title={book.title}
              author={book.author}
              size="mini"
            />
            <div className="drawer-header-info">
              <h3 id="progress-drawer-title" className="drawer-title">Update progress</h3>
              <p className="drawer-subtitle">{book.title} — {book.author}</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="drawer-close-btn" aria-label="Close drawer">
            <XIcon />
          </button>
        </div>

        <form onSubmit={e => handleSave(e, false)}>
          <div className="form-row">
            <div className="form-group">
              <label htmlFor="progress-current-page" className="form-label">Current page</label>
              <input
                id="progress-current-page"
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                placeholder="e.g. 142"
                value={currentPageStr}
                onChange={e => setCurrentPageStr(e.target.value.replace(/\D/g, '').slice(0, 5))}
                onFocus={e => e.target.select()}
                className="form-input"
                autoFocus
              />
            </div>
            <div className="form-group">
              <label htmlFor="progress-total-pages" className="form-label">Total pages (optional)</label>
              <input
                id="progress-total-pages"
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                placeholder="e.g. 320"
                value={totalPagesStr}
                onChange={e => setTotalPagesStr(e.target.value.replace(/\D/g, '').slice(0, 5))}
                className="form-input"
              />
            </div>
          </div>

          <div className="progress-quick-bumps" aria-label="Quick add pages">
            {[10, 25, 50].map(step => (
              <button
                key={step}
                type="button"
                onClick={() => bumpPages(step)}
                className="progress-bump-chip"
              >
                +{step}p
              </button>
            ))}
          </div>

          {computedPercent !== null && (
            <div className="progress-drawer-preview">
              <div className="progress-drawer-preview-row">
                <span>Progress preview</span>
                <strong>{computedPercent}%</strong>
              </div>
              <div className="progress-bar-container">
                <div
                  className="progress-bar-fill"
                  style={{ width: `${computedPercent}%` }}
                  role="progressbar"
                  aria-valuenow={computedPercent}
                  aria-valuemin={0}
                  aria-valuemax={100}
                />
              </div>
            </div>
          )}

          {isAtEnd && (
            <div className="progress-finish-banner">
              <span>You reached the end. Ready to mark this book as finished?</span>
            </div>
          )}

          <div className="drawer-actions">
            {isAtEnd ? (
              <>
                <button
                  type="button"
                  onClick={e => handleSave(e, true)}
                  className="btn-primary"
                >
                  Save &amp; mark finished
                </button>
                <button type="submit" className="btn-secondary">
                  Save progress only
                </button>
              </>
            ) : (
              <>
                <button type="submit" className="btn-primary">Save progress</button>
                <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
              </>
            )}
          </div>
        </form>
      </div>
    </div>,
    document.querySelector('.app-container') || document.body
  );
}
