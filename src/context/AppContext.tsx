import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import type { Book, BookStatus, Quote } from '../types';
import { storageService, getLocalDateString } from '../services/storage';
import { fetchBookMetadata, formatBookTitle, formatAuthorName } from '../services/coverService';

interface ToastMessage {
  id: string;
  text: string;
  type: 'success' | 'error';
}

interface ConfirmOptions {
  title: string;
  message: string;
  confirmLabel?: string;
  isDanger?: boolean;
  onConfirm: () => void;
}

interface AppContextValue {
  // Data
  books: Book[];
  quotes: Quote[];
  dailyPages: Record<string, number>;
  yearlyGoal: number;

  // Toast
  toasts: ToastMessage[];
  showToast: (text: string, type?: 'success' | 'error') => void;
  dismissToast: (id: string) => void;

  // Confirm dialog
  confirmOptions: ConfirmOptions | null;
  showConfirm: (opts: ConfirmOptions) => void;
  dismissConfirm: () => void;

  // Book operations
  addBook: (
    title: string,
    author: string,
    status: BookStatus,
    initialMeta?: { coverUrl?: string; totalPages?: number; endDate?: string; genres?: string[] }
  ) => Book;
  updateBook: (book: Book) => void;
  deleteBook: (bookId: string) => void;

  // Quote operations
  addQuote: (data: Omit<Quote, 'id' | 'createdAt'>) => Quote;
  updateQuote: (quote: Quote) => void;
  deleteQuote: (quoteId: string) => void;
  toggleFavorite: (quoteId: string) => void;

  // Goal
  saveGoal: (target: number) => void;

  // Data helpers
  getBookById: (id: string) => Book | undefined;
  getQuotesByBook: (bookId: string) => Quote[];

  // Export/Import
  handleExport: () => void;
  handleImport: (e: React.ChangeEvent<HTMLInputElement>) => void;

  // Preferences, Onboarding & Celebrations
  showDiscoveryQuotes: boolean;
  toggleDiscoveryQuotes: () => void;
  showOnboarding: boolean;
  completeOnboarding: () => void;
  openOnboarding: () => void;
  libraryTipDismissed: boolean;
  dismissLibraryTip: () => void;
  celebratingBookId: string | null;
  celebrateFinishedBook: (bookId: string) => void;
  dismissCelebration: () => void;

  // Test data triggers
  resetToStarter: () => void;
  resetToTestData: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [books, setBooks] = useState<Book[]>([]);
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [dailyPages, setDailyPages] = useState<Record<string, number>>({});
  const [yearlyGoal, setYearlyGoal] = useState(12);
  const [showDiscoveryQuotes, setShowDiscoveryQuotes] = useState<boolean>(() =>
    storageService.getDiscoveryQuotesEnabled()
  );
  const [showOnboarding, setShowOnboarding] = useState<boolean>(false);
  const [libraryTipDismissed, setLibraryTipDismissed] = useState<boolean>(() =>
    storageService.isLibraryTipDismissed()
  );
  const [celebratingBookId, setCelebratingBookId] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [confirmOptions, setConfirmOptions] = useState<ConfirmOptions | null>(null);
  const attemptedMetadataIdsRef = useRef<Set<string>>(new Set());

  const backfillMissingMetadata = useCallback(async (targetBooks: Book[]) => {
    for (const b of targetBooks) {
      const formattedTitle = formatBookTitle(b.title);
      const formattedAuthor = formatAuthorName(b.author);
      const needsCaseFix = formattedTitle !== b.title || formattedAuthor !== b.author;

      if (needsCaseFix) {
        const current = storageService.getBooks().find(item => item.id === b.id);
        if (current) {
          storageService.updateBook({
            ...current,
            title: formatBookTitle(current.title),
            author: formatAuthorName(current.author),
          });
          setBooks(storageService.getBooks());
        }
      }

      if ((b.coverUrl && b.totalPages && b.genres && !needsCaseFix) || attemptedMetadataIdsRef.current.has(b.id)) continue;
      attemptedMetadataIdsRef.current.add(b.id);
      const { coverUrl, totalPages, canonicalTitle, canonicalAuthor, genres } = await fetchBookMetadata(b.title, b.author);
      if (coverUrl || totalPages || canonicalTitle || canonicalAuthor || genres) {
        const latest = storageService.getBooks().find(item => item.id === b.id);
        if (latest) {
          const nextCover = latest.coverUrl || coverUrl;
          const nextPages = latest.totalPages || totalPages;
          const nextTitle = canonicalTitle || formatBookTitle(latest.title);
          const nextAuthor = canonicalAuthor || formatAuthorName(latest.author);
          const nextGenres = latest.genres?.length ? latest.genres : genres;
          if (
            nextCover !== latest.coverUrl ||
            nextPages !== latest.totalPages ||
            nextTitle !== latest.title ||
            nextAuthor !== latest.author ||
            nextGenres !== latest.genres
          ) {
            storageService.updateBook({
              ...latest,
              title: nextTitle,
              author: nextAuthor,
              coverUrl: nextCover,
              totalPages: nextPages,
              genres: nextGenres,
            });
            setBooks(storageService.getBooks());
          }
        }
      }
    }
  }, []);

  useEffect(() => {
    const initialBooks = storageService.getBooks();
    setBooks(initialBooks);
    setQuotes(storageService.getQuotes());
    setDailyPages(storageService.getDailyPages());
    setYearlyGoal(storageService.getGoal(new Date().getFullYear()));
    if (!storageService.hasCompletedOnboarding() && initialBooks.length === 0) {
      setShowOnboarding(true);
    }
    backfillMissingMetadata(initialBooks);
  }, [backfillMissingMetadata]);

  const showToast = useCallback((text: string, type: 'success' | 'error' = 'success') => {
    const id = `toast-${Date.now()}`;
    setToasts(prev => [...prev, { id, text, type }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 3000);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  const showConfirm = useCallback((opts: ConfirmOptions) => {
    setConfirmOptions(opts);
  }, []);

  const dismissConfirm = useCallback(() => {
    setConfirmOptions(null);
  }, []);

  const addBook = useCallback((
    title: string,
    author: string,
    status: BookStatus,
    initialMeta?: { coverUrl?: string; totalPages?: number; endDate?: string; genres?: string[] }
  ): Book => {
    // Convert medium search thumbnail (-M.jpg) to high-res cover (-L.jpg) if applicable
    const hiResCover = initialMeta?.coverUrl?.replace(/-M\.jpg(\?default=false)?$/, '-L.jpg?default=false');
    const book = storageService.addBook(title, author, status, {
      coverUrl: hiResCover,
      totalPages: initialMeta?.totalPages,
      endDate: initialMeta?.endDate,
      genres: initialMeta?.genres,
    });
    storageService.setOnboardingCompleted(true);
    setBooks(storageService.getBooks());

    // Background fetch canonical metadata, cover, page count, and genres
    attemptedMetadataIdsRef.current.add(book.id);
    if (!hiResCover || !initialMeta?.totalPages || !initialMeta?.genres?.length) {
      fetchBookMetadata(title, author).then(({ coverUrl, totalPages, canonicalTitle, canonicalAuthor, genres }) => {
        if (coverUrl || totalPages || canonicalTitle || canonicalAuthor || genres) {
          const latest = storageService.getBooks().find(item => item.id === book.id);
          if (latest) {
            storageService.updateBook({
              ...latest,
              title: canonicalTitle || latest.title,
              author: canonicalAuthor || latest.author,
              coverUrl: latest.coverUrl || coverUrl,
              totalPages: latest.totalPages || totalPages,
              genres: latest.genres?.length ? latest.genres : genres,
            });
            setBooks(storageService.getBooks());
          }
        }
      });
    }

    return book;
  }, []);

  const updateBook = useCallback((book: Book) => {
    const prev = storageService.getBooks().find(b => b.id === book.id);
    if (book.currentPage !== undefined) {
      const prevPage = prev?.currentPage ?? 0;
      const delta = book.currentPage - prevPage;
      if (delta > 0) {
        storageService.addPagesReadToday(delta);
        setDailyPages(storageService.getDailyPages());
      }
    }
    storageService.updateBook(book);
    setBooks(storageService.getBooks());
  }, []);

  const deleteBook = useCallback((bookId: string) => {
    storageService.deleteBook(bookId);
    setBooks(storageService.getBooks());
    setQuotes(storageService.getQuotes());
  }, []);

  const addQuote = useCallback((data: Omit<Quote, 'id' | 'createdAt'>): Quote => {
    const quote = storageService.addQuote(data);
    setQuotes(storageService.getQuotes());
    return quote;
  }, []);

  const updateQuote = useCallback((quote: Quote) => {
    storageService.updateQuote(quote);
    setQuotes(storageService.getQuotes());
  }, []);

  const deleteQuote = useCallback((quoteId: string) => {
    storageService.deleteQuote(quoteId);
    setQuotes(storageService.getQuotes());
  }, []);

  const toggleFavorite = useCallback((quoteId: string) => {
    storageService.toggleFavorite(quoteId);
    setQuotes(storageService.getQuotes());
  }, []);

  const saveGoal = useCallback((target: number) => {
    storageService.saveGoal(new Date().getFullYear(), target);
    setYearlyGoal(target);
  }, []);

  const getBookById = useCallback((id: string) => books.find(b => b.id === id), [books]);

  const getQuotesByBook = useCallback((bookId: string) => quotes.filter(q => q.bookId === bookId), [quotes]);

  const handleExport = useCallback(() => {
    const dataStr = storageService.exportData();
    const dataUri = 'data:application/json;charset=utf-8,' + encodeURIComponent(dataStr);
    const exportFileDefaultName = `deez_books_backup_${getLocalDateString()}.json`;
    const link = document.createElement('a');
    link.setAttribute('href', dataUri);
    link.setAttribute('download', exportFileDefaultName);
    link.click();
    showToast('Backup exported!');
  }, [showToast]);

  const handleImport = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const fileReader = new FileReader();
    if (e.target.files && e.target.files[0]) {
      fileReader.readAsText(e.target.files[0], 'UTF-8');
      fileReader.onload = (event) => {
        const result = event.target?.result as string;
        const success = storageService.importData(result);
        if (success) {
          storageService.setOnboardingCompleted(true);
          setShowOnboarding(false);
          setBooks(storageService.getBooks());
          setQuotes(storageService.getQuotes());
          setDailyPages(storageService.getDailyPages());
          showToast('Data imported successfully!');
        } else {
          showToast('Failed to import — check the JSON file.', 'error');
        }
      };
    }
  }, [showToast]);

  const toggleDiscoveryQuotes = useCallback(() => {
    setShowDiscoveryQuotes(prev => {
      const next = !prev;
      storageService.setDiscoveryQuotesEnabled(next);
      showToast(next ? 'Discovery & highlights turned on' : 'Discovery & highlights turned off');
      return next;
    });
  }, [showToast]);

  const completeOnboarding = useCallback(() => {
    storageService.setOnboardingCompleted(true);
    setShowOnboarding(false);
  }, []);

  const openOnboarding = useCallback(() => {
    setShowOnboarding(true);
  }, []);

  const dismissLibraryTip = useCallback(() => {
    storageService.setLibraryTipDismissed(true);
    setLibraryTipDismissed(true);
  }, []);

  const celebrateFinishedBook = useCallback((bookId: string) => {
    setCelebratingBookId(bookId);
  }, []);

  const dismissCelebration = useCallback(() => {
    setCelebratingBookId(null);
  }, []);

  const resetToStarter = useCallback(() => {
    attemptedMetadataIdsRef.current.clear();
    storageService.resetToStarter();
    setBooks([]);
    setQuotes([]);
    setDailyPages({});
    setYearlyGoal(12);
    setLibraryTipDismissed(false);
    setCelebratingBookId(null);
    setShowOnboarding(true);
    showToast('App reset to clean starter state');
  }, [showToast]);

  const resetToTestData = useCallback(() => {
    attemptedMetadataIdsRef.current.clear();
    storageService.resetToTestData();
    const loadedBooks = storageService.getBooks();
    setBooks(loadedBooks);
    setQuotes(storageService.getQuotes());
    setDailyPages(storageService.getDailyPages());
    setYearlyGoal(storageService.getGoal(new Date().getFullYear()));
    setShowOnboarding(false);
    showToast('Loaded sample library');
    backfillMissingMetadata(loadedBooks);
  }, [showToast, backfillMissingMetadata]);

  return (
    <AppContext.Provider value={{
      books, quotes, dailyPages, yearlyGoal,
      toasts, showToast, dismissToast,
      confirmOptions, showConfirm, dismissConfirm,
      addBook, updateBook, deleteBook,
      addQuote, updateQuote, deleteQuote, toggleFavorite,
      saveGoal,
      getBookById, getQuotesByBook,
      handleExport, handleImport,
      showDiscoveryQuotes, toggleDiscoveryQuotes,
      showOnboarding, completeOnboarding, openOnboarding,
      libraryTipDismissed, dismissLibraryTip,
      celebratingBookId, celebrateFinishedBook, dismissCelebration,
      resetToStarter, resetToTestData,
    }}>
      {children}
    </AppContext.Provider>
  );
}

export function useAppContext() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useAppContext must be used within AppProvider');
  return ctx;
}
