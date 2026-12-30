import { createContext } from 'react';
import type React from 'react';
import type { Book, BookStatus, Quote } from '../types';
import type { BookmarkedYearPref } from '../services/storage';

export interface ToastMessage {
  id: string;
  text: string;
  type: 'success' | 'error';
}

export interface ConfirmOptions {
  title: string;
  message: string;
  confirmLabel?: string;
  isDanger?: boolean;
  onConfirm: () => void;
}

export interface PendingGuestMigration {
  guestBooksCount: number;
  guestQuotesCount: number;
  cloudBooksCount: number;
}

export interface AppContextValue {
  // Auth & storage mode
  isAuthLoaded: boolean;
  isSignedIn: boolean;
  isSyncingCloud: boolean;
  storageMode: 'guest' | 'cloud';
  hasEnteredGuestMode: boolean;
  enterGuestMode: () => void;
  pendingGuestMigration: PendingGuestMigration | null;
  resolveGuestMigration: (choice: 'merge' | 'keep-cloud', downloadBackupFirst?: boolean) => Promise<void>;

  // Data
  books: Book[];
  quotes: Quote[];
  dailyPages: Record<string, number>;
  yearlyGoal: number;
  bookmarkedPrefs: Record<string, BookmarkedYearPref>;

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

  // Goal & Bookmarked prefs
  saveGoal: (target: number) => void;
  saveBookmarkedPref: (year: number, pref: BookmarkedYearPref) => void;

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

export const AppContext = createContext<AppContextValue | null>(null);
