import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useAppContext } from '../context/AppContext';

interface AddHighlightDrawerProps {
  initialBookId?: string;
  initialPage?: number;
  onClose: () => void;
}

export function AddHighlightDrawer({
  initialBookId,
  initialPage,
  onClose,
}: AddHighlightDrawerProps) {
  const { books, addBook, addQuote, showToast } = useAppContext();

  const activeBooks = useMemo(() => books.filter(b => b.status === 'reading'), [books]);
  const otherBooks = useMemo(() => books.filter(b => b.status !== 'reading'), [books]);

  const defaultBookId = initialBookId || activeBooks[0]?.id || books[0]?.id || '';

  const [text, setText] = useState('');
  const [bookId, setBookId] = useState(defaultBookId);
  const [page, setPage] = useState(
    initialPage !== undefined && initialPage > 0 ? String(initialPage) : ''
  );
  const [chapter, setChapter] = useState('');
  const [notes, setNotes] = useState('');
  const [tags, setTags] = useState('');
  const [showDetails, setShowDetails] = useState(false);
  const [newBookTitle, setNewBookTitle] = useState('');
  const [newBookAuthor, setNewBookAuthor] = useState('');

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;

    let targetBookId = bookId;
    if (bookId === 'create-new') {
      if (!newBookTitle.trim() || !newBookAuthor.trim()) {
        showToast('Enter both book title and author', 'error');
        return;
      }
      const nb = addBook(newBookTitle.trim(), newBookAuthor.trim(), 'reading');
      targetBookId = nb.id;
    }

    if (!targetBookId) {
      showToast('Select a book for this highlight', 'error');
      return;
    }

    addQuote({
      bookId: targetBookId,
      text: text.trim(),
      chapter: chapter.trim() || undefined,
      page: page.trim() || undefined,
      notes: notes.trim() || undefined,
      tags: tags.split(',').map(t => t.trim().toLowerCase()).filter(Boolean),
      isFavorite: false,
    });

    showToast('Highlight saved');
    onClose();
  };

  return createPortal(
    <div
      className="drawer-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-highlight-drawer-title"
      onClick={onClose}
    >
      <div className="drawer-content" onClick={e => e.stopPropagation()}>
        <div className="drawer-handle" />
        <div className="drawer-header">
          <div>
            <h3 id="add-highlight-drawer-title" className="drawer-title">Add highlight</h3>
            <p className="drawer-subtitle">Save a passage from your reading</p>
          </div>
          <button type="button" onClick={onClose} className="drawer-close-btn" aria-label="Close">
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="highlight-text-input" className="form-label">Passage</label>
            <textarea
              id="highlight-text-input"
              placeholder="Type or paste the passage..."
              value={text}
              onChange={e => setText(e.target.value)}
              className="form-textarea"
              autoFocus
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="highlight-book-select" className="form-label">Book</label>
            <select
              id="highlight-book-select"
              value={bookId}
              onChange={e => setBookId(e.target.value)}
              className="form-select"
              required
            >
              <option value="" disabled>Select a book...</option>
              {activeBooks.length > 0 && (
                <optgroup label="Currently reading">
                  {activeBooks.map(b => (
                    <option key={b.id} value={b.id}>{b.title} — {b.author}</option>
                  ))}
                </optgroup>
              )}
              {otherBooks.length > 0 && (
                <optgroup label="Other books">
                  {otherBooks.map(b => (
                    <option key={b.id} value={b.id}>{b.title} — {b.author}</option>
                  ))}
                </optgroup>
              )}
              <option value="create-new">+ Add new book...</option>
            </select>
          </div>

          {bookId === 'create-new' && (
            <div className="new-book-inline glass-card">
              <div className="form-group">
                <label htmlFor="highlight-new-title" className="form-label">Book title</label>
                <input
                  id="highlight-new-title"
                  type="text"
                  placeholder="e.g. Atomic Habits"
                  value={newBookTitle}
                  onChange={e => setNewBookTitle(e.target.value)}
                  className="form-input"
                  required={bookId === 'create-new'}
                />
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label htmlFor="highlight-new-author" className="form-label">Author</label>
                <input
                  id="highlight-new-author"
                  type="text"
                  placeholder="e.g. James Clear"
                  value={newBookAuthor}
                  onChange={e => setNewBookAuthor(e.target.value)}
                  className="form-input"
                  required={bookId === 'create-new'}
                />
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() => setShowDetails(!showDetails)}
            className="details-toggle-btn"
          >
            {showDetails ? 'Hide details' : 'Add page, chapter & tags'}
          </button>

          <div className={`expandable-fields ${showDetails ? 'show' : ''}`}>
            <div className="form-row">
              <div className="form-group">
                <label htmlFor="highlight-chapter" className="form-label">Chapter</label>
                <input
                  id="highlight-chapter"
                  type="text"
                  placeholder="Chapter 4"
                  value={chapter}
                  onChange={e => setChapter(e.target.value)}
                  className="form-input"
                />
              </div>
              <div className="form-group">
                <label htmlFor="highlight-page" className="form-label">Page</label>
                <input
                  id="highlight-page"
                  type="text"
                  placeholder="214"
                  value={page}
                  onChange={e => setPage(e.target.value)}
                  className="form-input"
                />
              </div>
            </div>
            <div className="form-group">
              <label htmlFor="highlight-notes" className="form-label">Reflection</label>
              <textarea
                id="highlight-notes"
                placeholder="Why did this stand out?"
                value={notes}
                onChange={e => setNotes(e.target.value)}
                className="form-textarea scribe-notes-textarea"
              />
            </div>
            <div className="form-group">
              <label htmlFor="highlight-tags" className="form-label">Tags (comma-separated)</label>
              <input
                id="highlight-tags"
                type="text"
                placeholder="habits, discipline"
                value={tags}
                onChange={e => setTags(e.target.value)}
                className="form-input"
              />
            </div>
          </div>

          <div className="drawer-actions">
            <button type="submit" className="btn-primary">Save highlight</button>
            <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
          </div>
        </form>
      </div>
    </div>,
    document.querySelector('.app-container') || document.body
  );
}
