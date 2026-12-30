import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Book, Quote } from '../types';
import {
  normalizeBookStatus,
  getRandomCoverGradient,
  type BookmarkedYearPref,
} from './storage';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const SUPABASE_PUBLISHABLE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;

export function isSupabaseConfigured(): boolean {
  return Boolean(SUPABASE_URL && SUPABASE_PUBLISHABLE_KEY);
}

export function createClerkSupabaseClient(
  getToken: () => Promise<string | null>
): SupabaseClient | null {
  if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY) return null;
  return createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    accessToken: async () => (await getToken()) ?? null,
  });
}

// ---- Row types ----
interface BookRow {
  user_id: string;
  id: string;
  title: string;
  author: string;
  cover_color: string;
  cover_url: string | null;
  status: string;
  start_date: string | null;
  end_date: string | null;
  rating: number | null;
  thoughts: string | null;
  current_page: number | null;
  total_pages: number | null;
  genres: string[] | null;
  created_at: number;
}

interface QuoteRow {
  user_id: string;
  id: string;
  book_id: string;
  text: string;
  chapter: string | null;
  page: string | null;
  notes: string | null;
  tags: string[] | null;
  is_favorite: boolean;
  created_at: number;
}

interface ReadingGoalRow {
  user_id: string;
  year: number;
  target: number;
}

export interface UserPreferencesData {
  showDiscoveryQuotes: boolean;
  onboarded: boolean;
  libraryTipDismissed: boolean;
  bookmarkedPrefs: Record<string, BookmarkedYearPref>;
  dailyPages: Record<string, number>;
}

interface UserPreferencesRow {
  user_id: string;
  show_discovery_quotes: boolean;
  onboarded: boolean;
  library_tip_dismissed: boolean;
  bookmarked_prefs: Record<string, BookmarkedYearPref> | null;
  daily_pages: Record<string, number> | null;
}

export interface CloudUserSnapshot {
  books: Book[];
  quotes: Quote[];
  goals: Record<string, number>;
  preferences: UserPreferencesData | null;
}

function rowToBook(row: BookRow): Book {
  return {
    id: row.id,
    title: row.title,
    author: row.author,
    coverColor: row.cover_color || getRandomCoverGradient(),
    coverUrl: row.cover_url ?? undefined,
    status: normalizeBookStatus(row.status),
    startDate: row.start_date ?? undefined,
    endDate: row.end_date ?? undefined,
    rating: row.rating ?? undefined,
    thoughts: row.thoughts ?? undefined,
    currentPage: row.current_page ?? undefined,
    totalPages: row.total_pages ?? undefined,
    genres: row.genres && row.genres.length > 0 ? row.genres : undefined,
    createdAt: Number(row.created_at) || Date.now(),
  };
}

function bookToRow(userId: string, book: Book): BookRow {
  return {
    user_id: userId,
    id: book.id,
    title: book.title,
    author: book.author,
    cover_color: book.coverColor,
    cover_url: book.coverUrl ?? null,
    status: book.status,
    start_date: book.startDate ?? null,
    end_date: book.endDate ?? null,
    rating: book.rating !== undefined ? book.rating : null,
    thoughts: book.thoughts ?? null,
    current_page: book.currentPage !== undefined ? book.currentPage : null,
    total_pages: book.totalPages !== undefined ? book.totalPages : null,
    genres: book.genres ?? [],
    created_at: book.createdAt,
  };
}

function rowToQuote(row: QuoteRow): Quote {
  return {
    id: row.id,
    bookId: row.book_id,
    text: row.text,
    chapter: row.chapter ?? undefined,
    page: row.page ?? undefined,
    notes: row.notes ?? undefined,
    tags: Array.isArray(row.tags) ? row.tags : [],
    isFavorite: Boolean(row.is_favorite),
    createdAt: Number(row.created_at) || Date.now(),
  };
}

function quoteToRow(userId: string, quote: Quote): QuoteRow {
  return {
    user_id: userId,
    id: quote.id,
    book_id: quote.bookId,
    text: quote.text,
    chapter: quote.chapter ?? null,
    page: quote.page ?? null,
    notes: quote.notes ?? null,
    tags: quote.tags ?? [],
    is_favorite: Boolean(quote.isFavorite),
    created_at: quote.createdAt,
  };
}

export async function fetchCloudSnapshot(
  client: SupabaseClient,
  userId: string
): Promise<CloudUserSnapshot> {
  const [booksRes, quotesRes, goalsRes, prefsRes] = await Promise.all([
    client
      .from('books')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false }),
    client
      .from('quotes')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false }),
    client
      .from('reading_goals')
      .select('*')
      .eq('user_id', userId),
    client
      .from('user_preferences')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle(),
  ]);

  if (booksRes.error) throw booksRes.error;
  if (quotesRes.error) throw quotesRes.error;
  if (goalsRes.error) throw goalsRes.error;
  if (prefsRes.error) throw prefsRes.error;

  const goals: Record<string, number> = {};
  for (const g of (goalsRes.data || []) as ReadingGoalRow[]) {
    goals[String(g.year)] = g.target;
  }

  const rawPrefs = prefsRes.data as UserPreferencesRow | null;
  const preferences: UserPreferencesData | null = rawPrefs
    ? {
        showDiscoveryQuotes: Boolean(rawPrefs.show_discovery_quotes),
        onboarded: Boolean(rawPrefs.onboarded),
        libraryTipDismissed: Boolean(rawPrefs.library_tip_dismissed),
        bookmarkedPrefs: rawPrefs.bookmarked_prefs || {},
        dailyPages: rawPrefs.daily_pages || {},
      }
    : null;

  return {
    books: ((booksRes.data || []) as BookRow[]).map(rowToBook),
    quotes: ((quotesRes.data || []) as QuoteRow[]).map(rowToQuote),
    goals,
    preferences,
  };
}

export async function upsertCloudBooks(
  client: SupabaseClient,
  userId: string,
  books: Book[]
): Promise<void> {
  if (books.length === 0) return;
  const rows = books.map(b => bookToRow(userId, b));
  const { error } = await client
    .from('books')
    .upsert(rows, { onConflict: 'user_id,id' });
  if (error) throw error;
}

export async function deleteCloudBook(
  client: SupabaseClient,
  userId: string,
  bookId: string
): Promise<void> {
  const { error } = await client
    .from('books')
    .delete()
    .eq('user_id', userId)
    .eq('id', bookId);
  if (error) throw error;
}

export async function upsertCloudQuotes(
  client: SupabaseClient,
  userId: string,
  quotes: Quote[]
): Promise<void> {
  if (quotes.length === 0) return;
  const rows = quotes.map(q => quoteToRow(userId, q));
  const { error } = await client
    .from('quotes')
    .upsert(rows, { onConflict: 'user_id,id' });
  if (error) throw error;
}

export async function deleteCloudQuote(
  client: SupabaseClient,
  userId: string,
  quoteId: string
): Promise<void> {
  const { error } = await client
    .from('quotes')
    .delete()
    .eq('user_id', userId)
    .eq('id', quoteId);
  if (error) throw error;
}

export async function upsertCloudGoals(
  client: SupabaseClient,
  userId: string,
  goals: Record<string, number>
): Promise<void> {
  const rows: ReadingGoalRow[] = Object.entries(goals)
    .filter(([yearStr, target]) => /^\d{4}$/.test(yearStr) && target >= 1 && target <= 500)
    .map(([yearStr, target]) => ({
      user_id: userId,
      year: Number(yearStr),
      target: Math.round(target),
    }));
  if (rows.length === 0) return;
  const { error } = await client
    .from('reading_goals')
    .upsert(rows, { onConflict: 'user_id,year' });
  if (error) throw error;
}

export async function upsertCloudPreferences(
  client: SupabaseClient,
  userId: string,
  prefs: Partial<UserPreferencesData>
): Promise<void> {
  const payload: Record<string, unknown> = { user_id: userId };
  if (prefs.showDiscoveryQuotes !== undefined) payload.show_discovery_quotes = prefs.showDiscoveryQuotes;
  if (prefs.onboarded !== undefined) payload.onboarded = prefs.onboarded;
  if (prefs.libraryTipDismissed !== undefined) payload.library_tip_dismissed = prefs.libraryTipDismissed;
  if (prefs.bookmarkedPrefs !== undefined) payload.bookmarked_prefs = prefs.bookmarkedPrefs;
  if (prefs.dailyPages !== undefined) payload.daily_pages = prefs.dailyPages;

  const { error } = await client
    .from('user_preferences')
    .upsert(payload, { onConflict: 'user_id' });
  if (error) throw error;
}

export async function replaceCloudLibrary(
  client: SupabaseClient,
  userId: string,
  payload: {
    books: Book[];
    quotes: Quote[];
    goals: Record<string, number>;
    preferences?: Partial<UserPreferencesData>;
  }
): Promise<void> {
  // Delete existing books (cascades quotes) and goals before upserting replacement
  const { error: delBooksErr } = await client.from('books').delete().eq('user_id', userId);
  if (delBooksErr) throw delBooksErr;

  const { error: delGoalsErr } = await client.from('reading_goals').delete().eq('user_id', userId);
  if (delGoalsErr) throw delGoalsErr;

  await upsertCloudBooks(client, userId, payload.books);
  const validBookIds = new Set(payload.books.map(b => b.id));
  const validQuotes = payload.quotes.filter(q => validBookIds.has(q.bookId));
  await upsertCloudQuotes(client, userId, validQuotes);
  await upsertCloudGoals(client, userId, payload.goals);
  if (payload.preferences) {
    await upsertCloudPreferences(client, userId, payload.preferences);
  }
}

function normalizeBookKey(title: string, author: string): string {
  return `${title.trim().toLowerCase()}::${author.trim().toLowerCase()}`;
}

/**
 * Merges local guest books & quotes into an existing cloud snapshot without
 * duplicating books that match by normalized title + author.
 */
export function mergeGuestIntoCloud(
  cloud: CloudUserSnapshot,
  guest: {
    books: Book[];
    quotes: Quote[];
    goals: Record<string, number>;
    dailyPages: Record<string, number>;
    bookmarkedPrefs: Record<string, BookmarkedYearPref>;
  }
): {
  booksToUpsert: Book[];
  quotesToUpsert: Quote[];
  mergedGoals: Record<string, number>;
  mergedDailyPages: Record<string, number>;
  mergedBookmarkedPrefs: Record<string, BookmarkedYearPref>;
  addedBookCount: number;
  addedQuoteCount: number;
} {
  const cloudKeyToId = new Map<string, string>();
  const cloudBookIds = new Set<string>();
  for (const b of cloud.books) {
    cloudKeyToId.set(normalizeBookKey(b.title, b.author), b.id);
    cloudBookIds.add(b.id);
  }

  const bookIdRemap = new Map<string, string>();
  const booksToUpsert: Book[] = [];

  for (const gb of guest.books) {
    const key = normalizeBookKey(gb.title, gb.author);
    const existingCloudId = cloudKeyToId.get(key);
    if (existingCloudId) {
      bookIdRemap.set(gb.id, existingCloudId);
    } else {
      const targetId = cloudBookIds.has(gb.id) ? `${gb.id}-guest` : gb.id;
      bookIdRemap.set(gb.id, targetId);
      cloudBookIds.add(targetId);
      cloudKeyToId.set(key, targetId);
      booksToUpsert.push(targetId === gb.id ? gb : { ...gb, id: targetId });
    }
  }

  const cloudQuoteFingerprints = new Set(
    cloud.quotes.map(q => `${q.bookId}::${q.text.trim().toLowerCase()}`)
  );
  const cloudQuoteIds = new Set(cloud.quotes.map(q => q.id));
  const quotesToUpsert: Quote[] = [];

  for (const gq of guest.quotes) {
    const mappedBookId = bookIdRemap.get(gq.bookId);
    if (!mappedBookId) continue;
    const fp = `${mappedBookId}::${gq.text.trim().toLowerCase()}`;
    if (cloudQuoteFingerprints.has(fp)) continue;
    cloudQuoteFingerprints.add(fp);

    const targetId = cloudQuoteIds.has(gq.id) ? `${gq.id}-guest` : gq.id;
    cloudQuoteIds.add(targetId);
    quotesToUpsert.push({ ...gq, id: targetId, bookId: mappedBookId });
  }

  const mergedGoals: Record<string, number> = { ...guest.goals, ...cloud.goals };
  const mergedDailyPages: Record<string, number> = { ...(cloud.preferences?.dailyPages || {}) };
  for (const [dateKey, count] of Object.entries(guest.dailyPages)) {
    mergedDailyPages[dateKey] = Math.max(mergedDailyPages[dateKey] || 0, count);
  }
  const mergedBookmarkedPrefs: Record<string, BookmarkedYearPref> = {
    ...guest.bookmarkedPrefs,
    ...(cloud.preferences?.bookmarkedPrefs || {}),
  };

  return {
    booksToUpsert,
    quotesToUpsert,
    mergedGoals,
    mergedDailyPages,
    mergedBookmarkedPrefs,
    addedBookCount: booksToUpsert.length,
    addedQuoteCount: quotesToUpsert.length,
  };
}
