import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useAppContext } from '../context/AppContext';
import { BookCover } from './BookCover';
import { FEATURES } from '../config/features';
import { StarRating } from './StarRating';

const CheckCircleIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
    <polyline points="22 4 12 14.01 9 11.01" />
  </svg>
);

const XIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
  </svg>
);

function formatFinishDuration(startDate?: string, endDate?: string): string | null {
  if (!startDate) return null;
  const sParts = startDate.split('-').map(Number);
  const eParts = (endDate || '').split('-').map(Number);
  if (sParts.length !== 3 || sParts.some(isNaN)) return null;
  const start = new Date(sParts[0], sParts[1] - 1, sParts[2]);
  const end =
    eParts.length === 3 && !eParts.some(isNaN)
      ? new Date(eParts[0], eParts[1] - 1, eParts[2])
      : new Date();
  const days = Math.max(0, Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)));
  if (days < 1) return 'Finished in a day';
  if (days === 1) return 'Finished in 1 day';
  if (days < 14) return `Finished in ${days} days`;
  const weeks = Math.floor(days / 7);
  return `Finished in ${weeks} week${weeks > 1 ? 's' : ''}`;
}

interface BookFinishedModalProps {
  onEditDetails?: (bookId: string) => void;
}

export function BookFinishedModal({ onEditDetails }: BookFinishedModalProps) {
  const {
    books,
    yearlyGoal,
    celebratingBookId,
    dismissCelebration,
    updateBook,
    getQuotesByBook,
    showToast,
  } = useAppContext();

  const book = celebratingBookId ? books.find(b => b.id === celebratingBookId) || null : null;

  const [rating, setRating] = useState(0);
  const [thoughts, setThoughts] = useState('');

  useEffect(() => {
    if (book) {
      setRating(book.rating || 0);
      setThoughts(book.thoughts || '');
    }
  }, [book]);

  useEffect(() => {
    if (!book) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') dismissCelebration();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [book, dismissCelebration]);

  if (!book) return null;

  const currentYear = new Date().getFullYear();
  const finishedThisYear = books.filter(
    b => b.status === 'completed' && b.endDate?.startsWith(currentYear.toString())
  ).length;
  const goalPct = Math.min(100, Math.round((finishedThisYear / (yearlyGoal || 1)) * 100));
  const durationLabel = formatFinishDuration(book.startDate, book.endDate);
  const highlightCount = getQuotesByBook(book.id).length;

  const summaryBits = [
    durationLabel,
    book.totalPages ? `${book.totalPages} pages` : null,
    FEATURES.HIGHLIGHTS_ENABLED && highlightCount > 0
      ? `${highlightCount} highlight${highlightCount === 1 ? '' : 's'}`
      : null,
  ].filter(Boolean);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateBook({
      ...book,
      rating: rating > 0 ? rating : undefined,
      thoughts: thoughts.trim() || undefined,
    });
    showToast(`Saved your wrap-up for "${book.title}"`);
    dismissCelebration();
  };

  return createPortal(
    <div
      className="onboarding-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="book-finished-title"
      onClick={dismissCelebration}
    >
      <div className="finished-modal-sheet" onClick={e => e.stopPropagation()}>
        <div className="finished-modal-top">
          <span className="finished-badge">
            <CheckCircleIcon />
            <span>Book #{Math.max(1, finishedThisYear)} of {currentYear}</span>
          </span>
          <button
            type="button"
            onClick={dismissCelebration}
            className="drawer-close-btn"
            aria-label="Close"
          >
            <XIcon />
          </button>
        </div>

        <div className="finished-hero">
          <div className="finished-cover-frame">
            <BookCover
              coverColor={book.coverColor}
              coverUrl={book.coverUrl}
              title={book.title}
              author={book.author}
              size="medium"
            />
          </div>
          <h2 id="book-finished-title" className="finished-book-title">{book.title}</h2>
          <p className="finished-book-author">{book.author}</p>
          {summaryBits.length > 0 && (
            <div className="finished-meta-row">
              {summaryBits.map((bit, i) => (
                <span key={i} className="finished-meta-pill">{bit}</span>
              ))}
            </div>
          )}
        </div>

        <div className="finished-goal-box">
          <div className="finished-goal-row">
            <span>
              <strong>{finishedThisYear} of {yearlyGoal}</strong> books finished in {currentYear}
            </span>
            <span className="finished-goal-pct">
              {goalPct >= 100 ? 'Goal reached' : `${goalPct}%`}
            </span>
          </div>
          <div className="progress-bar-container" style={{ marginTop: '6px' }}>
            <div className="progress-bar-fill" style={{ width: `${goalPct}%` }} />
          </div>
        </div>

        <form onSubmit={handleSave} className="finished-form">
          <div className="finished-rating-block">
            <span className="form-label">How did it land?</span>
            <StarRating value={rating} onChange={setRating} size={24} />
          </div>

          <div className="form-group" style={{ marginBottom: 'var(--space-14)' }}>
            <label htmlFor="finished-thoughts-input" className="form-label">
              Closing thought (optional)
            </label>
            <textarea
              id="finished-thoughts-input"
              placeholder="A line or takeaway to remember this book by..."
              value={thoughts}
              onChange={e => setThoughts(e.target.value)}
              className="form-textarea"
              rows={2}
              style={{ minHeight: '68px' }}
            />
          </div>

          <div className="finished-actions">
            <button type="submit" className="btn-primary">
              Done
            </button>
            {onEditDetails && (
              <button
                type="button"
                className="onboarding-sample-link"
                onClick={() => {
                  const id = book.id;
                  dismissCelebration();
                  onEditDetails(id);
                }}
              >
                Edit dates or full details
              </button>
            )}
          </div>
        </form>
      </div>
    </div>,
    document.querySelector('.app-container') || document.body
  );
}
