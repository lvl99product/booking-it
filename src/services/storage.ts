import type { Book, BookStatus, Quote } from '../types';
import { formatBookTitle, formatAuthorName } from './coverService';

const STORAGE_KEYS = {
  BOOKS: 'deez_books_books',
  QUOTES: 'deez_books_quotes',
  DAILY_PAGES: 'deez_books_daily_pages',
  YEARLY_GOAL: 'deez_books_yearly_goal',
  DISCOVERY_QUOTES: 'deez_books_discovery_quotes',
  ONBOARDED: 'deez_books_onboarded',
  LIBRARY_TIP_DISMISSED: 'deez_books_library_tip_dismissed',
};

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
    const raw = localStorage.getItem(STORAGE_KEYS.BOOKS);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw) as Array<Omit<Book, 'status'> & { status?: unknown }>;
    return parsed.map(book => ({
      ...book,
      status: normalizeBookStatus(book.status),
    }));
  },

  saveBooks(books: Book[]): void {
    localStorage.setItem(STORAGE_KEYS.BOOKS, JSON.stringify(books));
  },

  getQuotes(): Quote[] {
    const raw = localStorage.getItem(STORAGE_KEYS.QUOTES);
    if (!raw) {
      return [];
    }
    return JSON.parse(raw);
  },

  saveQuotes(quotes: Quote[]): void {
    localStorage.setItem(STORAGE_KEYS.QUOTES, JSON.stringify(quotes));
  },

  getDailyPages(): Record<string, number> {
    const raw = localStorage.getItem(STORAGE_KEYS.DAILY_PAGES);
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

  saveDailyPages(dailyPages: Record<string, number>): void {
    localStorage.setItem(STORAGE_KEYS.DAILY_PAGES, JSON.stringify(dailyPages));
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
    const raw = localStorage.getItem(`${STORAGE_KEYS.YEARLY_GOAL}_${year}`);
    if (!raw) {
      return 12;
    }
    return parseInt(raw, 10);
  },

  saveGoal(year: number, target: number): void {
    localStorage.setItem(`${STORAGE_KEYS.YEARLY_GOAL}_${year}`, target.toString());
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

  exportData(): string {
    const data = {
      books: this.getBooks(),
      quotes: this.getQuotes(),
      dailyPages: this.getDailyPages(),
      version: '1.0',
      exportedAt: Date.now(),
    };
    return JSON.stringify(data, null, 2);
  },

  importData(jsonString: string): boolean {
    try {
      const data = JSON.parse(jsonString);
      if (Array.isArray(data.books) && Array.isArray(data.quotes)) {
        const sanitizedBooks = data.books
          .filter((b: unknown): b is Book => Boolean(b && typeof b === 'object' && 'id' in b && 'title' in b && 'author' in b))
          .map((b: Book) => ({
            ...b,
            status: normalizeBookStatus(b.status),
            coverUrl: typeof b.coverUrl === 'string' && /^https:\/\//i.test(b.coverUrl) ? b.coverUrl : undefined,
            currentPage: typeof b.currentPage === 'number' && Number.isFinite(b.currentPage) && b.currentPage >= 0 ? b.currentPage : undefined,
            totalPages: typeof b.totalPages === 'number' && Number.isFinite(b.totalPages) && b.totalPages > 0 ? b.totalPages : undefined,
            genres: Array.isArray(b.genres) ? b.genres.filter((g): g is string => typeof g === 'string' && g.trim().length > 0).slice(0, 5) : undefined,
          }));
        const sanitizedQuotes = data.quotes.filter(
          (q: unknown): q is Quote => Boolean(q && typeof q === 'object' && 'id' in q && 'bookId' in q && 'text' in q)
        );
        this.saveBooks(sanitizedBooks);
        this.saveQuotes(sanitizedQuotes);
        if (data.dailyPages && typeof data.dailyPages === 'object' && !Array.isArray(data.dailyPages)) {
          const cleanPages: Record<string, number> = {};
          for (const [dateKey, val] of Object.entries(data.dailyPages as Record<string, unknown>)) {
            if (/^\d{4}-\d{2}-\d{2}$/.test(dateKey) && typeof val === 'number' && Number.isFinite(val) && val > 0) {
              cleanPages[dateKey] = Math.round(val);
            }
          }
          this.saveDailyPages(cleanPages);
        }
        return true;
      }
      return false;
    } catch (e) {
      console.error('Failed to import data', e);
      return false;
    }
  },

  getDiscoveryQuotesEnabled(): boolean {
    const raw = localStorage.getItem(STORAGE_KEYS.DISCOVERY_QUOTES);
    if (raw === null) return false;
    return raw === 'true';
  },

  setDiscoveryQuotesEnabled(enabled: boolean): void {
    localStorage.setItem(STORAGE_KEYS.DISCOVERY_QUOTES, String(enabled));
  },

  hasCompletedOnboarding(): boolean {
    return localStorage.getItem(STORAGE_KEYS.ONBOARDED) === 'true';
  },

  setOnboardingCompleted(completed: boolean): void {
    localStorage.setItem(STORAGE_KEYS.ONBOARDED, String(completed));
  },

  isLibraryTipDismissed(): boolean {
    return localStorage.getItem(STORAGE_KEYS.LIBRARY_TIP_DISMISSED) === 'true';
  },

  setLibraryTipDismissed(dismissed: boolean): void {
    localStorage.setItem(STORAGE_KEYS.LIBRARY_TIP_DISMISSED, String(dismissed));
  },

  resetToStarter(): void {
    const year = new Date().getFullYear();
    localStorage.setItem(STORAGE_KEYS.BOOKS, JSON.stringify([]));
    localStorage.setItem(STORAGE_KEYS.QUOTES, JSON.stringify([]));
    this.saveDailyPages({});
    localStorage.setItem(`${STORAGE_KEYS.YEARLY_GOAL}_${year}`, '12');
    this.setOnboardingCompleted(false);
    this.setLibraryTipDismissed(false);
  },

  resetToTestData(): void {
    const year = new Date().getFullYear();
    this.saveBooks(buildDefaultBooks());
    this.saveQuotes(DEFAULT_QUOTES);
    this.saveDailyPages(buildDefaultDailyPages());
    localStorage.setItem(`${STORAGE_KEYS.YEARLY_GOAL}_${year}`, '12');
    this.setOnboardingCompleted(true);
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
