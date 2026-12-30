import { useState, useMemo, useEffect } from 'react';
import { useAppContext } from '../context/useAppContext';
import { CURATED_LITERARY_QUOTES, getLocalDateString } from '../services/storage';

const CompassIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="10" />
    <polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76" />
  </svg>
);

const ShuffleIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="18 3 21 6 18 9" />
    <polyline points="18 15 21 18 18 21" />
    <path d="M3 6h4.5c3.5 0 5.5 12 9 12H21" />
    <path d="M3 18h4.5c1.5 0 2.7-2 3.8-4.4" />
    <path d="M14.2 9.6C15.2 7.5 16.3 6 17.5 6H21" />
  </svg>
);

const PlusIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 5v14" /><path d="M5 12h14" />
  </svg>
);

const CheckIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="20 6 9 17 4 12" />
  </svg>
);

interface DiscoveryQuoteCardProps {
  seedOffset?: number;
  headerRight?: React.ReactNode;
  showDisableLink?: boolean;
}

export function DiscoveryQuoteCard({
  seedOffset = 0,
  headerRight,
  showDisableLink = false,
}: DiscoveryQuoteCardProps) {
  const { books, addBook, showToast, toggleDiscoveryQuotes } = useAppContext();

  const dayKey = getLocalDateString();
  const dayNum = dayKey.split('-').reduce((acc, n) => acc + parseInt(n, 10), 0);

  const [shuffleCount, setShuffleCount] = useState(0);
  const [pinnedQuoteId, setPinnedQuoteId] = useState<string | null>(null);
  const [isFading, setIsFading] = useState(false);

  useEffect(() => {
    setIsFading(false);
  }, [shuffleCount]);

  // Prefer books not yet in the user's library; fall back to full list if all added
  const ownedTitles = useMemo(
    () => new Set(books.map(b => b.title.trim().toLowerCase())),
    [books]
  );

  const pool = useMemo(() => {
    const unread = CURATED_LITERARY_QUOTES.filter(
      q => !ownedTitles.has(q.bookTitle.trim().toLowerCase())
    );
    return unread.length > 0 ? unread : CURATED_LITERARY_QUOTES;
  }, [ownedTitles]);

  const current =
    (pinnedQuoteId && CURATED_LITERARY_QUOTES.find(q => q.id === pinnedQuoteId)) ||
    pool[(dayNum + seedOffset + shuffleCount) % pool.length];
  const isAlreadyInLibrary = ownedTitles.has(current.bookTitle.trim().toLowerCase());

  const handleShuffle = () => {
    setIsFading(true);
    setTimeout(() => {
      setPinnedQuoteId(null);
      setShuffleCount(c => c + 1);
    }, 130);
  };

  const handleAddWantToRead = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.currentTarget.blur();
    if (isAlreadyInLibrary) return;
    setPinnedQuoteId(current.id);
    addBook(current.bookTitle, current.author, 'to-read');
    showToast(`Added "${current.bookTitle}" to Want to read`);
  };

  return (
    <div className="discovery-card" aria-label="Book discovery suggestion">
      <div className="discovery-card-header">
        <div className="discovery-badge-group">
          <span className="discovery-badge">
            <CompassIcon />
            <span>Book discovery</span>
          </span>
          <span className="discovery-genre">{current.genre}</span>
        </div>

        <div className="discovery-header-actions">
          {headerRight}
          <button
            type="button"
            className="daily-quote-action-btn"
            onClick={handleShuffle}
            aria-label="Show another book suggestion"
            title="Show another book suggestion"
          >
            <ShuffleIcon />
          </button>
        </div>
      </div>

      <div className={`daily-quote-content-wrapper ${isFading ? 'faded' : ''}`}>
        <blockquote className="discovery-quote-text">
          &ldquo;{current.text}&rdquo;
        </blockquote>

        <div className="discovery-footer">
          <div className="discovery-source">
            <strong>{current.bookTitle}</strong>
            <span>{current.author}</span>
          </div>

          <button
            key={current.id}
            type="button"
            onClick={handleAddWantToRead}
            disabled={isAlreadyInLibrary}
            className={`discovery-add-btn ${isAlreadyInLibrary ? 'added' : ''}`}
          >
            {isAlreadyInLibrary ? <CheckIcon /> : <PlusIcon />}
            <span>{isAlreadyInLibrary ? 'On shelf' : 'Want to read'}</span>
          </button>
        </div>
      </div>

      {showDisableLink && (
        <div className="discovery-prefs-row">
          <span className="discovery-prefs-hint">Suggested from books you might enjoy</span>
          <button
            type="button"
            onClick={toggleDiscoveryQuotes}
            className="discovery-prefs-btn"
          >
            Turn off
          </button>
        </div>
      )}
    </div>
  );
}
