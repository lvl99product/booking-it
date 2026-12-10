export interface BookMetadata {
  coverUrl?: string;
  totalPages?: number;
  canonicalTitle?: string;
  canonicalAuthor?: string;
  genres?: string[];
}

export interface BookSearchSuggestion {
  key: string;
  title: string;
  author: string;
  coverUrl?: string;
  totalPages?: number;
  year?: number;
  genres?: string[];
}

const MINOR_TITLE_WORDS = new Set([
  'a', 'an', 'and', 'as', 'at', 'but', 'by', 'en', 'for', 'from',
  'if', 'in', 'into', 'nor', 'of', 'on', 'onto', 'or', 'per', 'so',
  'the', 'to', 'up', 'v', 'v.', 'vs', 'vs.', 'via', 'with', 'yet',
]);

const AUTHOR_PARTICLES = new Set([
  'da', 'de', 'del', 'della', 'der', 'di', 'dos', 'du', 'la', 'le', 'van', 'von',
]);

function capitalizeSegment(seg: string): string {
  if (!seg) return seg;
  const match = seg.match(/^([^a-zA-Z0-9\u00C0-\u024F]*)(.*)$/);
  if (!match) return seg;
  const [, leading, rest] = match;
  if (!rest) return seg;
  return leading + rest.charAt(0).toUpperCase() + rest.slice(1).toLowerCase();
}

/**
 * Formats a book title into standard English literary Title Case when the input
 * is all-lowercase or all-uppercase, preserving intentional mixed casing.
 */
export function formatBookTitle(rawInput: string, force = false): string {
  const cleaned = rawInput.trim().replace(/\s+/g, ' ');
  if (!cleaned) return '';

  const hasLetters = /[a-zA-Z\u00C0-\u024F]/.test(cleaned);
  if (!hasLetters) return cleaned;

  const isUniformCase = cleaned === cleaned.toLowerCase() || cleaned === cleaned.toUpperCase();
  if (!force && !isUniformCase) {
    return cleaned;
  }

  const words = cleaned.split(' ');
  return words
    .map((word, idx) => {
      const prevWord = idx > 0 ? words[idx - 1] : '';
      const followsSubheadBreak = /[:—–?!]$/.test(prevWord) || prevWord === '-';
      const isFirstOrLast = idx === 0 || idx === words.length - 1;

      if (word.includes('-')) {
        return word
          .split('-')
          .map((part, pIdx, parts) => {
            const stripped = part.replace(/^[^a-zA-Z]+|[^a-zA-Z]+$/g, '').toLowerCase();
            if (pIdx > 0 && pIdx < parts.length - 1 && MINOR_TITLE_WORDS.has(stripped)) {
              return part.toLowerCase();
            }
            return capitalizeSegment(part);
          })
          .join('-');
      }

      const stripped = word.replace(/^[^a-zA-Z0-9]+|[^a-zA-Z0-9]+$/g, '').toLowerCase();
      if (!isFirstOrLast && !followsSubheadBreak && MINOR_TITLE_WORDS.has(stripped)) {
        return word.toLowerCase();
      }

      return capitalizeSegment(word);
    })
    .join(' ');
}

/**
 * Formats an author name when entered in all-lowercase or all-uppercase,
 * handling initials, apostrophes, Mc- prefixes, and name particles.
 */
export function formatAuthorName(rawInput: string, force = false): string {
  const cleaned = rawInput.trim().replace(/\s+/g, ' ');
  if (!cleaned) return '';

  const hasLetters = /[a-zA-Z\u00C0-\u024F]/.test(cleaned);
  if (!hasLetters) return cleaned;

  const isUniformCase = cleaned === cleaned.toLowerCase() || cleaned === cleaned.toUpperCase();
  if (!force && !isUniformCase) {
    return cleaned;
  }

  const words = cleaned.split(' ');
  return words
    .map((word, idx) => {
      const lower = word.toLowerCase();

      // Keep middle particles lowercase (e.g. Antoine de Saint-Exupéry)
      if (idx > 0 && idx < words.length - 1 && AUTHOR_PARTICLES.has(lower)) {
        return lower;
      }

      // Dotted initials like j.r.r. -> J.R.R.
      if (/^([a-zA-Z]\.)+[a-zA-Z]?$/.test(word)) {
        return word.toUpperCase();
      }

      return word
        .split('-')
        .map(part => {
          const pLower = part.toLowerCase();
          if (pLower.startsWith("o'") && part.length > 2) {
            return "O'" + capitalizeSegment(part.slice(2));
          }
          if (pLower.startsWith('mc') && part.length > 2) {
            return 'Mc' + capitalizeSegment(part.slice(2));
          }
          return capitalizeSegment(part);
        })
        .join('-');
    })
    .join(' ');
}

function normalizeForMatch(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function stripLeadingArticle(norm: string): string {
  return norm.replace(/^(the|a|an)\s+/, '');
}

/**
 * Picks a clean canonical title from a catalog title ONLY if it matches the book
 * the user actually asked for (stripping unrequested edition subtitles).
 */
export function reconcileCanonicalTitle(userTitle: string, apiTitle?: string): string | undefined {
  if (!apiTitle) return undefined;
  const userNorm = normalizeForMatch(userTitle);
  if (!userNorm) return undefined;

  const cleanApi = apiTitle.trim().replace(/\s+/g, ' ');
  const fullNorm = normalizeForMatch(cleanApi);

  // Strip parenthetical edition notes or subtitle after colon/dash if user didn't include one
  const mainPart = cleanApi.split(/\s*[:(—–]\s*/)[0].trim();
  const mainNorm = normalizeForMatch(mainPart);

  if (fullNorm === userNorm || stripLeadingArticle(fullNorm) === stripLeadingArticle(userNorm)) {
    return formatBookTitle(cleanApi);
  }

  if (mainNorm && (mainNorm === userNorm || stripLeadingArticle(mainNorm) === stripLeadingArticle(userNorm))) {
    return formatBookTitle(mainPart);
  }

  return undefined;
}

export function reconcileCanonicalAuthor(userAuthor: string, apiAuthor?: string): string | undefined {
  if (!apiAuthor) return undefined;
  const cleanApi = apiAuthor.trim().replace(/\s+/g, ' ');
  const userNorm = normalizeForMatch(userAuthor);
  const apiNorm = normalizeForMatch(cleanApi);
  if (!userNorm || !apiNorm) return undefined;

  if (apiNorm === userNorm) {
    return formatAuthorName(cleanApi);
  }

  // Allow matching when user typed surname or initials without spaces (e.g. "watts" -> "Alan Watts", "jrr tolkien" -> "J.R.R. Tolkien")
  const userTokens = userNorm.split(' ').filter(Boolean);
  const apiTokens = apiNorm.split(' ').filter(Boolean);
  const lastUser = userTokens[userTokens.length - 1];
  const lastApi = apiTokens[apiTokens.length - 1];
  if (lastUser && lastApi && lastUser === lastApi) {
    return formatAuthorName(cleanApi);
  }

  return undefined;
}

interface OpenLibraryDoc {
  key?: string;
  title?: string;
  author_name?: string[];
  cover_i?: number;
  isbn?: string[];
  number_of_pages_median?: number;
  first_publish_year?: number;
  subject?: string[];
}

const GENRE_RULES: Array<[RegExp, string]> = [
  [/\b(science fiction|sci-fi|cyberpunk|space opera|dystopi)/i, 'Sci-Fi'],
  [/\b(fantasy|magic|sword and sorcery|epic fantasy)/i, 'Fantasy'],
  [/\b(mystery|detective|crime|thriller|suspense|noir|whodunit)/i, 'Mystery & Thriller'],
  [/\b(romance|love stories)/i, 'Romance'],
  [/\b(horror|gothic|ghost|supernatural)/i, 'Horror'],
  [/\b(historical fiction)\b/i, 'Historical Fiction'],
  [/\b(history|world war|civilization|ancient)\b/i, 'History'],
  [/\b(philosophy|stoicism|ethics|existentialism|metaphysics)/i, 'Philosophy'],
  [/\b(psychology|cognitive|mental health|neuroscience)/i, 'Psychology'],
  [/\b(self-help|self-improvement|personal growth|habits|productivity)/i, 'Self-Growth'],
  [/\b(biography|autobiography|memoir|diaries)/i, 'Memoir & Bio'],
  [/\b(poetry|poems|verse)\b/i, 'Poetry'],
  [/\b(essay|essays|literary criticism)/i, 'Essays'],
  [/\b(business|economics|finance|management|leadership)/i, 'Business'],
  [/\b(science|physics|biology|astronomy|mathematics|nature)/i, 'Science'],
  [/\b(classic|classics|literary fiction)\b/i, 'Literary Fiction'],
  [/\b(nonfiction|non-fiction)\b/i, 'Nonfiction'],
  [/\b(fiction|novels)\b/i, 'Fiction'],
];

const IGNORED_SUBJECT_RE = /accessible book|protected daisy|in library|overdrive|internet archive|lending library|large type|new york times|bestseller|award|translations|reading level|juvenile|young adult/i;

export function extractCleanGenres(rawSubjects?: string[]): string[] | undefined {
  if (!rawSubjects || rawSubjects.length === 0) return undefined;
  const found = new Set<string>();

  for (const raw of rawSubjects) {
    if (!raw || IGNORED_SUBJECT_RE.test(raw)) continue;
    for (const [pattern, label] of GENRE_RULES) {
      if (pattern.test(raw)) {
        found.add(label);
        break;
      }
    }
    if (found.size >= 3) break;
  }

  // Prefer specific genres over generic "Fiction" if more specific ones exist
  if (found.size > 1 && found.has('Fiction')) {
    found.delete('Fiction');
  }

  return found.size > 0 ? Array.from(found).slice(0, 3) : undefined;
}

function getCoverFromOpenLibraryDoc(doc: OpenLibraryDoc): string | undefined {
  if (doc.cover_i) {
    return `https://covers.openlibrary.org/b/id/${doc.cover_i}-L.jpg?default=false`;
  }
  if (doc.isbn && doc.isbn.length > 0 && doc.isbn[0]) {
    return `https://covers.openlibrary.org/b/isbn/${doc.isbn[0]}-L.jpg?default=false`;
  }
  return undefined;
}

async function fetchFromOpenLibrary(title: string, author: string): Promise<BookMetadata> {
  const params = new URLSearchParams({
    title: title.trim(),
    fields: 'title,author_name,cover_i,isbn,number_of_pages_median,subject',
    limit: '6',
  });
  if (author.trim()) {
    params.set('author', author.trim());
  }

  const response = await fetch(`https://openlibrary.org/search.json?${params.toString()}`);
  if (!response.ok) return {};

  const data = await response.json();
  const docs: OpenLibraryDoc[] = data.docs || [];
  if (docs.length === 0) return {};

  // Prefer a doc that matches the user's title and has cover art
  const matchingDocs = docs.filter(d => reconcileCanonicalTitle(title, d.title));
  const pool = matchingDocs.length > 0 ? matchingDocs : docs;

  const primaryDoc = pool.find(d => d.cover_i) || pool.find(d => d.isbn?.length) || pool[0];
  const coverUrl =
    getCoverFromOpenLibraryDoc(primaryDoc) ||
    pool.map(getCoverFromOpenLibraryDoc).find(Boolean);

  const withPages = pool.find(
    d => typeof d.number_of_pages_median === 'number' && d.number_of_pages_median > 0
  );

  const allSubjects = pool.flatMap(d => d.subject || []);
  const genres = extractCleanGenres(allSubjects);

  return {
    coverUrl,
    totalPages: withPages?.number_of_pages_median,
    canonicalTitle: reconcileCanonicalTitle(title, primaryDoc?.title),
    canonicalAuthor: reconcileCanonicalAuthor(author, primaryDoc?.author_name?.[0]),
    genres,
  };
}

async function fetchFromGoogleBooks(title: string, author: string): Promise<BookMetadata> {
  const parts = [`intitle:${title.trim()}`];
  if (author.trim()) {
    parts.push(`inauthor:${author.trim()}`);
  }
  const params = new URLSearchParams({
    q: parts.join('+'),
    maxResults: '5',
  });

  const response = await fetch(`https://www.googleapis.com/books/v1/volumes?${params.toString()}`);
  if (!response.ok) return {};

  const data = await response.json();
  const items: Array<{
    volumeInfo?: {
      title?: string;
      authors?: string[];
      imageLinks?: { thumbnail?: string; smallThumbnail?: string };
      pageCount?: number;
      categories?: string[];
    };
  }> = data.items || [];

  let coverUrl: string | undefined;
  let totalPages: number | undefined;
  let canonicalTitle: string | undefined;
  let canonicalAuthor: string | undefined;
  let genres: string[] | undefined;

  for (const item of items) {
    const info = item.volumeInfo;
    if (!info) continue;

    if (!canonicalTitle) {
      canonicalTitle = reconcileCanonicalTitle(title, info.title);
    }
    if (!canonicalAuthor && info.authors?.[0]) {
      canonicalAuthor = reconcileCanonicalAuthor(author, info.authors[0]);
    }
    if (!coverUrl) {
      const rawUrl = info.imageLinks?.thumbnail || info.imageLinks?.smallThumbnail;
      if (rawUrl) {
        coverUrl = rawUrl.replace(/^http:\/\//i, 'https://').replace('&edge=curl', '');
      }
    }
    if (!totalPages && typeof info.pageCount === 'number' && info.pageCount > 0) {
      totalPages = info.pageCount;
    }
    if (!genres && info.categories?.length) {
      genres = extractCleanGenres(info.categories);
    }
    if (coverUrl && totalPages && canonicalTitle && canonicalAuthor && genres) break;
  }

  return { coverUrl, totalPages, canonicalTitle, canonicalAuthor, genres };
}

export async function fetchBookMetadata(title: string, author: string): Promise<BookMetadata> {
  let result: BookMetadata = {};

  try {
    result = await fetchFromOpenLibrary(title, author);
    if (result.coverUrl && result.totalPages && result.canonicalTitle && result.genres) return result;
  } catch (error) {
    console.warn('[coverService] Open Library lookup failed, trying fallback:', error);
  }

  try {
    const fallback = await fetchFromGoogleBooks(title, author);
    return {
      coverUrl: result.coverUrl || fallback.coverUrl,
      totalPages: result.totalPages || fallback.totalPages,
      canonicalTitle: result.canonicalTitle || fallback.canonicalTitle,
      canonicalAuthor: result.canonicalAuthor || fallback.canonicalAuthor,
      genres: result.genres || fallback.genres,
    };
  } catch (error) {
    console.error('[coverService] Google Books fallback failed:', error);
  }

  return result;
}

/**
 * Live typeahead search for AddBookDrawer — returns deduplicated canonical book matches
 * with cover thumbnails, author names, and median page counts.
 */
export async function searchBookCatalog(
  query: string,
  signal?: AbortSignal
): Promise<BookSearchSuggestion[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];

  try {
    const params = new URLSearchParams({
      q: trimmed,
      fields: 'key,title,author_name,cover_i,isbn,number_of_pages_median,first_publish_year,subject',
      limit: '10',
    });
    const res = await fetch(`https://openlibrary.org/search.json?${params.toString()}`, { signal });
    if (res.ok) {
      const data = await res.json();
      const docs: OpenLibraryDoc[] = data.docs || [];
      const seen = new Set<string>();
      const results: BookSearchSuggestion[] = [];

      for (const doc of docs) {
        if (!doc.title || !doc.author_name?.[0]) continue;
        const cleanTitle = formatBookTitle(doc.title.split(/\s*[:(]\s*/)[0].trim() || doc.title);
        const cleanAuthor = formatAuthorName(doc.author_name[0]);
        const dedupeKey = `${normalizeForMatch(cleanTitle)}::${normalizeForMatch(cleanAuthor)}`;
        if (seen.has(dedupeKey)) continue;
        seen.add(dedupeKey);

        results.push({
          key: doc.key || dedupeKey,
          title: cleanTitle,
          author: cleanAuthor,
          coverUrl: doc.cover_i
            ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-M.jpg?default=false`
            : undefined,
          totalPages:
            typeof doc.number_of_pages_median === 'number' && doc.number_of_pages_median > 0
              ? doc.number_of_pages_median
              : undefined,
          year: doc.first_publish_year,
          genres: extractCleanGenres(doc.subject),
        });

        if (results.length >= 5) break;
      }

      if (results.length > 0) return results;
    }
  } catch (err) {
    if ((err as Error)?.name === 'AbortError') return [];
  }

  // Fallback to Google Books
  try {
    const params = new URLSearchParams({ q: trimmed, maxResults: '6' });
    const res = await fetch(`https://www.googleapis.com/books/v1/volumes?${params.toString()}`, {
      signal,
    });
    if (!res.ok) return [];
    const data = await res.json();
    const seen = new Set<string>();
    const results: BookSearchSuggestion[] = [];

    for (const item of data.items || []) {
      const info = item.volumeInfo;
      if (!info?.title || !info?.authors?.[0]) continue;
      const cleanTitle = formatBookTitle(info.title);
      const cleanAuthor = formatAuthorName(info.authors[0]);
      const dedupeKey = `${normalizeForMatch(cleanTitle)}::${normalizeForMatch(cleanAuthor)}`;
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);

      const rawThumb = info.imageLinks?.thumbnail || info.imageLinks?.smallThumbnail;
      results.push({
        key: item.id || dedupeKey,
        title: cleanTitle,
        author: cleanAuthor,
        coverUrl: rawThumb ? rawThumb.replace(/^http:\/\//i, 'https://').replace('&edge=curl', '') : undefined,
        totalPages: typeof info.pageCount === 'number' && info.pageCount > 0 ? info.pageCount : undefined,
        genres: extractCleanGenres(info.categories),
      });

      if (results.length >= 5) break;
    }

    return results;
  } catch {
    return [];
  }
}

export async function fetchBookCover(title: string, author: string): Promise<string | undefined> {
  const meta = await fetchBookMetadata(title, author);
  return meta.coverUrl;
}
