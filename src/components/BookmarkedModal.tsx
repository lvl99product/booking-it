import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { toBlob } from 'html-to-image';
import { useAppContext } from '../context/useAppContext';
import { getBookYear, getLocalDateString } from '../services/storage';
import {
  searchBookCatalog,
  formatBookTitle,
  formatAuthorName,
  type BookSearchSuggestion,
} from '../services/coverService';
import { BookmarkedCard } from './BookmarkedCard';
import {
  BOOKMARKED_THEMES,
  computeTotalPages,
  computeTopGenre,
  waitForAllCoverResolutions,
  type BookmarkedThemeId,
} from '../services/bookmarkedUtils';

const XIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <line x1="18" y1="6" x2="6" y2="18" />
    <line x1="6" y1="6" x2="18" y2="18" />
  </svg>
);

const SearchIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="11" cy="11" r="8" />
    <line x1="21" y1="21" x2="16.65" y2="16.65" />
  </svg>
);

const PlusIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 5v14" />
    <path d="M5 12h14" />
  </svg>
);

const CrownIcon = ({ filled = false }: { filled?: boolean }) => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="m2 7 5 5 5-7 5 7 5-5-2 11H4L2 7Z" />
  </svg>
);

const ShareIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" />
    <polyline points="16 6 12 2 8 6" />
    <line x1="12" y1="2" x2="12" y2="15" />
  </svg>
);

const DownloadIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
    <polyline points="7 10 12 15 17 10" />
    <line x1="12" y1="15" x2="12" y2="3" />
  </svg>
);

const BookStubIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1-2.5-2.5Z" />
  </svg>
);

const BookmarkRibbonIcon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M6 3a2 2 0 0 0-2 2v16l8-4.8L20 21V5a2 2 0 0 0-2-2H6Z" />
  </svg>
);

function ScaledCardPreview({
  year,
  books,
  bookOfYearId,
  themeId,
  width,
}: {
  year: number;
  books: ReturnType<typeof useAppContext>['books'];
  bookOfYearId: string | null;
  themeId: BookmarkedThemeId;
  width: number;
}) {
  const scale = width / 1080;
  const height = Math.round(1920 * scale);

  return (
    <div
      className="bm-preview-frame"
      style={{
        width: `${width}px`,
        height: `${height}px`,
      }}
    >
      <div
        className="bm-preview-scaler"
        style={{
          width: '1080px',
          height: '1920px',
          transform: `scale(${scale})`,
          transformOrigin: 'top left',
        }}
      >
        <BookmarkedCard
          year={year}
          books={books}
          bookOfYearId={bookOfYearId}
          themeId={themeId}
        />
      </div>
    </div>
  );
}

const PREFS_KEY_PREFIX = 'no_folded_corners_bookmarked_';

function loadYearPrefs(year: number): { bookOfYearId: string | null; themeId: BookmarkedThemeId } {
  try {
    const raw = localStorage.getItem(`${PREFS_KEY_PREFIX}${year}`);
    if (!raw) return { bookOfYearId: null, themeId: 'light' };
    const parsed = JSON.parse(raw) as { bookOfYearId?: unknown; themeId?: unknown };
    const themeId: BookmarkedThemeId =
      parsed.themeId === 'dark' || parsed.themeId === 'paper' ? parsed.themeId : 'light';
    const bookOfYearId = typeof parsed.bookOfYearId === 'string' ? parsed.bookOfYearId : null;
    return { bookOfYearId, themeId };
  } catch {
    return { bookOfYearId: null, themeId: 'light' };
  }
}

function saveYearPrefs(year: number, prefs: { bookOfYearId: string | null; themeId: BookmarkedThemeId }): void {
  try {
    localStorage.setItem(`${PREFS_KEY_PREFIX}${year}`, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors
  }
}

interface BookmarkedModalProps {
  isOpen: boolean;
  initialYear?: number;
  onClose: () => void;
}

export function BookmarkedModal({ isOpen, initialYear, onClose }: BookmarkedModalProps) {
  const { books, addBook, deleteBook, showToast, bookmarkedPrefs, saveBookmarkedPref } = useAppContext();
  const currentYear = new Date().getFullYear();

  const dialogRef = useRef<HTMLDialogElement>(null);
  const exportCardRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const bookmarkedPrefsRef = useRef(bookmarkedPrefs);
  bookmarkedPrefsRef.current = bookmarkedPrefs;

  const getSavedYearPrefs = useCallback(
    (year: number): { bookOfYearId: string | null; themeId: BookmarkedThemeId } => {
      const fromContext = bookmarkedPrefsRef.current[String(year)];
      if (fromContext) return fromContext;
      return loadYearPrefs(year);
    },
    []
  );

  const [selectedYear, setSelectedYear] = useState<number>(initialYear || currentYear);
  const [step, setStep] = useState<1 | 2>(1);
  const [themeId, setThemeId] = useState<BookmarkedThemeId>(() => getSavedYearPrefs(initialYear || currentYear).themeId);
  const [bookOfYearId, setBookOfYearId] = useState<string | null>(() => getSavedYearPrefs(initialYear || currentYear).bookOfYearId);
  const [sessionAddedIds, setSessionAddedIds] = useState<string[]>([]);
  const [excludedIds, setExcludedIds] = useState<string[]>([]);

  // Search & manual fallback state
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<BookSearchSuggestion[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  const [showManual, setShowManual] = useState(false);
  const [manualTitle, setManualTitle] = useState('');
  const [manualAuthor, setManualAuthor] = useState('');

  const [exportingMode, setExportingMode] = useState<'share' | 'download' | null>(null);
  const [modalNotice, setModalNotice] = useState<{ text: string; type: 'success' | 'error' } | null>(null);
  const noticeTimerRef = useRef<number | null>(null);

  const notify = useCallback(
    (text: string, type: 'success' | 'error' = 'success') => {
      if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
      setModalNotice({ text, type });
      noticeTimerRef.current = window.setTimeout(() => {
        setModalNotice(null);
      }, 2800);
      showToast(text, type);
    },
    [showToast]
  );

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    };
  }, []);

  // Sync dialog open/close with native showModal()
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen) {
      const targetYear = initialYear || currentYear;
      const saved = getSavedYearPrefs(targetYear);
      setSelectedYear(targetYear);
      setStep(1);
      setQuery('');
      setSuggestions([]);
      setShowDropdown(false);
      setShowManual(false);
      setManualTitle('');
      setManualAuthor('');
      setSessionAddedIds([]);
      setExcludedIds([]);
      setThemeId(saved.themeId);
      setBookOfYearId(saved.bookOfYearId);

      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [isOpen, initialYear, currentYear, getSavedYearPrefs]);

  // Persist theme and Book of the Year selection per year
  useEffect(() => {
    if (!isOpen) return;
    saveYearPrefs(selectedYear, { bookOfYearId, themeId });
    saveBookmarkedPref(selectedYear, { bookOfYearId, themeId });
  }, [isOpen, selectedYear, bookOfYearId, themeId, saveBookmarkedPref]);

  // Light dismiss fallback for browsers without closedBy support (e.g. Safari)
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || 'closedBy' in HTMLDialogElement.prototype) return;

    const isOutside = (e: PointerEvent) => {
      const rect = dialog.getBoundingClientRect();
      return (
        e.clientX < rect.left ||
        e.clientX > rect.right ||
        e.clientY < rect.top ||
        e.clientY > rect.bottom
      );
    };

    let pressedOutside = false;
    const onPointerDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const onPointerUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) {
        dialog.close();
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

  // Debounced live catalog search
  useEffect(() => {
    if (!isOpen) return;
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setSuggestions([]);
      setShowDropdown(false);
      setIsSearching(false);
      return;
    }

    const controller = new AbortController();
    setIsSearching(true);

    const timer = setTimeout(async () => {
      const results = await searchBookCatalog(trimmed, controller.signal);
      if (!controller.signal.aborted) {
        setSuggestions(results);
        setActiveIndex(-1);
        setShowDropdown(results.length > 0);
        setIsSearching(false);
      }
    }, 220);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, isOpen]);

  const availableYears = useMemo(() => {
    const set = new Set<number>([currentYear, currentYear - 1, currentYear - 2]);
    for (const b of books) {
      set.add(getBookYear(b));
    }
    return Array.from(set).sort((a, b) => b - a).slice(0, 4);
  }, [books, currentYear]);

  const yearBooks = useMemo(() => {
    const excluded = new Set(excludedIds);
    return books.filter(
      b => b.status === 'completed' && getBookYear(b) === selectedYear && !excluded.has(b.id)
    );
  }, [books, selectedYear, excludedIds]);

  // Keep bookOfYearId valid if books are removed
  const effectiveBookOfYearId = useMemo(() => {
    if (bookOfYearId && yearBooks.some(b => b.id === bookOfYearId)) {
      return bookOfYearId;
    }
    return null;
  }, [bookOfYearId, yearBooks]);

  const defaultEndDate = useMemo(() => {
    return selectedYear === currentYear ? getLocalDateString() : `${selectedYear}-12-31`;
  }, [selectedYear, currentYear]);

  const isAlreadyInYear = useCallback(
    (title: string, author: string) => {
      const normTitle = title.trim().toLowerCase();
      const normAuthor = author.trim().toLowerCase();
      return yearBooks.some(
        b => b.title.trim().toLowerCase() === normTitle && b.author.trim().toLowerCase() === normAuthor
      );
    },
    [yearBooks]
  );

  const handleQuickAddSuggestion = (item: BookSearchSuggestion) => {
    if (isAlreadyInYear(item.title, item.author)) {
      notify(`"${item.title}" is already in ${selectedYear} Bookmarked`);
      setQuery('');
      setSuggestions([]);
      setShowDropdown(false);
      return;
    }

    const added = addBook(item.title, item.author, 'completed', {
      coverUrl: item.coverUrl,
      totalPages: item.totalPages,
      endDate: defaultEndDate,
      genres: item.genres,
    });
    setSessionAddedIds(prev => [added.id, ...prev]);
    setQuery('');
    setSuggestions([]);
    setShowDropdown(false);
    setActiveIndex(-1);
    searchInputRef.current?.focus();
  };

  const handleManualAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualTitle.trim() || !manualAuthor.trim()) {
      notify('Enter both a title and an author', 'error');
      return;
    }
    const cleanTitle = formatBookTitle(manualTitle);
    const cleanAuthor = formatAuthorName(manualAuthor);

    if (isAlreadyInYear(cleanTitle, cleanAuthor)) {
      notify(`"${cleanTitle}" is already in ${selectedYear} Bookmarked`);
      return;
    }

    const added = addBook(cleanTitle, cleanAuthor, 'completed', {
      endDate: defaultEndDate,
    });
    setSessionAddedIds(prev => [added.id, ...prev]);
    setManualTitle('');
    setManualAuthor('');
    setShowManual(false);
    searchInputRef.current?.focus();
  };

  const handleRemoveBookChip = (bookId: string) => {
    if (sessionAddedIds.includes(bookId)) {
      deleteBook(bookId);
      setSessionAddedIds(prev => prev.filter(id => id !== bookId));
    } else {
      setExcludedIds(prev => [...prev, bookId]);
    }
    if (bookOfYearId === bookId) {
      setBookOfYearId(null);
    }
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!showDropdown || suggestions.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex(prev => (prev + 1) % suggestions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex(prev => (prev <= 0 ? suggestions.length - 1 : prev - 1));
    } else if (e.key === 'Enter' && activeIndex >= 0 && activeIndex < suggestions.length) {
      e.preventDefault();
      handleQuickAddSuggestion(suggestions[activeIndex]);
    }
  };

  const handleDialogCancel = (e: React.SyntheticEvent<HTMLDialogElement>) => {
    if (showDropdown) {
      e.preventDefault();
      setShowDropdown(false);
    }
  };

  const handleDialogClose = () => {
    const dialog = dialogRef.current;
    if (dialog) {
      dialog.returnValue = '';
    }
    onClose();
  };

  const generateExportBlob = async (): Promise<Blob> => {
    const node = exportCardRef.current;
    if (!node) throw new Error('Card preview not ready');

    // Ensure all cover images either resolved to CORS-safe data URLs or switched to typographic fallback
    await waitForAllCoverResolutions(yearBooks, 3000);
    if (document.fonts?.ready) {
      await Promise.race([document.fonts.ready, new Promise<void>(r => setTimeout(r, 1200))]);
    }
    await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));

    const baseOpts = {
      width: 1080,
      height: 1920,
      pixelRatio: 1,
      cacheBust: false,
    };

    let blob: Blob | null = null;
    try {
      blob = await toBlob(node, baseOpts);
    } catch {
      // Fallback if external stylesheet rules block font embedding
      blob = await toBlob(node, { ...baseOpts, skipFonts: true });
    }

    if (!blob) throw new Error('Could not render card image');
    return blob;
  };

  const triggerPngDownload = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleDownload = async () => {
    if (exportingMode || yearBooks.length === 0) return;
    setExportingMode('download');
    try {
      const blob = await generateExportBlob();
      const filename = `${selectedYear}-bookmarked.png`;
      triggerPngDownload(blob, filename);
      notify(`Saved ${filename}`);
    } catch (err) {
      console.error('[Bookmarked] PNG export failed:', err);
      notify('Could not create card image — try again', 'error');
    } finally {
      setExportingMode(null);
    }
  };

  const handleShareStory = async () => {
    if (exportingMode || yearBooks.length === 0) return;
    setExportingMode('share');
    try {
      const blob = await generateExportBlob();
      const filename = `${selectedYear}-bookmarked.png`;
      const file = new File([blob], filename, { type: 'image/png' });

      const canShareFiles =
        typeof navigator.share === 'function' &&
        (!navigator.canShare || navigator.canShare({ files: [file] }));

      if (canShareFiles) {
        try {
          await navigator.share({
            files: [file],
            title: `${selectedYear} Bookmarked`,
            text: `My ${selectedYear} reading story on no folded corners`,
          });
          return;
        } catch (shareErr) {
          if ((shareErr as Error)?.name === 'AbortError') {
            return;
          }
          // Fall through to download fallback if share failed unexpectedly
        }
      }

      triggerPngDownload(blob, filename);
      notify(`Saved ${filename} — ready to share`);
    } catch (err) {
      console.error('[Bookmarked] Share export failed:', err);
      notify('Could not create card image — try again', 'error');
    } finally {
      setExportingMode(null);
    }
  };

  const totalPages = computeTotalPages(yearBooks);
  const topGenre = computeTopGenre(yearBooks);

  return (
    <>
      <dialog
        ref={dialogRef}
        className="bm-dialog"
        aria-labelledby="bm-modal-title"
        {...({ closedby: 'any' } as Record<string, string>)}
        onCancel={handleDialogCancel}
        onClose={handleDialogClose}
      >
        <div className="bm-shell">
          {modalNotice && (
            <div
              role="status"
              aria-live="polite"
              className={`bm-inline-notice bm-inline-notice--${modalNotice.type}`}
            >
              {modalNotice.text}
            </div>
          )}

          {/* Header */}
          <header className="bm-header">
            <div className="bm-header-left">
              <span className="bm-header-badge">
                <BookmarkRibbonIcon />
                <span>Easter egg</span>
              </span>
              <h1 id="bm-modal-title" className="bm-title">
                {selectedYear} Bookmarked
              </h1>
            </div>

            <div className="bm-header-right">
              <div className="bm-year-switch" role="group" aria-label="Select year">
                {availableYears.map(yr => (
                  <button
                    key={yr}
                    type="button"
                    onClick={() => {
                      const saved = getSavedYearPrefs(yr);
                      setSelectedYear(yr);
                      setThemeId(saved.themeId);
                      setBookOfYearId(saved.bookOfYearId);
                    }}
                    className={`bm-year-btn ${selectedYear === yr ? 'active' : ''}`}
                    aria-pressed={selectedYear === yr}
                  >
                    {yr}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => dialogRef.current?.close()}
                className="drawer-close-btn"
                aria-label="Close Bookmarked"
              >
                <XIcon />
              </button>
            </div>
          </header>

          {/* Step Tabs */}
          <div className="bm-step-bar" role="tablist" aria-label="Bookmarked steps">
            <button
              type="button"
              role="tab"
              aria-selected={step === 1}
              onClick={() => setStep(1)}
              className={`bm-step-tab ${step === 1 ? 'active' : ''}`}
            >
              <span className="bm-step-num">1</span>
              <span>Rapid book picker</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={step === 2}
              disabled={yearBooks.length === 0}
              onClick={() => setStep(2)}
              className={`bm-step-tab ${step === 2 ? 'active' : ''}`}
            >
              <span className="bm-step-num">2</span>
              <span>Highlight &amp; share</span>
            </button>
          </div>

          {/* Main Workspace (2-col on desktop, stacked on mobile) */}
          <div className="bm-workspace">
            <div className="bm-controls-col">
              {step === 1 ? (
                <div className="bm-step-pane fade-in">
                  <p className="bm-step-intro">
                    Tap any book in search to log it straight to your {selectedYear} shelf—no forms needed.
                  </p>

                  {/* Live Catalog Search */}
                  <div className="bm-search-wrap">
                    <div className="book-label-row">
                      <label htmlFor="bm-search-input" className="form-label">
                        Search books you read in {selectedYear}
                      </label>
                      {isSearching && <span className="book-search-hint">Searching…</span>}
                    </div>
                    <div className="bm-search-input-box">
                      <SearchIcon />
                      <input
                        ref={searchInputRef}
                        id="bm-search-input"
                        type="text"
                        placeholder="Search by title or author…"
                        value={query}
                        onChange={e => setQuery(e.target.value)}
                        onFocus={() => {
                          if (suggestions.length > 0) setShowDropdown(true);
                        }}
                        onBlur={() => {
                          setTimeout(() => setShowDropdown(false), 150);
                        }}
                        onKeyDown={handleSearchKeyDown}
                        className="form-input bm-search-input"
                        autoComplete="off"
                        role="combobox"
                        aria-expanded={showDropdown}
                        aria-controls="bm-search-results"
                        aria-autocomplete="list"
                        autoFocus
                      />
                    </div>

                    {showDropdown && suggestions.length > 0 && (
                      <ul
                        id="bm-search-results"
                        className="book-suggestions-dropdown bm-search-dropdown"
                        role="listbox"
                        aria-label="Tap to add book"
                      >
                        {suggestions.map((item, idx) => {
                          const alreadyAdded = isAlreadyInYear(item.title, item.author);
                          return (
                            <li
                              key={item.key}
                              role="option"
                              aria-selected={idx === activeIndex}
                              className={`book-suggestion-item bm-suggestion-item ${idx === activeIndex ? 'active' : ''}`}
                              onMouseDown={e => {
                                e.preventDefault();
                                handleQuickAddSuggestion(item);
                              }}
                            >
                              <div className="book-suggestion-thumb">
                                {item.coverUrl ? (
                                  <img
                                    src={item.coverUrl}
                                    alt=""
                                    onError={e => {
                                      (e.currentTarget as HTMLImageElement).style.display = 'none';
                                    }}
                                  />
                                ) : (
                                  <BookStubIcon />
                                )}
                              </div>
                              <div className="book-suggestion-info">
                                <div className="book-suggestion-title">{item.title}</div>
                                <div className="book-suggestion-meta">
                                  <span>{item.author}</span>
                                  {item.totalPages && <span> · {item.totalPages}p</span>}
                                  {item.genres?.[0] && <span> · {item.genres[0]}</span>}
                                </div>
                              </div>
                              <span className={`bm-add-chip ${alreadyAdded ? 'added' : ''}`}>
                                {alreadyAdded ? 'Added' : '+ Add'}
                              </span>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>

                  {/* Quick Manual Entry Fallback */}
                  <div className="bm-manual-section">
                    <button
                      type="button"
                      onClick={() => setShowManual(prev => !prev)}
                      className="bm-manual-toggle"
                      aria-expanded={showManual}
                    >
                      <PlusIcon />
                      <span>{showManual ? 'Hide manual entry' : "Book missing? Add title & author manually"}</span>
                    </button>

                    {showManual && (
                      <form onSubmit={handleManualAdd} className="bm-manual-form fade-in">
                        <input
                          type="text"
                          placeholder="Book title"
                          aria-label="Manual book title"
                          value={manualTitle}
                          onChange={e => setManualTitle(e.target.value)}
                          className="form-input"
                          required
                        />
                        <input
                          type="text"
                          placeholder="Author"
                          aria-label="Manual book author"
                          value={manualAuthor}
                          onChange={e => setManualAuthor(e.target.value)}
                          className="form-input"
                          required
                        />
                        <button type="submit" className="btn-secondary bm-manual-submit">
                          Add
                        </button>
                      </form>
                    )}
                  </div>

                  {/* Added Books Chip Strip */}
                  <div className="bm-chips-block">
                    <div className="bm-chips-header">
                      <span className="bm-chips-count">
                        {yearBooks.length === 0
                          ? `0 books added to ${selectedYear} Bookmarked`
                          : `${yearBooks.length} ${yearBooks.length === 1 ? 'book' : 'books'} added to ${selectedYear} Bookmarked`}
                      </span>
                      {yearBooks.length > 0 && totalPages > 0 && (
                        <span className="bm-chips-pages">{totalPages.toLocaleString()} pages</span>
                      )}
                    </div>

                    {yearBooks.length > 0 && (
                      <div className="bm-chips-strip" role="list" aria-label="Books in Bookmarked">
                        {yearBooks.map(book => (
                          <div key={book.id} className="bm-book-chip" role="listitem">
                            <span
                              className="bm-chip-swatch"
                              style={{ background: book.coverColor }}
                              aria-hidden="true"
                            />
                            <span className="bm-chip-title">{book.title}</span>
                            <button
                              type="button"
                              onClick={() => handleRemoveBookChip(book.id)}
                              className="bm-chip-remove"
                              aria-label={`Remove ${book.title}`}
                            >
                              ×
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Mobile Live Mini Preview so users watch the card build in real time */}
                  <div className="bm-mobile-live-peek">
                    <ScaledCardPreview
                      year={selectedYear}
                      books={yearBooks}
                      bookOfYearId={effectiveBookOfYearId}
                      themeId={themeId}
                      width={138}
                    />
                    <div className="bm-mobile-peek-meta">
                      <div className="bm-peek-label">Live 9:16 preview</div>
                      <div className="bm-peek-stat">
                        <strong>{yearBooks.length}</strong> {yearBooks.length === 1 ? 'book' : 'books'}
                      </div>
                      {totalPages > 0 && (
                        <div className="bm-peek-sub">{totalPages.toLocaleString()} pages</div>
                      )}
                      {topGenre && <div className="bm-peek-genre">{topGenre}</div>}
                      <button
                        type="button"
                        disabled={yearBooks.length === 0}
                        onClick={() => setStep(2)}
                        className="btn-primary bm-peek-next-btn"
                      >
                        Style &amp; share
                      </button>
                    </div>
                  </div>

                  {/* Desktop Step 1 Next button */}
                  <div className="bm-desktop-next-wrap">
                    <button
                      type="button"
                      disabled={yearBooks.length === 0}
                      onClick={() => setStep(2)}
                      className="btn-primary"
                    >
                      Highlight &amp; style card
                    </button>
                  </div>
                </div>
              ) : (
                <div className="bm-step-pane fade-in">
                  {/* Crown Book of the Year */}
                  <div className="bm-section-block">
                    <div className="bm-section-heading">
                      <CrownIcon filled />
                      <span>Crown your Book of the Year</span>
                    </div>
                    <div className="bm-crown-list" role="radiogroup" aria-label="Book of the Year">
                      {yearBooks.map(book => {
                        const isCrowned = effectiveBookOfYearId === book.id;
                        return (
                          <button
                            key={book.id}
                            type="button"
                            role="radio"
                            aria-checked={isCrowned}
                            onClick={() => setBookOfYearId(isCrowned ? null : book.id)}
                            className={`bm-crown-item ${isCrowned ? 'active' : ''}`}
                          >
                            <span
                              className="bm-crown-thumb"
                              style={{ background: book.coverColor }}
                            >
                              {book.coverUrl ? (
                                <img
                                  src={book.coverUrl}
                                  alt=""
                                  onError={e => {
                                    (e.currentTarget as HTMLImageElement).style.display = 'none';
                                  }}
                                />
                              ) : (
                                <span className="bm-crown-thumb-title">{book.title}</span>
                              )}
                            </span>
                            <span className="bm-crown-title">{book.title}</span>
                            {isCrowned && (
                              <span className="bm-crown-pill">
                                <CrownIcon filled /> Top pick
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Visual Theme Picker */}
                  <div className="bm-section-block">
                    <div className="bm-section-heading">
                      <span>Card theme</span>
                    </div>
                    <div className="bm-theme-grid" role="radiogroup" aria-label="Card theme">
                      {(Object.keys(BOOKMARKED_THEMES) as BookmarkedThemeId[]).map(id => {
                        const t = BOOKMARKED_THEMES[id];
                        const active = themeId === id;
                        return (
                          <button
                            key={id}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            onClick={() => setThemeId(id)}
                            className={`bm-theme-btn ${active ? 'active' : ''}`}
                          >
                            <span
                              className="bm-theme-swatch"
                              style={{ backgroundColor: t.swatchBg, borderColor: t.border }}
                            >
                              <span
                                className="bm-theme-dot"
                                style={{ backgroundColor: t.swatchAccent }}
                              />
                            </span>
                            <span className="bm-theme-label">{t.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Mobile Step 2 Preview */}
                  <div className="bm-mobile-full-preview">
                    <ScaledCardPreview
                      year={selectedYear}
                      books={yearBooks}
                      bookOfYearId={effectiveBookOfYearId}
                      themeId={themeId}
                      width={236}
                    />
                  </div>

                  {/* Share & Download Actions */}
                  <div className="bm-export-actions">
                    <button
                      type="button"
                      onClick={handleShareStory}
                      disabled={Boolean(exportingMode) || yearBooks.length === 0}
                      className="btn-primary bm-share-btn"
                    >
                      <ShareIcon />
                      <span>{exportingMode === 'share' ? 'Preparing story…' : 'Share story'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleDownload}
                      disabled={Boolean(exportingMode) || yearBooks.length === 0}
                      className="btn-secondary bm-download-btn"
                    >
                      <DownloadIcon />
                      <span>{exportingMode === 'download' ? 'Saving PNG…' : 'Download image'}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Desktop Live 9:16 Preview Column */}
            <aside className="bm-preview-col" aria-label="Live card preview">
              <ScaledCardPreview
                year={selectedYear}
                books={yearBooks}
                bookOfYearId={effectiveBookOfYearId}
                themeId={themeId}
                width={294}
              />
            </aside>
          </div>
        </div>
      </dialog>

      {/* Off-screen full 1080x1920 node captured cleanly by html-to-image */}
      {isOpen && (
        <div
          aria-hidden="true"
          style={{
            position: 'fixed',
            left: '-99999px',
            top: 0,
            width: '1080px',
            height: '1920px',
            overflow: 'hidden',
            pointerEvents: 'none',
            zIndex: -1,
          }}
        >
          <BookmarkedCard
            cardRef={exportCardRef}
            year={selectedYear}
            books={yearBooks}
            bookOfYearId={effectiveBookOfYearId}
            themeId={themeId}
          />
        </div>
      )}
    </>
  );
}
