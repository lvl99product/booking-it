import type { Book, BookStatus, Quote } from '../types';
import { formatBookTitle, formatAuthorName } from './coverService';

const STORAGE_KEYS = {
  BOOKS: 'no_folded_corners_books',
  QUOTES: 'no_folded_corners_quotes',
  DAILY_PAGES: 'no_folded_corners_daily_pages',
  YEARLY_GOAL: 'no_folded_corners_yearly_goal',
  DISCOVERY_QUOTES: 'no_folded_corners_discovery_quotes',
  ONBOARDED: 'no_folded_corners_onboarded',
  LIBRARY_TIP_DISMISSED: 'no_folded_corners_library_tip_dismissed',
  GUEST_MODE: 'no_folded_corners_guest_mode',
  BOOKMARKED_PREFIX: 'no_folded_corners_bookmarked_',
};

export interface BookmarkedYearPref {
  bookOfYearId: string | null;
  themeId: 'light' | 'dark' | 'paper';
}

export interface ParsedBackupPayload {
  books: Book[];
  quotes: Quote[];
  dailyPages: Record<string, number>;
  goals: Record<string, number>;
  bookmarkedPrefs: Record<string, BookmarkedYearPref>;
}

function safeGetItem(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSetItem(key: string, value: string): boolean {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch (err) {
    console.warn(`[storage] Failed to persist "${key}":`, err);
    return false;
  }
}

function safeRemoveItem(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    // Ignore storage access errors
  }
}

export const BOOK_STATUS_META: Record<BookStatus, { label: string; shortLabel: string }> = {
  reading: { label: 'Reading now', shortLabel: 'Reading' },
  'to-read': { label: 'Want to read', shortLabel: 'Want to read' },
  completed: { label: 'Completed', shortLabel: 'Completed' },
  abandoned: { label: 'Abandoned', shortLabel: 'Abandoned' },
};

export function normalizeBookStatus(status: unknown): BookStatus {
  if (status === 'finished' || status === 'completed') return 'completed';
  if (status === 'abandoned') return 'abandoned';
  if (status === 'to-read') return 'to-read';
  return 'reading';
}

// Generates high-quality gradient colors for book covers
const BOOK_COVER_GRADIENTS = [
  'linear-gradient(135deg, #7A9D96 0%, #4D625E 100%)', // Sage / Forest Green
  'linear-gradient(135deg, #C67D5A 0%, #8E4F32 100%)', // Terracotta Clay
  'linear-gradient(135deg, #DFD3C3 0%, #A0937D 100%)', // Cozy Sand / Linen
  'linear-gradient(135deg, #E6BA95 0%, #B88B4A 100%)', // Mustard / Warm Sun
  'linear-gradient(135deg, #8E9B97 0%, #5E6966 100%)', // Eucalyptus Grey
  'linear-gradient(135deg, #D3B4B4 0%, #9F7E7E 100%)', // Dusty Rose
  'linear-gradient(135deg, #7A8B99 0%, #465362 100%)', // Mineral Slate
  'linear-gradient(135deg, #A8B58F 0%, #687256 100%)', // Warm Olive
];

export function getRandomCoverGradient(): string {
  const index = Math.floor(Math.random() * BOOK_COVER_GRADIENTS.length);
  return BOOK_COVER_GRADIENTS[index];
}

export function getLocalDateString(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseCalendarDate(dateStr?: string): { year: number; month: number; day: number } | null {
  if (!dateStr) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return { year, month, day };
}

export function formatCalendarDate(dateStr?: string): string | null {
  const parsed = parseCalendarDate(dateStr);
  if (!parsed) return null;
  const local = new Date(parsed.year, parsed.month - 1, parsed.day);
  return local.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

export function formatTimestampDate(timestamp: number): string {
  return new Date(timestamp).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function getBookYear(book: Book): number {
  if (book.status === 'completed') {
    const finished = parseCalendarDate(book.endDate);
    if (finished) return finished.year;
  }
  return new Date(book.createdAt).getFullYear();
}

export function getBookSortTimestamp(book: Book): number {
  if (book.status === 'completed') {
    const finished = parseCalendarDate(book.endDate);
    if (finished) {
      return new Date(finished.year, finished.month - 1, finished.day).getTime();
    }
  }
  return book.createdAt;
}

export function getBookProgress(book: Book): { percent: number; label: string; hasPercent: boolean } | null {
  if (book.currentPage === undefined) return null;
  const current = Math.max(0, Math.round(book.currentPage));
  if (book.totalPages && book.totalPages > 0) {
    const percent = Math.min(100, Math.round((current / book.totalPages) * 100));
    return { percent, label: `Page ${current} of ${book.totalPages}`, hasPercent: true };
  }
  return { percent: 0, label: `Page ${current}`, hasPercent: false };
}

function buildDefaultBooks(): Book[] {
  const now = Date.now();
  const dayMs = 24 * 60 * 60 * 1000;
  const currentYear = new Date().getFullYear();
  return [
    {
      id: 'book-1',
      title: 'Atomic Habits',
      author: 'James Clear',
      coverColor: BOOK_COVER_GRADIENTS[1], // Terracotta Clay
      createdAt: now - 30 * dayMs,
      status: 'reading',
      startDate: getLocalDateString(new Date(now - 4 * dayMs)),
      currentPage: 112,
      totalPages: 320,
      thoughts: 'A systems-first approach to identity change and habit stacking. Highly actionable.'
    },
    {
      id: 'book-2',
      title: 'Meditations',
      author: 'Marcus Aurelius',
      coverColor: BOOK_COVER_GRADIENTS[0], // Sage / Forest Green
      createdAt: now - 20 * dayMs,
      status: 'completed',
      startDate: getLocalDateString(new Date(now - 15 * dayMs)),
      endDate: getLocalDateString(new Date(now - 2 * dayMs)),
      rating: 5,
      thoughts: 'A gold standard of Stoic philosophy. Teaches me resilience, focus, and keeping perspective on outside events.'
    },
    {
      id: 'book-3',
      title: 'The Little Prince',
      author: 'Antoine de Saint-Exupéry',
      coverColor: BOOK_COVER_GRADIENTS[5], // Dusty Rose
      createdAt: now - 10 * dayMs,
      status: 'completed',
      startDate: getLocalDateString(new Date(now - 9 * dayMs)),
      endDate: getLocalDateString(new Date(now - 7 * dayMs)),
      rating: 4,
      thoughts: 'A charming story filled with deep metaphors. The secret is that only with the heart can one see rightly.'
    },
    {
      id: 'book-4',
      title: 'Thinking, Fast and Slow',
      author: 'Daniel Kahneman',
      coverColor: BOOK_COVER_GRADIENTS[6], // Mineral Slate
      createdAt: new Date(currentYear - 1, 9, 12).getTime(),
      status: 'completed',
      startDate: `${currentYear - 1}-09-18`,
      endDate: `${currentYear - 1}-10-12`,
      rating: 4,
      thoughts: 'Dense but rewarding look at cognitive biases and decision making.'
    },
  ];
}

const DEFAULT_QUOTES: Quote[] = [
  {
    id: 'quote-1',
    bookId: 'book-1',
    text: 'You do not rise to the level of your goals. You fall to the level of your systems.',
    chapter: 'Chapter 1',
    page: '27',
    notes: 'A foundational concept. Systems are daily practices that form your identity.',
    tags: ['self-improvement', 'habits', 'systems'],
    isFavorite: true,
    createdAt: Date.now() - 25 * 24 * 60 * 60 * 1000,
  },
  {
    id: 'quote-2',
    bookId: 'book-1',
    text: 'Every action you take is a vote for the type of person you wish to become.',
    chapter: 'Chapter 2',
    page: '34',
    notes: 'Identity change is the north star of habit building.',
    tags: ['self-improvement', 'identity', 'habits'],
    isFavorite: false,
    createdAt: Date.now() - 24 * 24 * 60 * 60 * 1000,
  },
  {
    id: 'quote-3',
    bookId: 'book-2',
    text: 'You have power over your mind - not outside events. Realize this, and you will find strength.',
    chapter: 'Book IV',
    page: '45',
    notes: 'Classic Stoic dichotomy of control. Extremely empowering.',
    tags: ['philosophy', 'stoicism', 'mindset'],
    isFavorite: true,
    createdAt: Date.now() - 15 * 24 * 60 * 60 * 1000,
  },
  {
    id: 'quote-4',
    bookId: 'book-3',
    text: 'It is only with the heart that one can see rightly; what is essential is invisible to the eye.',
    chapter: 'Chapter 21',
    page: '72',
    notes: 'A beautiful reminder of emotional truth vs superficial appearance.',
    tags: ['philosophy', 'love', 'wisdom'],
    isFavorite: true,
    createdAt: Date.now() - 5 * 24 * 60 * 60 * 1000,
  },
];

function buildDefaultDailyPages(): Record<string, number> {
  const now = new Date();
  const sampleOffsets: Array<[number, number]> = [
    [0, 32],
    [1, 24],
    [2, 41],
    [4, 28],
    [5, 19],
    [7, 36],
    [8, 22],
    [10, 45],
    [11, 18],
    [13, 30],
    [14, 15],
    [16, 38],
    [18, 26],
    [20, 42],
    [21, 16],
    [23, 29],
    [25, 34],
  ];
  const pages: Record<string, number> = {};
  for (const [daysAgo, count] of sampleOffsets) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - daysAgo);
    pages[getLocalDateString(d)] = count;
  }
  return pages;
}

export const storageService = {
  getBooks(): Book[] {
    const raw = safeGetItem(STORAGE_KEYS.BOOKS);
    if (!raw) {
      return [];
    }
    try {
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return (parsed as Array<Omit<Book, 'status'> & { status?: unknown }>)
        .filter(book => Boolean(book && typeof book === 'object' && 'id' in book && 'title' in book))
        .map(book => ({
          ...book,
          status: normalizeBookStatus(book.status),
        }));
    } catch (err) {
      console.warn('[storage] Corrupt books data in localStorage, falling back to empty list:', err);
      return [];
    }
  },

  saveBooks(books: Book[]): boolean {
    return safeSetItem(STORAGE_KEYS.BOOKS, JSON.stringify(books));
  },

  getQuotes(): Quote[] {
    const raw = safeGetItem(STORAGE_KEYS.QUOTES);
    if (!raw) {
      return [];
    }
    try {
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed.filter(
        (q): q is Quote => Boolean(q && typeof q === 'object' && 'id' in q && 'bookId' in q && 'text' in q)
      );
    } catch (err) {
      console.warn('[storage] Corrupt quotes data in localStorage, falling back to empty list:', err);
      return [];
    }
  },

  saveQuotes(quotes: Quote[]): boolean {
    return safeSetItem(STORAGE_KEYS.QUOTES, JSON.stringify(quotes));
  },

  getDailyPages(): Record<string, number> {
    const raw = safeGetItem(STORAGE_KEYS.DAILY_PAGES);
    if (!raw) return {};
    try {
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
      const clean: Record<string, number> = {};
      for (const [dateKey, val] of Object.entries(parsed)) {
        if (/^\d{4}-\d{2}-\d{2}$/.test(dateKey) && typeof val === 'number' && Number.isFinite(val) && val > 0) {
          clean[dateKey] = Math.round(val);
        }
      }
      return clean;
    } catch {
      return {};
    }
  },

  saveDailyPages(dailyPages: Record<string, number>): boolean {
    return safeSetItem(STORAGE_KEYS.DAILY_PAGES, JSON.stringify(dailyPages));
  },

  addPagesReadToday(delta: number): Record<string, number> {
    const pages = this.getDailyPages();
    if (!Number.isFinite(delta) || delta <= 0) return pages;
    const today = getLocalDateString();
    pages[today] = (pages[today] || 0) + Math.round(delta);
    this.saveDailyPages(pages);
    return pages;
  },

  addBook(
    title: string,
    author: string,
    status: BookStatus = 'reading',
    options?: { coverColor?: string; coverUrl?: string; totalPages?: number; endDate?: string; genres?: string[] }
  ): Book {
    const books = this.getBooks();
    const today = getLocalDateString();
    const newBook: Book = {
      id: `book-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: formatBookTitle(title),
      author: formatAuthorName(author),
      coverColor: options?.coverColor || getRandomCoverGradient(),
      coverUrl: options?.coverUrl,
      totalPages: options?.totalPages,
      genres: options?.genres,
      createdAt: Date.now(),
      status,
      startDate: status === 'reading' ? today : undefined,
      endDate: status === 'completed' ? (options?.endDate || today) : undefined,
    };
    books.unshift(newBook);
    this.saveBooks(books);
    return newBook;
  },

  updateBook(updatedBook: Book): void {
    const books = this.getBooks();
    const index = books.findIndex(b => b.id === updatedBook.id);
    if (index !== -1) {
      books[index] = {
        ...updatedBook,
        status: normalizeBookStatus(updatedBook.status),
      };
      this.saveBooks(books);
    }
  },

  addQuote(quoteData: Omit<Quote, 'id' | 'createdAt'>): Quote {
    const quotes = this.getQuotes();
    const newQuote: Quote = {
      ...quoteData,
      id: `quote-${Date.now()}`,
      createdAt: Date.now(),
    };
    quotes.unshift(newQuote);
    this.saveQuotes(quotes);
    return newQuote;
  },

  updateQuote(updatedQuote: Quote): void {
    const quotes = this.getQuotes();
    const index = quotes.findIndex(q => q.id === updatedQuote.id);
    if (index !== -1) {
      quotes[index] = updatedQuote;
      this.saveQuotes(quotes);
    }
  },

  getGoal(year: number): number {
    const raw = safeGetItem(`${STORAGE_KEYS.YEARLY_GOAL}_${year}`);
    if (!raw) {
      return 12;
    }
    const parsed = parseInt(raw, 10);
    return Number.isFinite(parsed) && parsed >= 1 && parsed <= 500 ? parsed : 12;
  },

  saveGoal(year: number, target: number): void {
    safeSetItem(`${STORAGE_KEYS.YEARLY_GOAL}_${year}`, target.toString());
  },

  getAllGoals(): Record<string, number> {
    const goals: Record<string, number> = {};
    const prefix = `${STORAGE_KEYS.YEARLY_GOAL}_`;
    try {
      for (let i = 0; i < localStorage.length; i += 1) {
        const key = localStorage.key(i);
        if (!key || !key.startsWith(prefix)) continue;
        const yearStr = key.slice(prefix.length);
        if (!/^\d{4}$/.test(yearStr)) continue;
        const val = parseInt(localStorage.getItem(key) || '', 10);
        if (Number.isFinite(val) && val >= 1 && val <= 500) {
          goals[yearStr] = val;
        }
      }
    } catch {
      // Ignore storage access errors
    }
    return goals;
  },

  saveAllGoals(goals: Record<string, number>): void {
    for (const [yearStr, target] of Object.entries(goals)) {
      if (/^\d{4}$/.test(yearStr) && Number.isFinite(target) && target >= 1 && target <= 500) {
        safeSetItem(`${STORAGE_KEYS.YEARLY_GOAL}_${yearStr}`, Math.round(target).toString());
      }
    }
  },

  getAllBookmarkedPrefs(): Record<string, BookmarkedYearPref> {
    const prefs: Record<string, BookmarkedYearPref> = {};
    try {
      for (let i = 0; i < localStorage.length; i += 1) {
        const key = localStorage.key(i);
        if (!key || !key.startsWith(STORAGE_KEYS.BOOKMARKED_PREFIX)) continue;
        const yearStr = key.slice(STORAGE_KEYS.BOOKMARKED_PREFIX.length);
        if (!/^\d{4}$/.test(yearStr)) continue;
        const raw = localStorage.getItem(key);
        if (!raw) continue;
        const parsed = JSON.parse(raw) as { bookOfYearId?: unknown; themeId?: unknown };
        const themeId: BookmarkedYearPref['themeId'] =
          parsed.themeId === 'dark' || parsed.themeId === 'paper' ? parsed.themeId : 'light';
        const bookOfYearId = typeof parsed.bookOfYearId === 'string' ? parsed.bookOfYearId : null;
        prefs[yearStr] = { bookOfYearId, themeId };
      }
    } catch {
      // Ignore storage access errors
    }
    return prefs;
  },

  saveAllBookmarkedPrefs(prefs: Record<string, BookmarkedYearPref>): void {
    for (const [yearStr, pref] of Object.entries(prefs)) {
      if (!/^\d{4}$/.test(yearStr)) continue;
      const themeId: BookmarkedYearPref['themeId'] =
        pref.themeId === 'dark' || pref.themeId === 'paper' ? pref.themeId : 'light';
      const bookOfYearId = typeof pref.bookOfYearId === 'string' ? pref.bookOfYearId : null;
      safeSetItem(
        `${STORAGE_KEYS.BOOKMARKED_PREFIX}${yearStr}`,
        JSON.stringify({ bookOfYearId, themeId })
      );
    }
  },

  deleteQuote(quoteId: string): void {
    const quotes = this.getQuotes();
    const filtered = quotes.filter(q => q.id !== quoteId);
    this.saveQuotes(filtered);
  },

  deleteBook(bookId: string): void {
    const books = this.getBooks();
    const filteredBooks = books.filter(b => b.id !== bookId);
    this.saveBooks(filteredBooks);

    // Delete all associated quotes
    const quotes = this.getQuotes();
    const filteredQuotes = quotes.filter(q => q.bookId !== bookId);
    this.saveQuotes(filteredQuotes);
  },

  toggleFavorite(quoteId: string): Quote | null {
    const quotes = this.getQuotes();
    const index = quotes.findIndex(q => q.id === quoteId);
    if (index !== -1) {
      quotes[index].isFavorite = !quotes[index].isFavorite;
      this.saveQuotes(quotes);
      return quotes[index];
    }
    return null;
  },

  exportData(override?: Partial<ParsedBackupPayload>): string {
    const currentYear = String(new Date().getFullYear());
    const goals = override?.goals ?? this.getAllGoals();
    if (!goals[currentYear]) {
      goals[currentYear] = this.getGoal(Number(currentYear));
    }
    const data = {
      books: override?.books ?? this.getBooks(),
      quotes: override?.quotes ?? this.getQuotes(),
      dailyPages: override?.dailyPages ?? this.getDailyPages(),
      goals,
      bookmarkedPrefs: override?.bookmarkedPrefs ?? this.getAllBookmarkedPrefs(),
      version: '1.1',
      exportedAt: Date.now(),
    };
    return JSON.stringify(data, null, 2);
  },

  parseBackupJson(jsonString: string): ParsedBackupPayload | null {
    try {
      const data = JSON.parse(jsonString);
      if (!data || !Array.isArray(data.books) || !Array.isArray(data.quotes)) {
        return null;
      }

      const books: Book[] = data.books
        .filter((b: unknown): b is Book =>
          Boolean(b && typeof b === 'object' && 'id' in b && 'title' in b && 'author' in b)
        )
        .map((b: Book) => ({
          ...b,
          status: normalizeBookStatus(b.status),
          coverColor: typeof b.coverColor === 'string' && b.coverColor ? b.coverColor : getRandomCoverGradient(),
          coverUrl: typeof b.coverUrl === 'string' && /^https:\/\//i.test(b.coverUrl) ? b.coverUrl : undefined,
          createdAt: typeof b.createdAt === 'number' && Number.isFinite(b.createdAt) ? b.createdAt : Date.now(),
          currentPage: typeof b.currentPage === 'number' && Number.isFinite(b.currentPage) && b.currentPage >= 0 ? b.currentPage : undefined,
          totalPages: typeof b.totalPages === 'number' && Number.isFinite(b.totalPages) && b.totalPages > 0 ? b.totalPages : undefined,
          genres: Array.isArray(b.genres)
            ? b.genres.filter((g): g is string => typeof g === 'string' && g.trim().length > 0).slice(0, 5)
            : undefined,
        }));

      const quotes: Quote[] = data.quotes
        .filter((q: unknown): q is Quote =>
          Boolean(q && typeof q === 'object' && 'id' in q && 'bookId' in q && 'text' in q)
        )
        .map((q: Quote) => ({
          ...q,
          tags: Array.isArray(q.tags) ? q.tags.filter((t): t is string => typeof t === 'string') : [],
          isFavorite: Boolean(q.isFavorite),
          createdAt: typeof q.createdAt === 'number' && Number.isFinite(q.createdAt) ? q.createdAt : Date.now(),
        }));

      const dailyPages: Record<string, number> = {};
      if (data.dailyPages && typeof data.dailyPages === 'object' && !Array.isArray(data.dailyPages)) {
        for (const [dateKey, val] of Object.entries(data.dailyPages as Record<string, unknown>)) {
          if (/^\d{4}-\d{2}-\d{2}$/.test(dateKey) && typeof val === 'number' && Number.isFinite(val) && val > 0) {
            dailyPages[dateKey] = Math.round(val);
          }
        }
      }

      const goals: Record<string, number> = {};
      if (data.goals && typeof data.goals === 'object' && !Array.isArray(data.goals)) {
        for (const [yearKey, val] of Object.entries(data.goals as Record<string, unknown>)) {
          if (/^\d{4}$/.test(yearKey) && typeof val === 'number' && Number.isFinite(val) && val >= 1 && val <= 500) {
            goals[yearKey] = Math.round(val);
          }
        }
      }

      const bookmarkedPrefs: Record<string, BookmarkedYearPref> = {};
      if (data.bookmarkedPrefs && typeof data.bookmarkedPrefs === 'object' && !Array.isArray(data.bookmarkedPrefs)) {
        for (const [yearKey, rawPref] of Object.entries(data.bookmarkedPrefs as Record<string, unknown>)) {
          if (!/^\d{4}$/.test(yearKey) || !rawPref || typeof rawPref !== 'object') continue;
          const p = rawPref as { bookOfYearId?: unknown; themeId?: unknown };
          const themeId: BookmarkedYearPref['themeId'] =
            p.themeId === 'dark' || p.themeId === 'paper' ? p.themeId : 'light';
          const bookOfYearId = typeof p.bookOfYearId === 'string' ? p.bookOfYearId : null;
          bookmarkedPrefs[yearKey] = { bookOfYearId, themeId };
        }
      }

      return { books, quotes, dailyPages, goals, bookmarkedPrefs };
    } catch (e) {
      console.error('Failed to parse backup JSON', e);
      return null;
    }
  },

  importData(jsonString: string): boolean {
    const parsed = this.parseBackupJson(jsonString);
    if (!parsed) return false;
    this.saveBooks(parsed.books);
    this.saveQuotes(parsed.quotes);
    this.saveDailyPages(parsed.dailyPages);
    this.saveAllGoals(parsed.goals);
    this.saveAllBookmarkedPrefs(parsed.bookmarkedPrefs);
    return true;
  },

  getDiscoveryQuotesEnabled(): boolean {
    const raw = safeGetItem(STORAGE_KEYS.DISCOVERY_QUOTES);
    if (raw === null) return false;
    return raw === 'true';
  },

  setDiscoveryQuotesEnabled(enabled: boolean): void {
    safeSetItem(STORAGE_KEYS.DISCOVERY_QUOTES, String(enabled));
  },

  hasCompletedOnboarding(): boolean {
    return safeGetItem(STORAGE_KEYS.ONBOARDED) === 'true';
  },

  setOnboardingCompleted(completed: boolean): void {
    safeSetItem(STORAGE_KEYS.ONBOARDED, String(completed));
  },

  isLibraryTipDismissed(): boolean {
    return safeGetItem(STORAGE_KEYS.LIBRARY_TIP_DISMISSED) === 'true';
  },

  setLibraryTipDismissed(dismissed: boolean): void {
    safeSetItem(STORAGE_KEYS.LIBRARY_TIP_DISMISSED, String(dismissed));
  },

  hasEnteredGuestMode(): boolean {
    return safeGetItem(STORAGE_KEYS.GUEST_MODE) === 'true';
  },

  setEnteredGuestMode(entered: boolean): void {
    if (entered) {
      safeSetItem(STORAGE_KEYS.GUEST_MODE, 'true');
    } else {
      safeRemoveItem(STORAGE_KEYS.GUEST_MODE);
    }
  },

  hasLocalLibraryData(): boolean {
    return this.getBooks().length > 0 || this.getQuotes().length > 0;
  },

  clearGuestLibraryData(): void {
    safeRemoveItem(STORAGE_KEYS.BOOKS);
    safeRemoveItem(STORAGE_KEYS.QUOTES);
    safeRemoveItem(STORAGE_KEYS.DAILY_PAGES);
    safeRemoveItem(STORAGE_KEYS.GUEST_MODE);
  },

  resetToStarter(): void {
    const year = new Date().getFullYear();
    safeSetItem(STORAGE_KEYS.BOOKS, JSON.stringify([]));
    safeSetItem(STORAGE_KEYS.QUOTES, JSON.stringify([]));
    this.saveDailyPages({});
    safeSetItem(`${STORAGE_KEYS.YEARLY_GOAL}_${year}`, '12');
    this.setOnboardingCompleted(false);
    this.setLibraryTipDismissed(false);
  },

  resetToTestData(): void {
    const year = new Date().getFullYear();
    this.saveBooks(buildDefaultBooks());
    this.saveQuotes(DEFAULT_QUOTES);
    this.saveDailyPages(buildDefaultDailyPages());
    safeSetItem(`${STORAGE_KEYS.YEARLY_GOAL}_${year}`, '12');
    this.setOnboardingCompleted(true);
    this.setEnteredGuestMode(true);
  }
};

export interface CuratedQuote {
  id: string;
  text: string;
  bookTitle: string;
  author: string;
  genre: string;
}

export const CURATED_LITERARY_QUOTES: CuratedQuote[] = [
  {
    id: 'curated-1',
    text: 'You never really understand a person until you consider things from his point of view... until you climb into his skin and walk around in it.',
    bookTitle: 'To Kill a Mockingbird',
    author: 'Harper Lee',
    genre: 'Classic fiction',
  },
  {
    id: 'curated-2',
    text: 'Who controls the past controls the future. Who controls the present controls the past.',
    bookTitle: '1984',
    author: 'George Orwell',
    genre: 'Dystopian classic',
  },
  {
    id: 'curated-3',
    text: 'So we beat on, boats against the current, borne back ceaselessly into the past.',
    bookTitle: 'The Great Gatsby',
    author: 'F. Scott Fitzgerald',
    genre: 'Literary classic',
  },
  {
    id: 'curated-4',
    text: 'All that is gold does not glitter, not all those who wander are lost; the old that is strong does not wither, deep roots are not reached by the frost.',
    bookTitle: 'The Fellowship of the Ring',
    author: 'J.R.R. Tolkien',
    genre: 'Epic fantasy',
  },
  {
    id: 'curated-5',
    text: 'I must not fear. Fear is the mind-killer. Fear is the little-death that brings total obliteration.',
    bookTitle: 'Dune',
    author: 'Frank Herbert',
    genre: 'Sci-fi classic',
  },
  {
    id: 'curated-6',
    text: 'The only way to get rid of a temptation is to yield to it. Resist it, and your soul grows sick with longing.',
    bookTitle: 'The Picture of Dorian Gray',
    author: 'Oscar Wilde',
    genre: 'Gothic fiction',
  },
  {
    id: 'curated-7',
    text: 'Nothing is so painful to the human mind as a great and sudden change.',
    bookTitle: 'Frankenstein',
    author: 'Mary Shelley',
    genre: 'Gothic sci-fi',
  },
  {
    id: 'curated-8',
    text: 'All grown-ups were once children... but only few of them remember it.',
    bookTitle: 'The Little Prince',
    author: 'Antoine de Saint-Exupéry',
    genre: 'Philosophical fable',
  },
  {
    id: 'curated-9',
    text: 'I am no bird; and no net ensnares me; I am a free human being with an independent will.',
    bookTitle: 'Jane Eyre',
    author: 'Charlotte Brontë',
    genre: 'Classic romance',
  },
  {
    id: 'curated-10',
    text: 'It is a truth universally acknowledged, that a single man in possession of a good fortune, must be in want of a wife.',
    bookTitle: 'Pride and Prejudice',
    author: 'Jane Austen',
    genre: 'Literary classic',
  },
  {
    id: 'curated-11',
    text: 'Between stimulus and response there is a space. In that space is our power to choose our response.',
    bookTitle: "Man's Search for Meaning",
    author: 'Viktor E. Frankl',
    genre: 'Psychology & memoir',
  },
  {
    id: 'curated-12',
    text: 'How we spend our days is, of course, how we spend our lives.',
    bookTitle: 'The Writing Life',
    author: 'Annie Dillard',
    genre: 'Essays & craft',
  },
  {
    id: 'curated-13',
    text: 'We tell ourselves stories in order to live.',
    bookTitle: 'The White Album',
    author: 'Joan Didion',
    genre: 'Essays',
  },
  {
    id: 'curated-14',
    text: 'We are such stuff as dreams are made on, and our little life is rounded with a sleep.',
    bookTitle: 'The Tempest',
    author: 'William Shakespeare',
    genre: 'Classic drama',
  },
];
