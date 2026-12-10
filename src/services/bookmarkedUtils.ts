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
    label: 'Clean Light',
    swatchBg: '#FAF8F2',
    swatchAccent: '#1E5245',
    bg: '#FAF8F2',
    bgGradient: 'linear-gradient(165deg, #FCFBF7 0%, #F4EFE3 100%)',
    surface: '#EFEAE0',
    border: '#DDD5C4',
    text: '#17231E',
    muted: '#5A655D',
    accent: '#1E5245',
    accentText: '#FAF8F2',
    highlight: '#B63E30',
    highlightSoft: 'rgba(182, 62, 48, 0.11)',
  },
  dark: {
    id: 'dark',
    label: 'Midnight Dark',
    swatchBg: '#10151C',
    swatchAccent: '#E3BA6F',
    bg: '#10151C',
    bgGradient: 'radial-gradient(circle at 20% 10%, #1C2532 0%, #0E1319 68%, #0A0E13 100%)',
    surface: '#1A222E',
    border: '#2B3647',
    text: '#F5F0E5',
    muted: '#9CA8B6',
    accent: '#E3BA6F',
    accentText: '#11161D',
    highlight: '#E3BA6F',
    highlightSoft: 'rgba(227, 186, 111, 0.14)',
  },
  paper: {
    id: 'paper',
    label: 'Warm Paper',
    swatchBg: '#EFE4D1',
    swatchAccent: '#A3482B',
    bg: '#EFE4D1',
    bgGradient: 'linear-gradient(165deg, #F5ECDC 0%, #E7D8C0 100%)',
    surface: '#E4D5BD',
    border: '#CEBCA0',
    text: '#2A1F18',
    muted: '#6E5A4B',
    accent: '#A3482B',
    accentText: '#FAF5EC',
    highlight: '#A3482B',
    highlightSoft: 'rgba(163, 72, 43, 0.12)',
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
