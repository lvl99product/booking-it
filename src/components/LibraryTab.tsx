import { lazy, Suspense, useMemo, useState } from 'react';
import { useAppContext } from '../context/useAppContext';
import { BookCover } from './BookCover';
import { BookDetailDrawer } from './BookDetailDrawer';
import { AddBookDrawer } from './AddBookDrawer';

const BookmarkedModal = lazy(() =>
  import('./BookmarkedModal').then(m => ({ default: m.BookmarkedModal }))
);
import {
  BOOK_STATUS_META,
  formatCalendarDate,
  formatTimestampDate,
  getBookProgress,
  getBookSortTimestamp,
  getBookYear,
} from '../services/storage';
import type { Book, BookStatus } from '../types';

const LibraryIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
    <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
  </svg>
);

const PlusIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 5v14" /><path d="M5 12h14" />
  </svg>
);

const InfoIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="10" />
    <line x1="12" y1="16" x2="12" y2="12" />
    <line x1="12" y1="8" x2="12.01" y2="8" />
  </svg>
);

const CloseIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
  </svg>
);

const ListIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="8" y1="6" x2="21" y2="6" />
    <line x1="8" y1="12" x2="21" y2="12" />
    <line x1="8" y1="18" x2="21" y2="18" />
    <line x1="3" y1="6" x2="3.01" y2="6" />
    <line x1="3" y1="12" x2="3.01" y2="12" />
    <line x1="3" y1="18" x2="3.01" y2="18" />
  </svg>
);

const GridIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="3" width="7" height="7" rx="1" />
    <rect x="14" y="3" width="7" height="7" rx="1" />
    <rect x="14" y="14" width="7" height="7" rx="1" />
    <rect x="3" y="14" width="7" height="7" rx="1" />
  </svg>
);

const TuckedBookmarkIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M6 3a2 2 0 0 0-2 2v16l8-4.8L20 21V5a2 2 0 0 0-2-2H6Z" />
  </svg>
);

type LibraryFilter = 'all' | BookStatus;
type LibrarySort = 'year-desc' | 'year-asc' | 'title';
type LibraryViewMode = 'list' | 'grid';

const FILTER_OPTIONS: { value: LibraryFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'reading', label: 'Reading' },
  { value: 'completed', label: 'Completed' },
  { value: 'to-read', label: 'Want to read' },
  { value: 'abandoned', label: 'Abandoned' },
];

function getBookDateLabel(book: Book): string {
  if (book.status === 'completed') {
    const completed = formatCalendarDate(book.endDate);
    if (completed) return `Completed ${completed}`;
  }
  return `Added ${formatTimestampDate(book.createdAt)}`;
}

export function LibraryTab() {
  const { books, getQuotesByBook, libraryTipDismissed, dismissLibraryTip } = useAppContext();
  const [filter, setFilter] = useState<LibraryFilter>('all');
  const [selectedYear, setSelectedYear] = useState<number | 'all'>('all');
  const [sortBy, setSortBy] = useState<LibrarySort>('year-desc');
  const [viewMode, setViewMode] = useState<LibraryViewMode>('list');
  const [selectedBookId, setSelectedBookId] = useState<string | null>(null);
  const [showAddBook, setShowAddBook] = useState(false);
  const [showBookmarked, setShowBookmarked] = useState(false);

  const availableYears = useMemo(() => {
    const years = new Set<number>();
    for (const book of books) {
      years.add(getBookYear(book));
    }
    if (years.size === 0) {
      years.add(new Date().getFullYear());
    }
    return Array.from(years).sort((a, b) => b - a);
  }, [books]);

  const effectiveYear: number | 'all' =
    selectedYear === 'all' || availableYears.includes(selectedYear) ? selectedYear : 'all';

  const filteredBooks = useMemo(() => {
    const matching = books.filter(book => {
      const matchesStatus = filter === 'all' ? true : book.status === filter;
      const matchesYear = effectiveYear === 'all' ? true : getBookYear(book) === effectiveYear;
      return matchesStatus && matchesYear;
    });

    return [...matching].sort((a, b) => {
      if (sortBy === 'title') {
        return a.title.localeCompare(b.title);
      }
      const timeA = getBookSortTimestamp(a);
      const timeB = getBookSortTimestamp(b);
      if (sortBy === 'year-asc') {
        return timeA - timeB;
      }
      return timeB - timeA;
    });
  }, [books, filter, effectiveYear, sortBy]);

  const selectedBook: Book | null = selectedBookId ? books.find(b => b.id === selectedBookId) || null : null;

  const handleOpenBook = (bookId: string) => {
    if (!libraryTipDismissed) {
      dismissLibraryTip();
    }
    setSelectedBookId(bookId);
  };

  const initialAddStatus: BookStatus = filter === 'all' ? 'to-read' : filter;
  const easterEggYear = effectiveYear === 'all' ? new Date().getFullYear() : effectiveYear;

  return (
    <div className="library-tab fade-in">
      <search className="library-controls-stack" aria-label="Filter and sort library">
        {/* Status filter tabs + compact add button */}
        <div className="library-toolbar">
          <div className="library-filter-tabs" role="tablist" aria-label="Book shelf filter">
            {FILTER_OPTIONS.map(option => (
              <button
                key={option.value}
                type="button"
                role="tab"
                aria-selected={filter === option.value}
                onClick={() => setFilter(option.value)}
                className={`library-filter-tab ${filter === option.value ? 'active' : ''}`}
              >
                {option.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setShowAddBook(true)}
            className="btn-primary library-add-pill"
            aria-label="Add book"
          >
            <PlusIcon />
            <span>Add</span>
          </button>
        </div>

        {/* Year filter pills + sort + layout toggle */}
        <div className="library-secondary-bar">
          <div className="library-year-pills" role="group" aria-label="Filter by year">
            <button
              type="button"
              onClick={() => setSelectedYear('all')}
              className={`year-pill ${effectiveYear === 'all' ? 'active' : ''}`}
              aria-pressed={effectiveYear === 'all'}
            >
              All years
            </button>
            {availableYears.map(year => (
              <button
                key={year}
                type="button"
                onClick={() => setSelectedYear(year)}
                className={`year-pill ${effectiveYear === year ? 'active' : ''}`}
                aria-pressed={effectiveYear === year}
              >
                {year}
              </button>
            ))}
          </div>

          <div className="library-subcontrols">
            <select
              value={sortBy}
              onChange={e => setSortBy(e.target.value as LibrarySort)}
              className="form-select library-sort-select"
              aria-label="Sort books"
            >
              <option value="year-desc">Newest first</option>
              <option value="year-asc">Oldest first</option>
              <option value="title">Title A–Z</option>
            </select>

            <div className="library-view-toggle" role="group" aria-label="Library layout">
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`library-view-btn ${viewMode === 'list' ? 'active' : ''}`}
                aria-label="List view"
                aria-pressed={viewMode === 'list'}
                title="List view"
              >
                <ListIcon />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={`library-view-btn ${viewMode === 'grid' ? 'active' : ''}`}
                aria-label="Grid view"
                aria-pressed={viewMode === 'grid'}
                title="Grid view"
              >
                <GridIcon />
              </button>
            </div>
          </div>
        </div>
      </search>

      {/* One-time contextual nudge for shelf actions */}
      {!libraryTipDismissed && filteredBooks.length > 0 && (
        <div className="library-tip-banner" role="note">
          <span className="library-tip-icon"><InfoIcon /></span>
          <p>Tap any book to update its status, edit dates, leave a rating, or add highlights.</p>
          <button
            type="button"
            onClick={dismissLibraryTip}
            className="library-tip-close"
            aria-label="Dismiss tip"
          >
            <CloseIcon />
          </button>
        </div>
      )}

      {/* Book list (default) or grid */}
      {filteredBooks.length > 0 ? (
        viewMode === 'list' ? (
          <div className="book-list" role="list" aria-label="Books">
            {filteredBooks.map(book => {
              const quoteCount = getQuotesByBook(book.id).length;
              const progress = book.status === 'reading' ? getBookProgress(book) : null;
              const dateLabel = getBookDateLabel(book);

              return (
                <button
                  key={book.id}
                  type="button"
                  role="listitem"
                  className="book-list-row"
                  onClick={() => handleOpenBook(book.id)}
                  aria-label={`${book.title} by ${book.author}, ${BOOK_STATUS_META[book.status].shortLabel}, ${dateLabel}`}
                >
                  <BookCover
                    coverColor={book.coverColor}
                    coverUrl={book.coverUrl}
                    title={book.title}
                    author={book.author}
                    size="mini"
                  />

                  <div className="book-list-main">
                    <div className="book-list-top">
                      <span className="book-list-title">{book.title}</span>
                      <span className={`status-pill status-pill--${book.status}`}>
                        {BOOK_STATUS_META[book.status].shortLabel}
                      </span>
                    </div>

                    <div className="book-list-author">{book.author}</div>

                    <div className="book-list-meta">
                      <span className="book-list-date">{dateLabel}</span>
                      {book.rating !== undefined && book.rating > 0 && (
                        <span className="book-list-rating" aria-label={`Rated ${book.rating} out of 5`}>
                          {'★'.repeat(book.rating)}
                        </span>
                      )}
                      {progress && progress.hasPercent && (
                        <span className="book-list-progress">{progress.percent}% read</span>
                      )}
                      {quoteCount > 0 && (
                        <span className="book-list-notes">
                          {quoteCount} {quoteCount === 1 ? 'highlight' : 'highlights'}
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="book-card-grid">
            {filteredBooks.map(book => {
              const quoteCount = getQuotesByBook(book.id).length;
              const progress = book.status === 'reading' ? getBookProgress(book) : null;

              return (
                <div
                  key={book.id}
                  className="book-item-card"
                  onClick={() => handleOpenBook(book.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={e => e.key === 'Enter' && handleOpenBook(book.id)}
                  aria-label={`${book.title} by ${book.author}`}
                >
                  <BookCover
                    coverColor={book.coverColor}
                    coverUrl={book.coverUrl}
                    title={book.title}
                    author={book.author}
                    size="large"
                    status={filter === 'all' ? book.status : undefined}
                    rating={book.rating}
                    quoteCount={quoteCount}
                  />
                  <div className="book-item-caption">
                    <div className="book-item-title">{book.title}</div>
                    <div className="book-item-author">{book.author}</div>
                    <div className="book-item-date">{getBookDateLabel(book)}</div>
                    {progress && progress.hasPercent && (
                      <div className="book-item-progress">
                        <div className="progress-bar-container">
                          <div className="progress-bar-fill" style={{ width: `${progress.percent}%` }} />
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : (
        <div className="empty-state">
          <LibraryIcon />
          <h3>
            {effectiveYear !== 'all' ? `No books found for ${effectiveYear}` : 'No books on this shelf'}
          </h3>
          <p>
            {effectiveYear !== 'all'
              ? 'Try switching to All Years or choosing a different status.'
              : filter === 'reading'
                ? 'Add a book to Reading to track your progress.'
                : filter === 'completed'
                  ? 'Completed books will appear here with your completion dates and ratings.'
                  : filter === 'to-read'
                    ? 'Save books you want to read next.'
                    : filter === 'abandoned'
                      ? 'Books you decide to set aside will appear here.'
                      : 'Add your first book to build your library.'}
          </p>
        </div>
      )}

      {/* Hidden Easter Egg: Tucked-in ribbon bookmark at the foot of the library */}
      <footer className="library-easter-egg-wrap">
        <button
          type="button"
          onClick={() => setShowBookmarked(true)}
          className="library-easter-egg-btn"
          aria-label={`Open ${easterEggYear} Bookmarked year in review`}
        >
          <span className="library-easter-egg-ribbon">
            <TuckedBookmarkIcon />
          </span>
          <span className="library-easter-egg-copy">
            <span className="library-easter-egg-title">Psst — a tucked-in bookmark</span>
            <span className="library-easter-egg-sub">Unwrap {easterEggYear} Bookmarked</span>
          </span>
        </button>
      </footer>

      {selectedBook && (
        <BookDetailDrawer
          book={selectedBook}
          onClose={() => setSelectedBookId(null)}
        />
      )}

      {showAddBook && (
        <AddBookDrawer
          initialStatus={initialAddStatus}
          onClose={() => setShowAddBook(false)}
        />
      )}

      {showBookmarked && (
        <Suspense fallback={null}>
          <BookmarkedModal
            isOpen={showBookmarked}
            initialYear={easterEggYear}
            onClose={() => setShowBookmarked(false)}
          />
        </Suspense>
      )}
    </div>
  );
}
