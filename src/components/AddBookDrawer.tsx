import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import type { BookStatus } from '../types';
import { useAppContext } from '../context/useAppContext';
import { getLocalDateString } from '../services/storage';
import {
  searchBookCatalog,
  formatBookTitle,
  formatAuthorName,
  type BookSearchSuggestion,
} from '../services/coverService';

const XIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
  </svg>
);

const BookStubIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1-2.5-2.5Z" />
  </svg>
);

interface AddBookDrawerProps {
  initialStatus?: BookStatus;
  onClose: () => void;
  onAdded?: (bookId: string) => void;
}

const STATUS_OPTIONS: { value: BookStatus; label: string }[] = [
  { value: 'to-read', label: 'Want to read' },
  { value: 'reading', label: 'Reading now' },
  { value: 'completed', label: 'Completed' },
  { value: 'abandoned', label: 'Abandoned' },
];

export function AddBookDrawer({ initialStatus = 'to-read', onClose, onAdded }: AddBookDrawerProps) {
  const { addBook, showToast } = useAppContext();
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [status, setStatus] = useState<BookStatus>(initialStatus);
  const [endDate, setEndDate] = useState<string>(() =>
    initialStatus === 'completed' ? getLocalDateString() : ''
  );

  const [suggestions, setSuggestions] = useState<BookSearchSuggestion[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [selectedMeta, setSelectedMeta] = useState<{ coverUrl?: string; totalPages?: number; genres?: string[] } | undefined>(undefined);
  const suppressNextSearchRef = useRef(false);

  // Escape closes suggestions first, then closes drawer
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showDropdown) {
          setShowDropdown(false);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, showDropdown]);

  // Debounced live catalog search on title input
  useEffect(() => {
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
  }, [title]);

  const handleSelectSuggestion = (item: BookSearchSuggestion) => {
    suppressNextSearchRef.current = true;
    setTitle(item.title);
    setAuthor(item.author);
    setSelectedMeta({ coverUrl: item.coverUrl, totalPages: item.totalPages, genres: item.genres });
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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !author.trim()) return;
    const formattedTitle = formatBookTitle(title);
    const formattedAuthor = formatAuthorName(author);
    const book = addBook(formattedTitle, formattedAuthor, status, {
      ...selectedMeta,
      endDate: status === 'completed' ? (endDate || getLocalDateString()) : undefined,
    });
    showToast(`"${book.title}" added to your library`);
    onAdded?.(book.id);
    onClose();
  };

  return createPortal(
    <div
      className="drawer-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-book-title"
      onClick={onClose}
    >
      <div className="drawer-content" onClick={e => e.stopPropagation()}>
        <div className="drawer-handle" />
        <div className="drawer-header">
          <div>
            <h3 id="add-book-title" className="drawer-title">Add book</h3>
            <p className="drawer-subtitle">Search or enter a title to add to your shelf</p>
          </div>
          <button type="button" onClick={onClose} className="drawer-close-btn" aria-label="Close drawer">
            <XIcon />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="form-group book-autocomplete-wrap">
            <div className="book-label-row">
              <label htmlFor="add-book-title-input" className="form-label">Book title</label>
              {isSearching && <span className="book-search-hint">Searching catalog…</span>}
            </div>
            <input
              id="add-book-title-input"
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
              aria-controls="book-suggestions-list"
              aria-autocomplete="list"
              autoFocus
              required
            />

            {showDropdown && suggestions.length > 0 && (
              <ul
                id="book-suggestions-list"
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
            <label htmlFor="add-book-author-input" className="form-label">Author</label>
            <input
              id="add-book-author-input"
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

          <div className="form-group">
            <label className="form-label">Reading status</label>
            <div className="status-toggle-group status-toggle-group--quad" role="group" aria-label="Reading status">
              {STATUS_OPTIONS.map(option => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => handleStatusChange(option.value)}
                  className={`status-toggle-btn status-toggle-btn--${option.value} ${status === option.value ? 'active' : ''}`}
                  aria-pressed={status === option.value}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          {status === 'completed' && (
            <div className="form-group">
              <label htmlFor="add-book-end-date" className="form-label">Date completed</label>
              <input
                id="add-book-end-date"
                name="endDate"
                type="date"
                className="form-input"
                value={endDate}
                onChange={e => setEndDate(e.target.value)}
              />
            </div>
          )}

          <div className="drawer-actions">
            <button type="submit" className="btn-primary">Add book</button>
            <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
          </div>
        </form>
      </div>
    </div>,
    document.querySelector('.app-container') || document.body
  );
}
