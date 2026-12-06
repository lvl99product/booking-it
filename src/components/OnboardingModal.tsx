import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import type { BookStatus } from '../types';
import { useAppContext } from '../context/AppContext';
import { getLocalDateString } from '../services/storage';
import { FEATURES } from '../config/features';
import {
  searchBookCatalog,
  formatBookTitle,
  formatAuthorName,
  type BookSearchSuggestion,
} from '../services/coverService';

const BookOpenIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
    <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
    <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
  </svg>
);

const ChartBarIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
    <line x1="18" y1="20" x2="18" y2="10" />
    <line x1="12" y1="20" x2="12" y2="4" />
    <line x1="6" y1="20" x2="6" y2="14" />
  </svg>
);

const BookmarkIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
    <path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z" />
  </svg>
);

const BookStubIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1-2.5-2.5Z" />
  </svg>
);

const GOAL_PRESETS = [6, 12, 24, 52];

function describeReadingPace(goal: number): string {
  if (!goal || goal < 1) return 'Enter a target between 1 and 500';
  if (goal === 1) return '1 book this year';
  if (goal < 12) return `About 1 book every ${Math.round(12 / goal)} months`;
  if (goal === 12) return '1 book per month';
  if (goal < 52) return `About ${(goal / 12).toFixed(1).replace(/\.0$/, '')} books per month`;
  if (goal === 52) return '1 book every week';
  return `About ${(goal / 52).toFixed(1).replace(/\.0$/, '')} books per week`;
}

export function OnboardingModal() {
  const {
    showOnboarding,
    completeOnboarding,
    yearlyGoal,
    saveGoal,
    addBook,
    resetToTestData,
    showToast,
  } = useAppContext();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [goalDraft, setGoalDraft] = useState(String(yearlyGoal || 12));

  // Step 3: Add first book state
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [status, setStatus] = useState<BookStatus>('reading');
  const [endDate, setEndDate] = useState('');
  const [suggestions, setSuggestions] = useState<BookSearchSuggestion[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [selectedMeta, setSelectedMeta] = useState<{ coverUrl?: string; totalPages?: number } | undefined>(undefined);
  const suppressNextSearchRef = useRef(false);

  // Reset wizard when reopened
  useEffect(() => {
    if (showOnboarding) {
      setStep(1);
      setGoalDraft(String(yearlyGoal || 12));
      setTitle('');
      setAuthor('');
      setStatus('reading');
      setEndDate('');
      setSuggestions([]);
      setShowDropdown(false);
      setSelectedMeta(undefined);
    }
  }, [showOnboarding, yearlyGoal]);

  // Escape dismisses dropdown first, then skips onboarding
  useEffect(() => {
    if (!showOnboarding) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showDropdown) {
          setShowDropdown(false);
        } else {
          completeOnboarding();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showOnboarding, showDropdown, completeOnboarding]);

  // Debounced live catalog search on Step 3
  useEffect(() => {
    if (!showOnboarding || step !== 3) return;
    if (suppressNextSearchRef.current) {
      suppressNextSearchRef.current = false;
      return;
    }

    const query = title.trim();
    if (query.length < 2) {
      setSuggestions([]);
      setShowDropdown(false);
      setIsSearching(false);
      return;
    }

    const controller = new AbortController();
    setIsSearching(true);

    const timer = setTimeout(async () => {
      const results = await searchBookCatalog(query, controller.signal);
      if (!controller.signal.aborted) {
        setSuggestions(results);
        setActiveIndex(-1);
        setShowDropdown(results.length > 0);
        setIsSearching(false);
      }
    }, 260);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [title, showOnboarding, step]);

  if (!showOnboarding) return null;

  const currentYear = new Date().getFullYear();
  const parsedGoal = parseInt(goalDraft, 10) || 0;

  const handleGoalContinue = (e: React.FormEvent) => {
    e.preventDefault();
    if (isNaN(parsedGoal) || parsedGoal < 1 || parsedGoal > 500) {
      showToast('Enter a reading goal between 1 and 500', 'error');
      return;
    }
    saveGoal(parsedGoal);
    setStep(3);
  };

  const handleSelectSuggestion = (item: BookSearchSuggestion) => {
    suppressNextSearchRef.current = true;
    setTitle(item.title);
    setAuthor(item.author);
    setSelectedMeta({ coverUrl: item.coverUrl, totalPages: item.totalPages });
    setShowDropdown(false);
    setSuggestions([]);
  };

  const handleTitleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!showDropdown || suggestions.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex(prev => (prev + 1) % suggestions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex(prev => (prev <= 0 ? suggestions.length - 1 : prev - 1));
    } else if (e.key === 'Enter' && activeIndex >= 0 && activeIndex < suggestions.length) {
      e.preventDefault();
      handleSelectSuggestion(suggestions[activeIndex]);
    }
  };

  const handleStatusChange = (nextStatus: BookStatus) => {
    setStatus(nextStatus);
    if (nextStatus === 'completed') {
      setEndDate(prev => prev || getLocalDateString());
    }
  };

  const handleFinishWithBook = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !author.trim()) {
      showToast('Enter both book title and author', 'error');
      return;
    }
    const formattedTitle = formatBookTitle(title);
    const formattedAuthor = formatAuthorName(author);
    const created = addBook(formattedTitle, formattedAuthor, status, {
      ...selectedMeta,
      endDate: status === 'completed' ? (endDate || getLocalDateString()) : undefined,
    });
    completeOnboarding();
    showToast(`"${created.title}" is now on your shelf`);
  };

  return createPortal(
    <div
      className="onboarding-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-title"
    >
      <div className="onboarding-sheet">
        <div className="onboarding-top">
          <div className="onboarding-steps" aria-label={`Step ${step} of 3`}>
            {[1, 2, 3].map(n => (
              <span
                key={n}
                className={`onboarding-step-pip ${step === n ? 'active' : step > n ? 'done' : ''}`}
              />
            ))}
          </div>
          <button
            type="button"
            onClick={completeOnboarding}
            className="onboarding-skip-btn"
          >
            Skip
          </button>
        </div>

        {/* STEP 1: Welcome & Feature Overview */}
        {step === 1 && (
          <div className="onboarding-body fade-in">
            <h2 id="onboarding-title" className="onboarding-title">Welcome to Deez Books</h2>
            <p className="onboarding-subtitle">
              A quiet, local-first home for your reading log, daily habit, and favorite passages.
            </p>

            <div className="onboarding-features">
              <div className="onboarding-feature-item">
                <div className="onboarding-feature-icon onboarding-feature-icon--forest">
                  <BookOpenIcon />
                </div>
                <div>
                  <h3>Track active reads</h3>
                  <p>Log your current page, view covers automatically, and juggle multiple books with shelf tabs.</p>
                </div>
              </div>

              <div className="onboarding-feature-item">
                <div className="onboarding-feature-icon onboarding-feature-icon--crimson">
                  <ChartBarIcon />
                </div>
                <div>
                  <h3>See your reading pace</h3>
                  <p>Track daily pages each week, view your 4-week heatmap, and follow your yearly book goal.</p>
                </div>
              </div>

              <div className="onboarding-feature-item">
                <div className="onboarding-feature-icon onboarding-feature-icon--forest">
                  <BookmarkIcon />
                </div>
                <div>
                  {FEATURES.HIGHLIGHTS_ENABLED ? (
                    <>
                      <h3>Keep passages that stick</h3>
                      <p>Save highlights with chapters, pages, reflections, and tags you can search anytime.</p>
                    </>
                  ) : (
                    <>
                      <h3>Organize your library</h3>
                      <p>Filter shelves by status, rate completed reads, and keep personal notes for every book.</p>
                    </>
                  )}
                </div>
              </div>
            </div>

            <div className="onboarding-actions">
              <button
                type="button"
                className="btn-primary"
                onClick={() => setStep(2)}
              >
                Get started
              </button>
              <button
                type="button"
                className="onboarding-sample-link"
                onClick={resetToTestData}
              >
                Or explore with sample library
              </button>
            </div>
          </div>
        )}

        {/* STEP 2: Set Yearly Reading Goal */}
        {step === 2 && (
          <form onSubmit={handleGoalContinue} className="onboarding-body fade-in">
            <h2 id="onboarding-title" className="onboarding-title">
              Set your {currentYear} goal
            </h2>
            <p className="onboarding-subtitle">
              Choose how many books you want to finish this year. You can adjust this anytime from Home.
            </p>

            <div className="onboarding-goal-presets" role="group" aria-label="Reading goal presets">
              {GOAL_PRESETS.map(preset => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setGoalDraft(String(preset))}
                  className={`onboarding-preset-btn ${parsedGoal === preset ? 'active' : ''}`}
                >
                  <strong>{preset}</strong>
                  <span>books</span>
                </button>
              ))}
            </div>

            <div className="form-group" style={{ marginBottom: 'var(--space-10)' }}>
              <label htmlFor="onboarding-goal-input" className="form-label">
                Or enter a custom target
              </label>
              <input
                id="onboarding-goal-input"
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                placeholder="12"
                value={goalDraft}
                onChange={e => setGoalDraft(e.target.value.replace(/\D/g, '').slice(0, 3))}
                onFocus={e => e.target.select()}
                className="form-input"
              />
              <span className="onboarding-pace-hint">{describeReadingPace(parsedGoal)}</span>
            </div>

            <div className="onboarding-actions onboarding-actions--row">
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setStep(1)}
              >
                Back
              </button>
              <button type="submit" className="btn-primary">
                Continue
              </button>
            </div>
          </form>
        )}

        {/* STEP 3: Add First Book */}
        {step === 3 && (
          <form onSubmit={handleFinishWithBook} className="onboarding-body fade-in">
            <h2 id="onboarding-title" className="onboarding-title">Add your first book</h2>
            <p className="onboarding-subtitle">
              Search by title to pull the cover and page count automatically, or enter any book manually.
            </p>

            <div className="form-group book-autocomplete-wrap">
              <div className="book-label-row">
                <label htmlFor="onboarding-book-title" className="form-label">Book title</label>
                {isSearching && <span className="book-search-hint">Searching catalog...</span>}
              </div>
              <input
                id="onboarding-book-title"
                type="text"
                placeholder="e.g. The Wisdom of Insecurity"
                value={title}
                onChange={e => {
                  setTitle(e.target.value);
                  setSelectedMeta(undefined);
                }}
                onFocus={() => {
                  if (suggestions.length > 0) setShowDropdown(true);
                }}
                onBlur={() => {
                  setTimeout(() => setShowDropdown(false), 150);
                }}
                onKeyDown={handleTitleKeyDown}
                className="form-input"
                autoComplete="off"
                role="combobox"
                aria-expanded={showDropdown}
                aria-controls="onboarding-suggestions-list"
                aria-autocomplete="list"
                autoFocus
                required
              />

              {showDropdown && suggestions.length > 0 && (
                <ul
                  id="onboarding-suggestions-list"
                  className="book-suggestions-dropdown"
                  role="listbox"
                  aria-label="Matching books"
                >
                  {suggestions.map((item, idx) => (
                    <li
                      key={item.key}
                      role="option"
                      aria-selected={idx === activeIndex}
                      className={`book-suggestion-item ${idx === activeIndex ? 'active' : ''}`}
                      onMouseDown={e => {
                        e.preventDefault();
                        handleSelectSuggestion(item);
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
                          {item.year && <span> ({item.year})</span>}
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="form-group">
              <label htmlFor="onboarding-book-author" className="form-label">Author</label>
              <input
                id="onboarding-book-author"
                type="text"
                placeholder="e.g. Alan Watts"
                value={author}
                onChange={e => {
                  setAuthor(e.target.value);
                  setSelectedMeta(undefined);
                }}
                className="form-input"
                required
              />
            </div>

            {selectedMeta && (selectedMeta.coverUrl || selectedMeta.totalPages) && (
              <div className="onboarding-selected-preview">
                {selectedMeta.coverUrl && (
                  <img src={selectedMeta.coverUrl} alt="" className="onboarding-preview-cover" />
                )}
                <div className="onboarding-preview-info">
                  <strong>Cover &amp; catalog match ready</strong>
                  <span>
                    {selectedMeta.totalPages
                      ? `${selectedMeta.totalPages} pages detected`
                      : 'Cover artwork attached'}
                  </span>
                </div>
              </div>
            )}

            <div className="form-group">
              <label className="form-label">Shelf</label>
              <div className="status-toggle-group status-toggle-group--quad" role="group" aria-label="Initial reading status">
                <button
                  type="button"
                  onClick={() => handleStatusChange('reading')}
                  className={`status-toggle-btn status-toggle-btn--reading ${status === 'reading' ? 'active' : ''}`}
                  aria-pressed={status === 'reading'}
                >
                  Reading now
                </button>
                <button
                  type="button"
                  onClick={() => handleStatusChange('to-read')}
                  className={`status-toggle-btn status-toggle-btn--to-read ${status === 'to-read' ? 'active' : ''}`}
                  aria-pressed={status === 'to-read'}
                >
                  Want to read
                </button>
                <button
                  type="button"
                  onClick={() => handleStatusChange('completed')}
                  className={`status-toggle-btn status-toggle-btn--completed ${status === 'completed' ? 'active' : ''}`}
                  aria-pressed={status === 'completed'}
                >
                  Completed
                </button>
                <button
                  type="button"
                  onClick={() => handleStatusChange('abandoned')}
                  className={`status-toggle-btn status-toggle-btn--abandoned ${status === 'abandoned' ? 'active' : ''}`}
                  aria-pressed={status === 'abandoned'}
                >
                  Abandoned
                </button>
              </div>
            </div>

            {status === 'completed' && (
              <div className="form-group">
                <label htmlFor="onboarding-end-date" className="form-label">Date Finished</label>
                <input
                  id="onboarding-end-date"
                  name="endDate"
                  type="date"
                  className="form-input"
                  value={endDate}
                  onChange={e => setEndDate(e.target.value)}
                />
              </div>
            )}

            <div className="onboarding-actions onboarding-actions--row">
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setStep(2)}
              >
                Back
              </button>
              <button type="submit" className="btn-primary">
                Add book &amp; start
              </button>
            </div>
          </form>
        )}
      </div>
    </div>,
    document.querySelector('.app-container') || document.body
  );
}
