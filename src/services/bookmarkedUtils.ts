import type { Book } from '../types';

export type BookmarkedThemeId = 'light' | 'dark' | 'paper';

export interface BookmarkedTheme {
  id: BookmarkedThemeId;
  label: string;
  swatchBg: string;
  swatchAccent: string;
  bg: string;
  bgGradient: string;
  surface: string;
  border: string;
  text: string;
  muted: string;
  accent: string;
  accentText: string;
  highlight: string;
  highlightSoft: string;
}

export const BOOKMARKED_THEMES: Record<BookmarkedThemeId, BookmarkedTheme> = {
  light: {
    id: 'light',
    label: 'Warm Paper',
    swatchBg: '#FAF6F0',
    swatchAccent: '#162335',
    bg: '#FAF6F0',
    bgGradient: 'linear-gradient(165deg, #FFFDFA 0%, #F4EFE6 100%)',
    surface: '#F1EBE1',
    border: '#DDD5C9',
    text: '#162335',
    muted: '#5A6B7C',
    accent: '#162335',
    accentText: '#FAF6F0',
    highlight: '#D34E36',
    highlightSoft: 'rgba(211, 78, 54, 0.12)',
  },
  dark: {
    id: 'dark',
    label: 'Ink Blue',
    swatchBg: '#162335',
    swatchAccent: '#D34E36',
    bg: '#162335',
    bgGradient: 'radial-gradient(circle at 20% 10%, #22344D 0%, #162335 68%, #0E1724 100%)',
    surface: '#1F3047',
    border: '#314561',
    text: '#FAF6F0',
    muted: '#9FB0C2',
    accent: '#D34E36',
    accentText: '#FAF6F0',
    highlight: '#E5715B',
    highlightSoft: 'rgba(211, 78, 54, 0.18)',
  },
  paper: {
    id: 'paper',
    label: 'Archival Linen',
    swatchBg: '#EFE4D1',
    swatchAccent: '#D34E36',
    bg: '#EFE4D1',
    bgGradient: 'linear-gradient(165deg, #F6EFE2 0%, #E7D9C2 100%)',
    surface: '#E4D6BF',
    border: '#CEBCA1',
    text: '#162335',
    muted: '#5A6B7C',
    accent: '#D34E36',
    accentText: '#FAF6F0',
    highlight: '#D34E36',
    highlightSoft: 'rgba(211, 78, 54, 0.12)',
  },
};

// Module-level cache of CORS-verified data URLs (or 'failed') so export never taints canvas
const corsCoverCache = new Map<string, string | 'failed'>();
const pendingCorsFetches = new Map<string, Promise<string | 'failed'>>();

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to read image blob'));
      }
    };
    reader.onerror = () => reject(reader.error || new Error('FileReader error'));
    reader.readAsDataURL(blob);
  });
}

export function getCachedCorsCover(url?: string): string | 'failed' | undefined {
  if (!url) return undefined;
  return corsCoverCache.get(url);
}

export function resolveCorsSafeCover(url: string): Promise<string | 'failed'> {
  const cached = corsCoverCache.get(url);
  if (cached) return Promise.resolve(cached);

  const existing = pendingCorsFetches.get(url);
  if (existing) return existing;

  const task = (async (): Promise<string | 'failed'> => {
    try {
      const response = await fetch(url, {
        mode: 'cors',
        credentials: 'omit',
        cache: 'no-store',
      });
      if (!response.ok) {
        corsCoverCache.set(url, 'failed');
        return 'failed';
      }
      const blob = await response.blob();
      if (!blob.type.startsWith('image/') && blob.size < 100) {
        corsCoverCache.set(url, 'failed');
        return 'failed';
      }
      const dataUrl = await blobToDataUrl(blob);
      corsCoverCache.set(url, dataUrl);
      return dataUrl;
    } catch {
      corsCoverCache.set(url, 'failed');
      return 'failed';
    } finally {
      pendingCorsFetches.delete(url);
    }
  })();

  pendingCorsFetches.set(url, task);
  return task;
}

export async function waitForAllCoverResolutions(books: Book[], timeoutMs = 3000): Promise<void> {
  const urls = books.map(b => b.coverUrl).filter((u): u is string => Boolean(u));
  if (urls.length === 0) return;

  await Promise.race([
    Promise.allSettled(urls.map(u => resolveCorsSafeCover(u))),
    new Promise<void>(resolve => setTimeout(resolve, timeoutMs)),
  ]);
}

export function computeTopGenre(books: Book[]): string | null {
  const counts = new Map<string, number>();
  for (const book of books) {
    if (!book.genres || book.genres.length === 0) continue;
    for (const raw of book.genres) {
      const g = raw.trim();
      if (!g) continue;
      counts.set(g, (counts.get(g) || 0) + 1);
    }
  }
  let top: string | null = null;
  let topCount = 0;
  for (const [genre, count] of counts.entries()) {
    if (count > topCount) {
      top = genre;
      topCount = count;
    }
  }
  return top;
}

export function computeTotalPages(books: Book[]): number {
  return books.reduce((sum, b) => {
    if (typeof b.totalPages === 'number' && Number.isFinite(b.totalPages) && b.totalPages > 0) {
      return sum + Math.round(b.totalPages);
    }
    return sum;
  }, 0);
}
