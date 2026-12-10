export type BookStatus = 'reading' | 'completed' | 'to-read' | 'abandoned';

export interface Book {
  id: string;
  title: string;
  author: string;
  coverColor: string; // Hex code or CSS gradient string for visual book cover
  coverUrl?: string;  // URL to external book cover image
  createdAt: number;
  status: BookStatus;
  startDate?: string; // YYYY-MM-DD
  endDate?: string;   // YYYY-MM-DD
  rating?: number;    // 0 to 5 stars
  thoughts?: string;  // personal notes/review
  currentPage?: number;
  totalPages?: number;
  genres?: string[];
}

export interface ReadingGoal {
  year: number;
  target: number;
}

export interface Quote {
  id: string;
  bookId: string;
  text: string;
  chapter?: string;
  page?: string;
  notes?: string;
  tags: string[];
  isFavorite: boolean;
  createdAt: number;
}

export interface AppState {
  books: Book[];
  quotes: Quote[];
}
