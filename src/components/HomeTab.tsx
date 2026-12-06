import { useState, useMemo } from 'react';
import { useAppContext } from '../context/AppContext';
import { DailyQuote } from './DailyQuote';
import { ReadingGraphCard } from './ReadingGraphCard';
import { AddBookDrawer } from './AddBookDrawer';
import { AddHighlightDrawer } from './AddHighlightDrawer';
import { BookCover } from './BookCover';
import { BookDetailDrawer } from './BookDetailDrawer';
import { ProgressDrawer } from './ProgressDrawer';
import { getLocalDateString, getBookProgress, parseCalendarDate } from '../services/storage';
import { FEATURES } from '../config/features';

const EditIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 20h9" /><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
  </svg>
);

const PlusIcon = ({ size = 14 }: { size?: number }) => (
  <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 5v14" /><path d="M5 12h14" />
  </svg>
);

const BookOpenIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
    <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
    <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
  </svg>
);

function formatStartedAgo(startDate?: string): string | null {
  const parsed = parseCalendarDate(startDate);
  if (!parsed) return null;
  const start = new Date(parsed.year, parsed.month - 1, parsed.day);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const days = Math.max(0, Math.round((today.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)));
  if (days === 0) return 'started today';
  if (days === 1) return 'started yesterday';
  if (days < 14) return `started ${days} days ago`;
  const weeks = Math.floor(days / 7);
  return `started ${weeks} week${weeks > 1 ? 's' : ''} ago`;
}

export function HomeTab() {
  const {
    books, yearlyGoal, showDiscoveryQuotes,
    saveGoal, showToast, updateBook,
  } = useAppContext();

  const [showAddBook, setShowAddBook] = useState(false);
  const [highlightTarget, setHighlightTarget] = useState<{ bookId?: string; page?: number } | null>(null);
  const [progressBookId, setProgressBookId] = useState<string | null>(null);
  const [detailBookId, setDetailBookId] = useState<string | null>(null);

  // Goal editing
  const [isEditingGoal, setIsEditingGoal] = useState(false);
  const [goalDraft, setGoalDraft] = useState(String(yearlyGoal));

  // Active book pagination & swiping states
  const activeBooks = useMemo(() => books.filter(b => b.status === 'reading'), [books]);
  const [activeBookIndex, setActiveBookIndex] = useState(0);

  const [touchStart, setTouchStart] = useState<number | null>(null);
  const [slideOffset, setSlideOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [isSnapping, setIsSnapping] = useState(false);
  const [isAnimating, setIsAnimating] = useState(false);

  const handleTouchStart = (e: React.TouchEvent) => {
    if (isAnimating) return;
    setTouchStart(e.targetTouches[0].clientX);
    setIsDragging(true);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (isAnimating || !touchStart || activeBooks.length <= 1) return;
    const currentX = e.targetTouches[0].clientX;
    const diff = currentX - touchStart;
    const clampedDiff = Math.max(-140, Math.min(140, diff));
    setSlideOffset(clampedDiff);
  };

  const handleTouchEnd = () => {
    if (isAnimating) return;
    setIsDragging(false);
    if (!touchStart || activeBooks.length <= 1) {
      setSlideOffset(0);
      return;
    }
    const minSwipeDistance = 50;
    if (slideOffset < -minSwipeDistance) {
      setIsAnimating(true);
      setSlideOffset(-320);
      setTimeout(() => {
        setIsSnapping(true);
        setActiveBookIndex(prev => (prev + 1) % activeBooks.length);
        setSlideOffset(320);
        setTimeout(() => {
          setIsSnapping(false);
          setSlideOffset(0);
          setTimeout(() => setIsAnimating(false), 200);
        }, 30);
      }, 180);
    } else if (slideOffset > minSwipeDistance) {
      setIsAnimating(true);
      setSlideOffset(320);
      setTimeout(() => {
        setIsSnapping(true);
        setActiveBookIndex(prev => (prev - 1 + activeBooks.length) % activeBooks.length);
        setSlideOffset(-320);
        setTimeout(() => {
          setIsSnapping(false);
          setSlideOffset(0);
          setTimeout(() => setIsAnimating(false), 200);
        }, 30);
      }, 180);
    } else {
      setSlideOffset(0);
    }
    setTouchStart(null);
  };

  const safeActiveBookIndex = activeBookIndex >= activeBooks.length ? 0 : activeBookIndex;
  const activeBook = activeBooks[safeActiveBookIndex];
  const progressBook = progressBookId ? books.find(b => b.id === progressBookId) || null : null;
  const detailBook = detailBookId ? books.find(b => b.id === detailBookId) || null : null;

  const currentYear = new Date().getFullYear();
  const finishedThisYear = books.filter(b =>
    b.status === 'completed' && b.endDate?.startsWith(currentYear.toString())
  ).length;
  const goalPct = Math.min(100, Math.round((finishedThisYear / (yearlyGoal || 1)) * 100));

  const handleGoalSave = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseInt(goalDraft, 10);
    if (isNaN(parsed) || parsed < 1 || parsed > 500) {
      showToast('Enter a reading goal between 1 and 500', 'error');
      return;
    }
    saveGoal(parsed);
    setIsEditingGoal(false);
  };

  const activeProgress = activeBook ? getBookProgress(activeBook) : null;
  const activeStarted = activeBook ? formatStartedAgo(activeBook.startDate) : null;

  return (
    <>
      <div className="home-tab fade-in">

        {/* 1. Currently Reading Hero (with subtle Library index tabs) */}
        {activeBooks.length > 0 ? (
          <section className="cr-folder-section" aria-label="Currently reading">
            <div className="cr-folder-tabs" role="tablist" aria-label="Currently reading books">
              {activeBooks.length > 1 ? (
                activeBooks.map((b, idx) => (
                  <button
                    key={b.id}
                    type="button"
                    role="tab"
                    aria-selected={idx === safeActiveBookIndex}
                    onClick={() => setActiveBookIndex(idx)}
                    className={`cr-folder-tab ${idx === safeActiveBookIndex ? 'active' : ''}`}
                    title={b.title}
                  >
                    {b.title}
                  </button>
                ))
              ) : (
                <span className="cr-folder-tab active" role="tab" aria-selected="true">
                  Reading now
                </span>
              )}
            </div>

            <div className="currently-reading-card currently-reading-card--tabbed glass-card">
              <div
                className="cr-book-body"
                onTouchStart={handleTouchStart}
                onTouchMove={handleTouchMove}
                onTouchEnd={handleTouchEnd}
                style={{
                  transform: `translateX(${slideOffset}px)`,
                  opacity: isAnimating && (slideOffset === 320 || slideOffset === -320) ? 0 : 1,
                  transition: (isDragging || isSnapping) ? 'none' : 'transform 0.2s cubic-bezier(0.2, 0.8, 0.2, 1), opacity 0.2s',
                  cursor: activeBooks.length > 1 ? 'grab' : 'default',
                  touchAction: 'pan-y',
                }}
              >
                <button
                  type="button"
                  className="cr-book-summary-btn"
                  onClick={() => setDetailBookId(activeBook.id)}
                  aria-label={`Open details for ${activeBook.title}`}
                >
                  <BookCover
                    coverColor={activeBook.coverColor}
                    coverUrl={activeBook.coverUrl}
                    title={activeBook.title}
                    author={activeBook.author}
                    size="medium"
                  />
                  <div className="currently-reading-info">
                    <h2 className="currently-reading-title">{activeBook.title}</h2>
                    <div className="currently-reading-author">
                      {activeBook.author}
                      {activeStarted && <span className="cr-duration-text">, {activeStarted}</span>}
                    </div>

                    {activeProgress ? (
                      <div className="cr-progress-block">
                        <div className="cr-progress-meta">
                          <span>{activeProgress.label}</span>
                          {activeProgress.hasPercent && (
                            <span className="cr-progress-pct">{activeProgress.percent}%</span>
                          )}
                        </div>
                        {activeProgress.hasPercent && (
                          <div className="progress-bar-container cr-progress-bar">
                            <div
                              className="progress-bar-fill"
                              style={{ width: `${activeProgress.percent}%` }}
                              role="progressbar"
                              aria-valuenow={activeProgress.percent}
                              aria-valuemin={0}
                              aria-valuemax={100}
                            />
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="cr-progress-empty">
                        {activeBook.totalPages
                          ? `${activeBook.totalPages} pages, not tracked yet`
                          : 'No progress logged yet'}
                      </div>
                    )}
                  </div>
                </button>
              </div>

              <div className="cr-card-actions">
                <button
                  type="button"
                  onClick={() => setProgressBookId(activeBook.id)}
                  className={`${FEATURES.HIGHLIGHTS_ENABLED ? 'btn-secondary' : 'btn-primary'} cr-action-btn`}
                >
                  Update progress
                </button>
                {FEATURES.HIGHLIGHTS_ENABLED && (
                  <button
                    type="button"
                    onClick={() => setHighlightTarget({ bookId: activeBook.id, page: activeBook.currentPage })}
                    className="btn-primary cr-action-btn"
                  >
                    Add highlight
                  </button>
                )}
              </div>
            </div>
          </section>
        ) : (
          (() => {
            const backlogBooks = books.filter(b => b.status === 'to-read');
            if (backlogBooks.length > 0) {
              return (
                <div className="currently-reading-empty glass-card">
                  <div className="currently-reading-empty-icon"><BookOpenIcon /></div>
                  <div className="currently-reading-empty-title">Start your next read</div>
                  <p className="currently-reading-empty-sub">
                    You have {backlogBooks.length} book{backlogBooks.length !== 1 ? 's' : ''} waiting on your shelf.
                  </p>
                  <div className="currently-reading-empty-controls">
                    <select
                      className="form-select"
                      style={{ fontSize: '13px', padding: '8px 12px' }}
                      defaultValue=""
                      onChange={(e) => {
                        const bookId = e.target.value;
                        if (bookId) {
                          const targetBook = books.find(b => b.id === bookId);
                          if (targetBook) {
                            updateBook({ ...targetBook, status: 'reading', startDate: getLocalDateString() });
                            showToast(`Started reading "${targetBook.title}"`);
                          }
                        }
                      }}
                    >
                      <option value="" disabled>Pick from want-to-read...</option>
                      {backlogBooks.map(b => (
                        <option key={b.id} value={b.id}>{b.title} — {b.author}</option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => setShowAddBook(true)}
                      className="btn-secondary"
                      style={{ padding: '8px 12px', fontSize: '12.5px' }}
                    >
                      <PlusIcon size={13} /> Add a new book
                    </button>
                  </div>
                </div>
              );
            }

            return (
              <div
                className="currently-reading-empty glass-card interactive-card"
                onClick={() => setShowAddBook(true)}
                role="button"
                tabIndex={0}
                onKeyDown={e => e.key === 'Enter' && setShowAddBook(true)}
              >
                <div className="currently-reading-empty-icon"><BookOpenIcon /></div>
                <div className="currently-reading-empty-title">Start your reading log</div>
                <p className="currently-reading-empty-sub">
                  {FEATURES.HIGHLIGHTS_ENABLED
                    ? 'Add a book you are reading to track progress and save highlights.'
                    : 'Add a book you are reading to track your progress and reading pace.'}
                </p>
                <button
                  type="button"
                  className="btn-primary"
                  style={{ width: 'auto', marginTop: '4px', padding: '9px 16px', fontSize: '13px' }}
                >
                  <PlusIcon size={14} /> Add book
                </button>
              </div>
            );
          })()
        )}

        {/* 2. Yearly Reading Goal Card */}
        <div className="glass-card home-progress-card">
          <div className="home-goal-section">
            <div className="home-goal-header">
              <span className="section-label">{currentYear} reading goal</span>
              {!isEditingGoal && (
                <button
                  type="button"
                  onClick={() => { setGoalDraft(String(yearlyGoal)); setIsEditingGoal(true); }}
                  className="icon-btn"
                  title="Edit reading goal"
                  aria-label="Edit reading goal"
                >
                  <EditIcon />
                </button>
              )}
            </div>

            {isEditingGoal ? (
              <form onSubmit={handleGoalSave} className="goal-edit-form">
                <label htmlFor="goal-input" className="form-label">Target books</label>
                <div className="goal-edit-row">
                  <input
                    id="goal-input"
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    placeholder="12"
                    value={goalDraft}
                    onChange={e => setGoalDraft(e.target.value.replace(/\D/g, '').slice(0, 3))}
                    onFocus={e => e.target.select()}
                    className="form-input goal-number-input"
                    autoFocus
                  />
                  <button type="submit" className="btn-primary">Save</button>
                  <button type="button" onClick={() => setIsEditingGoal(false)} className="btn-secondary">Cancel</button>
                </div>
              </form>
            ) : (
              <>
                <div className="home-goal-progress-label">
                  <span className="home-goal-count">
                    {finishedThisYear} of {yearlyGoal}
                    <span className="home-goal-of">books completed</span>
                  </span>
                  <span className="home-goal-pct">{goalPct}%</span>
                </div>
                <div className="progress-bar-container">
                  <div
                    className="progress-bar-fill"
                    style={{ width: `${goalPct}%` }}
                    role="progressbar"
                    aria-valuenow={goalPct}
                    aria-valuemin={0}
                    aria-valuemax={100}
                  />
                </div>
              </>
            )}
          </div>
        </div>

        {/* 3. Switchable Reading Activity Graph (Week / Month / Year) */}
        <ReadingGraphCard />

        {/* 4. Optional Book Discovery & Highlights (hidden by default) */}
        {FEATURES.HIGHLIGHTS_ENABLED && showDiscoveryQuotes && <DailyQuote />}

        {/* 5. Single Secondary Action to Add a Book */}
        {activeBooks.length > 0 && (
          <div className="home-footer-action">
            <button
              type="button"
              onClick={() => setShowAddBook(true)}
              className="btn-secondary home-action-btn"
            >
              <PlusIcon size={14} /> Add book
            </button>
          </div>
        )}
      </div>

      {/* Add Book Drawer */}
      {showAddBook && (
        <AddBookDrawer
          initialStatus={activeBooks.length === 0 ? 'reading' : 'to-read'}
          onClose={() => setShowAddBook(false)}
        />
      )}

      {/* Update Progress Drawer */}
      {progressBook && (
        <ProgressDrawer
          book={progressBook}
          onClose={() => setProgressBookId(null)}
        />
      )}

      {/* Book Detail Drawer */}
      {detailBook && (
        <BookDetailDrawer
          book={detailBook}
          onClose={() => setDetailBookId(null)}
        />
      )}

      {/* Add Highlight Drawer */}
      {FEATURES.HIGHLIGHTS_ENABLED && highlightTarget && (
        <AddHighlightDrawer
          initialBookId={highlightTarget.bookId}
          initialPage={highlightTarget.page}
          onClose={() => setHighlightTarget(null)}
        />
      )}
    </>
  );
}
