import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useAuth } from '@clerk/react';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Book, BookStatus, Quote } from '../types';
import {
  storageService,
  getLocalDateString,
  getRandomCoverGradient,
  normalizeBookStatus,
  type BookmarkedYearPref,
} from '../services/storage';
import { fetchBookMetadata, formatBookTitle, formatAuthorName } from '../services/coverService';
import {
  createClerkSupabaseClient,
  isSupabaseConfigured,
  fetchCloudSnapshot,
  upsertCloudBooks,
  deleteCloudBook,
  upsertCloudQuotes,
  deleteCloudQuote,
  upsertCloudGoals,
  upsertCloudPreferences,
  replaceCloudLibrary,
  mergeGuestIntoCloud,
  type CloudUserSnapshot,
} from '../services/supabaseStorage';
import { IS_CLERK_CONFIGURED } from '../config/env';
import {
  AppContext,
  type ToastMessage,
  type ConfirmOptions,
  type PendingGuestMigration,
} from './appContextInstance';

interface AuthBridgeState {
  isLoaded: boolean;
  isSignedIn: boolean;
  userId: string | null;
  getToken: () => Promise<string | null>;
}

function AppProviderCore({
  auth,
  children,
}: {
  auth: AuthBridgeState;
  children: React.ReactNode;
}) {
  const currentYear = new Date().getFullYear();
  const isCloudMode = Boolean(auth.isSignedIn && auth.userId && isSupabaseConfigured());

  const [hasEnteredGuestMode, setHasEnteredGuestMode] = useState<boolean>(
    () => storageService.hasEnteredGuestMode() || storageService.hasLocalLibraryData()
  );
  const [books, setBooks] = useState<Book[]>(() => (isCloudMode ? [] : storageService.getBooks()));
  const [quotes, setQuotes] = useState<Quote[]>(() => (isCloudMode ? [] : storageService.getQuotes()));
  const [dailyPages, setDailyPages] = useState<Record<string, number>>(() =>
    isCloudMode ? {} : storageService.getDailyPages()
  );
  const [goalsMap, setGoalsMap] = useState<Record<string, number>>(() => {
    if (isCloudMode) return { [String(currentYear)]: 12 };
    const all = storageService.getAllGoals();
    if (!all[String(currentYear)]) {
      all[String(currentYear)] = storageService.getGoal(currentYear);
    }
    return all;
  });
  const [bookmarkedPrefs, setBookmarkedPrefs] = useState<Record<string, BookmarkedYearPref>>(() =>
    isCloudMode ? {} : storageService.getAllBookmarkedPrefs()
  );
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
  const [isSyncingCloud, setIsSyncingCloud] = useState<boolean>(false);
  const [pendingGuestMigration, setPendingGuestMigration] = useState<PendingGuestMigration | null>(
    null
  );

  const booksRef = useRef<Book[]>(books);
  const quotesRef = useRef<Quote[]>(quotes);
  const dailyPagesRef = useRef<Record<string, number>>(dailyPages);
  const goalsMapRef = useRef<Record<string, number>>(goalsMap);
  const bookmarkedPrefsRef = useRef<Record<string, BookmarkedYearPref>>(bookmarkedPrefs);
  const attemptedMetadataIdsRef = useRef<Set<string>>(new Set());
  const supabaseClientRef = useRef<SupabaseClient | null>(null);
  const pendingCloudSnapshotRef = useRef<CloudUserSnapshot | null>(null);
  const getTokenRef = useRef(auth.getToken);

  booksRef.current = books;
  quotesRef.current = quotes;
  dailyPagesRef.current = dailyPages;
  goalsMapRef.current = goalsMap;
  bookmarkedPrefsRef.current = bookmarkedPrefs;
  getTokenRef.current = auth.getToken;

  const yearlyGoal = goalsMap[String(currentYear)] ?? 12;

  const getSupabaseClient = useCallback((): SupabaseClient | null => {
    if (!isSupabaseConfigured()) return null;
    if (!supabaseClientRef.current) {
      supabaseClientRef.current = createClerkSupabaseClient(() => getTokenRef.current());
    }
    return supabaseClientRef.current;
  }, []);

  const showToast = useCallback((text: string, type: 'success' | 'error' = 'success') => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    setToasts(prev => [...prev, { id, text, type }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 3200);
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

  const persistBookUpdate = useCallback(
    (updated: Book) => {
      if (isCloudMode && auth.userId) {
        const client = getSupabaseClient();
        if (client) {
          upsertCloudBooks(client, auth.userId, [updated]).catch(err => {
            console.error('[cloud] Failed to save book:', err);
            showToast('Could not sync book to cloud', 'error');
          });
        }
      } else {
        storageService.updateBook(updated);
      }
    },
    [isCloudMode, auth.userId, getSupabaseClient, showToast]
  );

  const backfillMissingMetadata = useCallback(
    async (targetBooks: Book[]) => {
      for (const b of targetBooks) {
        const formattedTitle = formatBookTitle(b.title);
        const formattedAuthor = formatAuthorName(b.author);
        const needsCaseFix = formattedTitle !== b.title || formattedAuthor !== b.author;

        if (needsCaseFix) {
          const current = booksRef.current.find(item => item.id === b.id);
          if (current) {
            const fixed: Book = {
              ...current,
              title: formatBookTitle(current.title),
              author: formatAuthorName(current.author),
            };
            setBooks(prev => prev.map(item => (item.id === fixed.id ? fixed : item)));
            persistBookUpdate(fixed);
          }
        }

        if ((b.coverUrl && b.totalPages && b.genres && !needsCaseFix) || attemptedMetadataIdsRef.current.has(b.id)) {
          continue;
        }
        attemptedMetadataIdsRef.current.add(b.id);
        const { coverUrl, totalPages, canonicalTitle, canonicalAuthor, genres } =
          await fetchBookMetadata(b.title, b.author);

        if (coverUrl || totalPages || canonicalTitle || canonicalAuthor || genres) {
          const latest = booksRef.current.find(item => item.id === b.id);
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
              const enriched: Book = {
                ...latest,
                title: nextTitle,
                author: nextAuthor,
                coverUrl: nextCover,
                totalPages: nextPages,
                genres: nextGenres,
              };
              setBooks(prev => prev.map(item => (item.id === enriched.id ? enriched : item)));
              persistBookUpdate(enriched);
            }
          }
        }
      }
    },
    [persistBookUpdate]
  );

  // Hydrate either Guest Mode (localStorage) or Cloud Mode (Supabase) when auth state resolves
  useEffect(() => {
    if (!auth.isLoaded) return;

    // Guest / signed-out mode
    if (!auth.isSignedIn || !auth.userId || !isSupabaseConfigured()) {
      pendingCloudSnapshotRef.current = null;
      setPendingGuestMigration(null);
      setIsSyncingCloud(false);

      const localBooks = storageService.getBooks();
      const localQuotes = storageService.getQuotes();
      const localDailyPages = storageService.getDailyPages();
      const localGoals = storageService.getAllGoals();
      if (!localGoals[String(currentYear)]) {
        localGoals[String(currentYear)] = storageService.getGoal(currentYear);
      }
      const localPrefs = storageService.getAllBookmarkedPrefs();

      setBooks(localBooks);
      setQuotes(localQuotes);
      setDailyPages(localDailyPages);
      setGoalsMap(localGoals);
      setBookmarkedPrefs(localPrefs);
      setShowDiscoveryQuotes(storageService.getDiscoveryQuotesEnabled());
      setLibraryTipDismissed(storageService.isLibraryTipDismissed());

      const enteredGuest = storageService.hasEnteredGuestMode() || localBooks.length > 0 || localQuotes.length > 0;
      setHasEnteredGuestMode(enteredGuest);

      if (enteredGuest && !storageService.hasCompletedOnboarding() && localBooks.length === 0) {
        setShowOnboarding(true);
      } else {
        setShowOnboarding(false);
      }

      if (localBooks.length > 0) {
        backfillMissingMetadata(localBooks);
      }
      return;
    }

    // Cloud mode (signed in with Clerk + Supabase configured)
    let cancelled = false;
    const userId = auth.userId;

    const loadCloud = async () => {
      setIsSyncingCloud(true);
      attemptedMetadataIdsRef.current.clear();

      try {
        const client = getSupabaseClient();
        if (!client) return;

        const snapshot = await fetchCloudSnapshot(client, userId);
        if (cancelled) return;

        const guestBooks = storageService.getBooks();
        const guestQuotes = storageService.getQuotes();
        const hasGuestData = guestBooks.length > 0 || guestQuotes.length > 0;

        // Case A: Cloud account is empty and browser has guest books -> auto-migrate seamlessly
        if (hasGuestData && snapshot.books.length === 0 && snapshot.quotes.length === 0) {
          const guestGoals = storageService.getAllGoals();
          if (!guestGoals[String(currentYear)]) {
            guestGoals[String(currentYear)] = storageService.getGoal(currentYear);
          }
          const guestDailyPages = storageService.getDailyPages();
          const guestBookmarked = storageService.getAllBookmarkedPrefs();
          const discoveryEnabled = storageService.getDiscoveryQuotesEnabled();
          const tipDismissed = storageService.isLibraryTipDismissed();

          await upsertCloudBooks(client, userId, guestBooks);
          const validBookIds = new Set(guestBooks.map(b => b.id));
          const validQuotes = guestQuotes.filter(q => validBookIds.has(q.bookId));
          await upsertCloudQuotes(client, userId, validQuotes);
          await upsertCloudGoals(client, userId, guestGoals);
          await upsertCloudPreferences(client, userId, {
            showDiscoveryQuotes: discoveryEnabled,
            onboarded: true,
            libraryTipDismissed: tipDismissed,
            bookmarkedPrefs: guestBookmarked,
            dailyPages: guestDailyPages,
          });

          if (cancelled) return;

          storageService.clearGuestLibraryData();
          setBooks(guestBooks);
          setQuotes(validQuotes);
          setDailyPages(guestDailyPages);
          setGoalsMap(guestGoals);
          setBookmarkedPrefs(guestBookmarked);
          setShowDiscoveryQuotes(discoveryEnabled);
          setLibraryTipDismissed(tipDismissed);
          setShowOnboarding(false);

          const quoteSuffix =
            validQuotes.length > 0
              ? ` & ${validQuotes.length} ${validQuotes.length === 1 ? 'highlight' : 'highlights'}`
              : '';
          showToast(
            `Synced ${guestBooks.length} ${guestBooks.length === 1 ? 'book' : 'books'}${quoteSuffix} to your account`
          );
          backfillMissingMetadata(guestBooks);
          return;
        }

        // Apply cloud state
        const nextGoals = { [String(currentYear)]: 12, ...snapshot.goals };
        setBooks(snapshot.books);
        setQuotes(snapshot.quotes);
        setGoalsMap(nextGoals);
        setDailyPages(snapshot.preferences?.dailyPages || {});
        setBookmarkedPrefs(snapshot.preferences?.bookmarkedPrefs || {});
        setShowDiscoveryQuotes(snapshot.preferences?.showDiscoveryQuotes ?? false);
        setLibraryTipDismissed(snapshot.preferences?.libraryTipDismissed ?? false);

        // Case B: Cloud account already has books AND browser also has guest books -> ask user
        if (hasGuestData) {
          pendingCloudSnapshotRef.current = snapshot;
          setPendingGuestMigration({
            guestBooksCount: guestBooks.length,
            guestQuotesCount: guestQuotes.length,
            cloudBooksCount: snapshot.books.length,
          });
          setShowOnboarding(false);
        } else {
          const isNewCloudUser = snapshot.books.length === 0 && !snapshot.preferences?.onboarded;
          setShowOnboarding(isNewCloudUser);
        }

        if (snapshot.books.length > 0) {
          backfillMissingMetadata(snapshot.books);
        }
      } catch (err) {
        console.error('[cloud] Failed to load cloud library:', err);
        if (!cancelled) {
          showToast('Could not sync your library right now — try refreshing in a moment', 'error');
        }
      } finally {
        if (!cancelled) {
          setIsSyncingCloud(false);
        }
      }
    };

    loadCloud();
    return () => {
      cancelled = true;
    };
  }, [auth.isLoaded, auth.isSignedIn, auth.userId, currentYear, getSupabaseClient, showToast, backfillMissingMetadata]);

  const enterGuestMode = useCallback(() => {
    storageService.setEnteredGuestMode(true);
    setHasEnteredGuestMode(true);
    if (!storageService.hasCompletedOnboarding() && booksRef.current.length === 0) {
      setShowOnboarding(true);
    }
  }, []);

  const triggerDownloadBackup = useCallback((jsonStr: string, filenamePrefix = 'no_folded_corners_backup') => {
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${filenamePrefix}_${getLocalDateString()}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, []);

  const resolveGuestMigration = useCallback(
    async (choice: 'merge' | 'keep-cloud', downloadBackupFirst = false) => {
      if (!auth.userId) return;
      const client = getSupabaseClient();
      const snapshot = pendingCloudSnapshotRef.current;

      if (downloadBackupFirst) {
        const guestBackup = storageService.exportData();
        triggerDownloadBackup(guestBackup, 'no_folded_corners_guest_backup');
      }

      if (choice === 'merge' && client && snapshot) {
        try {
          const guestBooks = storageService.getBooks();
          const guestQuotes = storageService.getQuotes();
          const guestGoals = storageService.getAllGoals();
          const guestDailyPages = storageService.getDailyPages();
          const guestBookmarked = storageService.getAllBookmarkedPrefs();

          const merged = mergeGuestIntoCloud(snapshot, {
            books: guestBooks,
            quotes: guestQuotes,
            goals: guestGoals,
            dailyPages: guestDailyPages,
            bookmarkedPrefs: guestBookmarked,
          });

          await upsertCloudBooks(client, auth.userId, merged.booksToUpsert);
          await upsertCloudQuotes(client, auth.userId, merged.quotesToUpsert);
          await upsertCloudGoals(client, auth.userId, merged.mergedGoals);
          await upsertCloudPreferences(client, auth.userId, {
            bookmarkedPrefs: merged.mergedBookmarkedPrefs,
            dailyPages: merged.mergedDailyPages,
            onboarded: true,
          });

          const refreshed = await fetchCloudSnapshot(client, auth.userId);
          setBooks(refreshed.books);
          setQuotes(refreshed.quotes);
          setGoalsMap({ [String(currentYear)]: 12, ...refreshed.goals });
          setDailyPages(refreshed.preferences?.dailyPages || {});
          setBookmarkedPrefs(refreshed.preferences?.bookmarkedPrefs || {});

          storageService.clearGuestLibraryData();
          pendingCloudSnapshotRef.current = null;
          setPendingGuestMigration(null);

          showToast(
            merged.addedBookCount > 0 || merged.addedQuoteCount > 0
              ? `Merged ${merged.addedBookCount} new ${merged.addedBookCount === 1 ? 'book' : 'books'} & ${merged.addedQuoteCount} ${merged.addedQuoteCount === 1 ? 'highlight' : 'highlights'}`
              : 'Library is already up to date'
          );
          return;
        } catch (err) {
          console.error('[cloud] Guest merge failed:', err);
          showToast('Could not merge right now — your local books are still safe', 'error');
          return;
        }
      }

      // keep-cloud
      storageService.clearGuestLibraryData();
      pendingCloudSnapshotRef.current = null;
      setPendingGuestMigration(null);
      showToast(downloadBackupFirst ? 'Backup saved — switched to your cloud library' : 'Using your cloud library');
    },
    [auth.userId, currentYear, getSupabaseClient, showToast, triggerDownloadBackup]
  );

  const addBook = useCallback(
    (
      title: string,
      author: string,
      status: BookStatus,
      initialMeta?: { coverUrl?: string; totalPages?: number; endDate?: string; genres?: string[] }
    ): Book => {
      const hiResCover = initialMeta?.coverUrl?.replace(/-M\.jpg(\?default=false)?$/, '-L.jpg?default=false');
      const today = getLocalDateString();

      let book: Book;
      if (isCloudMode && auth.userId) {
        book = {
          id: `book-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          title: formatBookTitle(title),
          author: formatAuthorName(author),
          coverColor: getRandomCoverGradient(),
          coverUrl: hiResCover,
          totalPages: initialMeta?.totalPages,
          genres: initialMeta?.genres,
          createdAt: Date.now(),
          status: normalizeBookStatus(status),
          startDate: status === 'reading' ? today : undefined,
          endDate: status === 'completed' ? (initialMeta?.endDate || today) : undefined,
        };
        setBooks(prev => [book, ...prev]);

        const client = getSupabaseClient();
        if (client) {
          upsertCloudBooks(client, auth.userId, [book]).catch(err => {
            console.error('[cloud] Failed to add book:', err);
            showToast('Could not save book to cloud', 'error');
          });
          upsertCloudPreferences(client, auth.userId, { onboarded: true }).catch(() => {});
        }
      } else {
        book = storageService.addBook(title, author, status, {
          coverUrl: hiResCover,
          totalPages: initialMeta?.totalPages,
          endDate: initialMeta?.endDate,
          genres: initialMeta?.genres,
        });
        storageService.setOnboardingCompleted(true);
        storageService.setEnteredGuestMode(true);
        setHasEnteredGuestMode(true);
        setBooks(storageService.getBooks());
      }

      attemptedMetadataIdsRef.current.add(book.id);
      if (!hiResCover || !initialMeta?.totalPages || !initialMeta?.genres?.length) {
        fetchBookMetadata(title, author).then(
          ({ coverUrl, totalPages, canonicalTitle, canonicalAuthor, genres }) => {
            if (coverUrl || totalPages || canonicalTitle || canonicalAuthor || genres) {
              const latest = booksRef.current.find(item => item.id === book.id);
              if (latest) {
                const enriched: Book = {
                  ...latest,
                  title: canonicalTitle || latest.title,
                  author: canonicalAuthor || latest.author,
                  coverUrl: latest.coverUrl || coverUrl,
                  totalPages: latest.totalPages || totalPages,
                  genres: latest.genres?.length ? latest.genres : genres,
                };
                setBooks(prev => prev.map(item => (item.id === enriched.id ? enriched : item)));
                persistBookUpdate(enriched);
              }
            }
          }
        );
      }

      return book;
    },
    [isCloudMode, auth.userId, getSupabaseClient, showToast, persistBookUpdate]
  );

  const updateBook = useCallback(
    (book: Book) => {
      const normalized: Book = { ...book, status: normalizeBookStatus(book.status) };
      const prev = booksRef.current.find(b => b.id === normalized.id);
      let nextDailyPages: Record<string, number> | null = null;

      if (normalized.currentPage !== undefined) {
        const prevPage = prev?.currentPage ?? 0;
        const delta = normalized.currentPage - prevPage;
        if (delta > 0) {
          const today = getLocalDateString();
          nextDailyPages = {
            ...dailyPagesRef.current,
            [today]: (dailyPagesRef.current[today] || 0) + Math.round(delta),
          };
          setDailyPages(nextDailyPages);
        }
      }

      setBooks(list => list.map(item => (item.id === normalized.id ? normalized : item)));

      if (isCloudMode && auth.userId) {
        const client = getSupabaseClient();
        if (client) {
          upsertCloudBooks(client, auth.userId, [normalized]).catch(err => {
            console.error('[cloud] Failed to update book:', err);
            showToast('Could not sync book changes', 'error');
          });
          if (nextDailyPages) {
            upsertCloudPreferences(client, auth.userId, { dailyPages: nextDailyPages }).catch(() => {});
          }
        }
      } else {
        if (nextDailyPages) {
          storageService.saveDailyPages(nextDailyPages);
        }
        storageService.updateBook(normalized);
      }
    },
    [isCloudMode, auth.userId, getSupabaseClient, showToast]
  );

  const deleteBook = useCallback(
    (bookId: string) => {
      setBooks(prev => prev.filter(b => b.id !== bookId));
      setQuotes(prev => prev.filter(q => q.bookId !== bookId));

      if (isCloudMode && auth.userId) {
        const client = getSupabaseClient();
        if (client) {
          deleteCloudBook(client, auth.userId, bookId).catch(err => {
            console.error('[cloud] Failed to delete book:', err);
            showToast('Could not remove book from cloud', 'error');
          });
        }
      } else {
        storageService.deleteBook(bookId);
      }
    },
    [isCloudMode, auth.userId, getSupabaseClient, showToast]
  );

  const addQuote = useCallback(
    (data: Omit<Quote, 'id' | 'createdAt'>): Quote => {
      if (isCloudMode && auth.userId) {
        const quote: Quote = {
          ...data,
          id: `quote-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          createdAt: Date.now(),
        };
        setQuotes(prev => [quote, ...prev]);

        const client = getSupabaseClient();
        if (client) {
          upsertCloudQuotes(client, auth.userId, [quote]).catch(err => {
            console.error('[cloud] Failed to save highlight:', err);
            showToast('Could not sync highlight to cloud', 'error');
          });
        }
        return quote;
      }

      const quote = storageService.addQuote(data);
      setQuotes(storageService.getQuotes());
      return quote;
    },
    [isCloudMode, auth.userId, getSupabaseClient, showToast]
  );

  const updateQuote = useCallback(
    (quote: Quote) => {
      setQuotes(prev => prev.map(q => (q.id === quote.id ? quote : q)));

      if (isCloudMode && auth.userId) {
        const client = getSupabaseClient();
        if (client) {
          upsertCloudQuotes(client, auth.userId, [quote]).catch(err => {
            console.error('[cloud] Failed to update highlight:', err);
            showToast('Could not sync highlight edits', 'error');
          });
        }
      } else {
        storageService.updateQuote(quote);
      }
    },
    [isCloudMode, auth.userId, getSupabaseClient, showToast]
  );

  const deleteQuote = useCallback(
    (quoteId: string) => {
      setQuotes(prev => prev.filter(q => q.id !== quoteId));

      if (isCloudMode && auth.userId) {
        const client = getSupabaseClient();
        if (client) {
          deleteCloudQuote(client, auth.userId, quoteId).catch(err => {
            console.error('[cloud] Failed to delete highlight:', err);
            showToast('Could not remove highlight from cloud', 'error');
          });
        }
      } else {
        storageService.deleteQuote(quoteId);
      }
    },
    [isCloudMode, auth.userId, getSupabaseClient, showToast]
  );

  const toggleFavorite = useCallback(
    (quoteId: string) => {
      const target = quotesRef.current.find(q => q.id === quoteId);
      if (!target) return;
      const toggled: Quote = { ...target, isFavorite: !target.isFavorite };
      setQuotes(prev => prev.map(q => (q.id === quoteId ? toggled : q)));

      if (isCloudMode && auth.userId) {
        const client = getSupabaseClient();
        if (client) {
          upsertCloudQuotes(client, auth.userId, [toggled]).catch(err => {
            console.error('[cloud] Failed to toggle favorite:', err);
            showToast('Could not sync favorite', 'error');
          });
        }
      } else {
        storageService.toggleFavorite(quoteId);
      }
    },
    [isCloudMode, auth.userId, getSupabaseClient, showToast]
  );

  const saveGoal = useCallback(
    (target: number) => {
      const year = new Date().getFullYear();
      const nextGoals = { ...goalsMapRef.current, [String(year)]: target };
      setGoalsMap(nextGoals);

      if (isCloudMode && auth.userId) {
        const client = getSupabaseClient();
        if (client) {
          upsertCloudGoals(client, auth.userId, { [String(year)]: target }).catch(err => {
            console.error('[cloud] Failed to save goal:', err);
            showToast('Could not sync reading goal', 'error');
          });
        }
      } else {
        storageService.saveGoal(year, target);
      }
    },
    [isCloudMode, auth.userId, getSupabaseClient, showToast]
  );

  const saveBookmarkedPref = useCallback(
    (year: number, pref: BookmarkedYearPref) => {
      const nextPrefs = { ...bookmarkedPrefsRef.current, [String(year)]: pref };
      setBookmarkedPrefs(nextPrefs);

      if (isCloudMode && auth.userId) {
        const client = getSupabaseClient();
        if (client) {
          upsertCloudPreferences(client, auth.userId, { bookmarkedPrefs: nextPrefs }).catch(() => {});
        }
      } else {
        storageService.saveAllBookmarkedPrefs({ [String(year)]: pref });
      }
    },
    [isCloudMode, auth.userId, getSupabaseClient]
  );

  const getBookById = useCallback((id: string) => books.find(b => b.id === id), [books]);
  const getQuotesByBook = useCallback(
    (bookId: string) => quotes.filter(q => q.bookId === bookId),
    [quotes]
  );

  const handleExport = useCallback(() => {
    const dataStr = storageService.exportData({
      books: booksRef.current,
      quotes: quotesRef.current,
      dailyPages: dailyPagesRef.current,
      goals: goalsMapRef.current,
      bookmarkedPrefs: bookmarkedPrefsRef.current,
    });
    triggerDownloadBackup(dataStr);
    showToast('Backup exported');
  }, [showToast, triggerDownloadBackup]);

  const handleImport = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;

      const fileReader = new FileReader();
      fileReader.readAsText(file, 'UTF-8');
      fileReader.onload = async event => {
        const result = event.target?.result as string;
        const parsed = storageService.parseBackupJson(result);
        if (!parsed) {
          showToast('Could not import backup — check that the file is valid JSON', 'error');
          return;
        }

        const mergedGoals = { [String(currentYear)]: 12, ...parsed.goals };
        setBooks(parsed.books);
        setQuotes(parsed.quotes);
        setDailyPages(parsed.dailyPages);
        setGoalsMap(mergedGoals);
        setBookmarkedPrefs(parsed.bookmarkedPrefs);
        setShowOnboarding(false);

        if (isCloudMode && auth.userId) {
          const client = getSupabaseClient();
          if (client) {
            try {
              await replaceCloudLibrary(client, auth.userId, {
                books: parsed.books,
                quotes: parsed.quotes,
                goals: mergedGoals,
                preferences: {
                  onboarded: true,
                  dailyPages: parsed.dailyPages,
                  bookmarkedPrefs: parsed.bookmarkedPrefs,
                },
              });
              showToast('Backup imported and synced to your account');
            } catch (err) {
              console.error('[cloud] Import sync failed:', err);
              showToast('Imported locally, but cloud sync failed', 'error');
            }
          }
        } else {
          storageService.saveBooks(parsed.books);
          storageService.saveQuotes(parsed.quotes);
          storageService.saveDailyPages(parsed.dailyPages);
          storageService.saveAllGoals(mergedGoals);
          storageService.saveAllBookmarkedPrefs(parsed.bookmarkedPrefs);
          storageService.setOnboardingCompleted(true);
          storageService.setEnteredGuestMode(true);
          setHasEnteredGuestMode(true);
          showToast('Backup imported');
        }
      };
    },
    [currentYear, isCloudMode, auth.userId, getSupabaseClient, showToast]
  );

  const toggleDiscoveryQuotes = useCallback(() => {
    setShowDiscoveryQuotes(prev => {
      const next = !prev;
      if (isCloudMode && auth.userId) {
        const client = getSupabaseClient();
        if (client) {
          upsertCloudPreferences(client, auth.userId, { showDiscoveryQuotes: next }).catch(() => {});
        }
      } else {
        storageService.setDiscoveryQuotesEnabled(next);
      }
      showToast(next ? 'Discovery quotes turned on' : 'Discovery quotes turned off');
      return next;
    });
  }, [isCloudMode, auth.userId, getSupabaseClient, showToast]);

  const completeOnboarding = useCallback(() => {
    setShowOnboarding(false);
    if (isCloudMode && auth.userId) {
      const client = getSupabaseClient();
      if (client) {
        upsertCloudPreferences(client, auth.userId, { onboarded: true }).catch(() => {});
      }
    } else {
      storageService.setOnboardingCompleted(true);
      storageService.setEnteredGuestMode(true);
      setHasEnteredGuestMode(true);
    }
  }, [isCloudMode, auth.userId, getSupabaseClient]);

  const openOnboarding = useCallback(() => {
    setShowOnboarding(true);
  }, []);

  const dismissLibraryTip = useCallback(() => {
    setLibraryTipDismissed(true);
    if (isCloudMode && auth.userId) {
      const client = getSupabaseClient();
      if (client) {
        upsertCloudPreferences(client, auth.userId, { libraryTipDismissed: true }).catch(() => {});
      }
    } else {
      storageService.setLibraryTipDismissed(true);
    }
  }, [isCloudMode, auth.userId, getSupabaseClient]);

  const celebrateFinishedBook = useCallback((bookId: string) => {
    setCelebratingBookId(bookId);
  }, []);

  const dismissCelebration = useCallback(() => {
    setCelebratingBookId(null);
  }, []);

  const resetToStarter = useCallback(() => {
    attemptedMetadataIdsRef.current.clear();
    setBooks([]);
    setQuotes([]);
    setDailyPages({});
    setGoalsMap({ [String(currentYear)]: 12 });
    setBookmarkedPrefs({});
    setLibraryTipDismissed(false);
    setCelebratingBookId(null);
    setShowOnboarding(true);

    if (isCloudMode && auth.userId) {
      const client = getSupabaseClient();
      if (client) {
        replaceCloudLibrary(client, auth.userId, {
          books: [],
          quotes: [],
          goals: { [String(currentYear)]: 12 },
          preferences: {
            onboarded: false,
            libraryTipDismissed: false,
            bookmarkedPrefs: {},
            dailyPages: {},
          },
        }).catch(err => {
          console.error('[cloud] Failed to clear library:', err);
          showToast('Could not clear cloud library', 'error');
        });
      }
    } else {
      storageService.resetToStarter();
    }
    showToast('Library cleared');
  }, [currentYear, isCloudMode, auth.userId, getSupabaseClient, showToast]);

  const resetToTestData = useCallback(() => {
    attemptedMetadataIdsRef.current.clear();
    storageService.resetToTestData();
    const loadedBooks = storageService.getBooks();
    const loadedQuotes = storageService.getQuotes();
    const loadedDaily = storageService.getDailyPages();
    const nextGoals = { [String(currentYear)]: 12 };

    setBooks(loadedBooks);
    setQuotes(loadedQuotes);
    setDailyPages(loadedDaily);
    setGoalsMap(nextGoals);
    setShowOnboarding(false);
    setHasEnteredGuestMode(true);

    if (isCloudMode && auth.userId) {
      const client = getSupabaseClient();
      if (client) {
        replaceCloudLibrary(client, auth.userId, {
          books: loadedBooks,
          quotes: loadedQuotes,
          goals: nextGoals,
          preferences: {
            onboarded: true,
            dailyPages: loadedDaily,
          },
        }).catch(err => {
          console.error('[cloud] Failed to load sample library:', err);
          showToast('Could not sync sample library to cloud', 'error');
        });
      }
      storageService.clearGuestLibraryData();
    }

    showToast('Sample library loaded');
    backfillMissingMetadata(loadedBooks);
  }, [currentYear, isCloudMode, auth.userId, getSupabaseClient, showToast, backfillMissingMetadata]);

  return (
    <AppContext.Provider
      value={{
        isAuthLoaded: auth.isLoaded,
        isSignedIn: auth.isSignedIn,
        isSyncingCloud,
        storageMode: isCloudMode ? 'cloud' : 'guest',
        hasEnteredGuestMode,
        enterGuestMode,
        pendingGuestMigration,
        resolveGuestMigration,
        books,
        quotes,
        dailyPages,
        yearlyGoal,
        bookmarkedPrefs,
        toasts,
        showToast,
        dismissToast,
        confirmOptions,
        showConfirm,
        dismissConfirm,
        addBook,
        updateBook,
        deleteBook,
        addQuote,
        updateQuote,
        deleteQuote,
        toggleFavorite,
        saveGoal,
        saveBookmarkedPref,
        getBookById,
        getQuotesByBook,
        handleExport,
        handleImport,
        showDiscoveryQuotes,
        toggleDiscoveryQuotes,
        showOnboarding,
        completeOnboarding,
        openOnboarding,
        libraryTipDismissed,
        dismissLibraryTip,
        celebratingBookId,
        celebrateFinishedBook,
        dismissCelebration,
        resetToStarter,
        resetToTestData,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

function ClerkAuthBridge({ children }: { children: React.ReactNode }) {
  const { isLoaded, isSignedIn, userId, getToken } = useAuth();
  return (
    <AppProviderCore
      auth={{
        isLoaded,
        isSignedIn: Boolean(isSignedIn),
        userId: userId ?? null,
        getToken: () => getToken(),
      }}
    >
      {children}
    </AppProviderCore>
  );
}

const NOOP_AUTH: AuthBridgeState = {
  isLoaded: true,
  isSignedIn: false,
  userId: null,
  getToken: async () => null,
};

export function AppProvider({ children }: { children: React.ReactNode }) {
  if (IS_CLERK_CONFIGURED) {
    return <ClerkAuthBridge>{children}</ClerkAuthBridge>;
  }
  return <AppProviderCore auth={NOOP_AUTH}>{children}</AppProviderCore>;
}
