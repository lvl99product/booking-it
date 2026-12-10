import { useEffect, useState } from 'react';
import type { Book } from '../types';
import {
  BOOKMARKED_THEMES,
  computeTopGenre,
  computeTotalPages,
  getCachedCorsCover,
  resolveCorsSafeCover,
  type BookmarkedTheme,
  type BookmarkedThemeId,
} from '../services/bookmarkedUtils';

function useCorsSafeCover(coverUrl?: string): string | null {
  const [resolved, setResolved] = useState<string | null>(() => {
    const cached = getCachedCorsCover(coverUrl);
    return cached && cached !== 'failed' ? cached : null;
  });

  useEffect(() => {
    if (!coverUrl) {
      setResolved(null);
      return;
    }
    const cached = getCachedCorsCover(coverUrl);
    if (cached) {
      setResolved(cached === 'failed' ? null : cached);
      return;
    }

    let cancelled = false;
    resolveCorsSafeCover(coverUrl).then(result => {
      if (!cancelled) {
        setResolved(result === 'failed' ? null : result);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [coverUrl]);

  return resolved;
}

interface CardCoverProps {
  book: Book;
  width: number;
  height: number;
  compact?: boolean;
  isFeatured?: boolean;
  theme: BookmarkedTheme;
}

function CardBookCover({ book, width, height, compact = false, isFeatured = false, theme }: CardCoverProps) {
  const safeSrc = useCorsSafeCover(book.coverUrl);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [safeSrc]);

  const showImg = Boolean(safeSrc && !imgFailed);
  const borderRadius = Math.max(6, Math.round(width * 0.045));
  const titleFontSize = Math.max(13, Math.min(34, Math.round(width * (compact ? 0.12 : 0.105))));
  const authorFontSize = Math.max(10, Math.min(20, Math.round(width * 0.068)));
  const padX = Math.max(10, Math.round(width * 0.11));
  const padY = Math.max(10, Math.round(height * 0.09));

  return (
    <div
      style={{
        width: `${width}px`,
        height: `${height}px`,
        borderRadius: `${Math.max(3, Math.round(borderRadius * 0.5))}px ${borderRadius}px ${borderRadius}px ${Math.max(3, Math.round(borderRadius * 0.5))}px`,
        background: book.coverColor || theme.accent,
        position: 'relative',
        overflow: 'hidden',
        flexShrink: 0,
        boxShadow: isFeatured
          ? '0 28px 56px rgba(0, 0, 0, 0.28), 0 6px 14px rgba(0, 0, 0, 0.14)'
          : '0 14px 30px rgba(0, 0, 0, 0.2), 0 3px 8px rgba(0, 0, 0, 0.1)',
        border: `1px solid ${theme.id === 'dark' ? 'rgba(255,255,255,0.12)' : 'rgba(20,28,24,0.12)'}`,
      }}
    >
      {showImg && safeSrc ? (
        <img
          src={safeSrc}
          alt={book.title}
          crossOrigin="anonymous"
          onError={() => setImgFailed(true)}
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            display: 'block',
          }}
        />
      ) : (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            padding: `${padY}px ${padX}px ${padY}px ${Math.round(padX * 1.25)}px`,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            color: '#FAF7F0',
            background: book.coverColor || theme.accent,
          }}
        >
          {/* Subtle typographic cover border inset */}
          <div
            style={{
              position: 'absolute',
              inset: `${Math.max(6, Math.round(width * 0.045))}px`,
              border: '1px solid rgba(255, 255, 255, 0.22)',
              borderRadius: `${Math.max(2, Math.round(borderRadius * 0.4))}px`,
              pointerEvents: 'none',
            }}
          />
          <div
            style={{
              fontFamily: 'var(--serif)',
              fontSize: `${titleFontSize}px`,
              fontWeight: 600,
              lineHeight: 1.15,
              letterSpacing: '-0.02em',
              textShadow: '0 2px 6px rgba(0, 0, 0, 0.24)',
              display: '-webkit-box',
              WebkitLineClamp: compact ? 4 : 5,
              WebkitBoxOrient: 'vertical',
              overflow: 'hidden',
              wordBreak: 'break-word',
              position: 'relative',
            }}
          >
            {book.title}
          </div>
          {!compact || width >= 125 ? (
            <div
              style={{
                fontFamily: 'var(--sans)',
                fontSize: `${authorFontSize}px`,
                fontWeight: 500,
                opacity: 0.9,
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                position: 'relative',
              }}
            >
              {book.author}
            </div>
          ) : null}
        </div>
      )}

      {/* Subtle book spine crease for physical book depth */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          bottom: 0,
          width: `${Math.max(4, Math.round(width * 0.042))}px`,
          background:
            'linear-gradient(90deg, rgba(0, 0, 0, 0.28) 0%, rgba(255, 255, 255, 0.16) 55%, rgba(0, 0, 0, 0.1) 100%)',
          pointerEvents: 'none',
        }}
      />
    </div>
  );
}

interface BookmarkedCardProps {
  year: number;
  books: Book[];
  bookOfYearId: string | null;
  themeId: BookmarkedThemeId;
  cardRef?: React.Ref<HTMLDivElement>;
}

const CrownGlyph = ({ color, size = 20 }: { color: string; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={color} aria-hidden="true">
    <path d="M3 18h18v2H3v-2Zm0-2 2-9 4.5 3.5L12 4l2.5 6.5L19 7l2 9H3Z" />
  </svg>
);

const BookmarkEmblem = ({ color, size = 28 }: { color: string; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" fill={color} fillOpacity="0.16" />
  </svg>
);

export function BookmarkedCard({
  year,
  books,
  bookOfYearId,
  themeId,
  cardRef,
}: BookmarkedCardProps) {
  const theme = BOOKMARKED_THEMES[themeId];
  const totalBooks = books.length;
  const totalPages = computeTotalPages(books);
  const topGenre = computeTopGenre(books);

  const featuredBook =
    (bookOfYearId ? books.find(b => b.id === bookOfYearId) : undefined) ||
    (totalBooks === 1 ? books[0] : undefined);

  const otherBooks = featuredBook
    ? books.filter(b => b.id !== featuredBook.id)
    : books;

  // Determine layout geometry for the 1080x1920 canvas
  const renderShowcase = () => {
    // 0 books: clean cold-start canvas
    if (totalBooks === 0) {
      return (
        <div
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '34px',
            textAlign: 'center',
            padding: '40px',
          }}
        >
          <div
            style={{
              width: '340px',
              height: '510px',
              borderRadius: '10px 22px 22px 10px',
              border: `3px dashed ${theme.border}`,
              backgroundColor: theme.surface,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '20px',
              padding: '40px',
            }}
          >
            <BookmarkEmblem color={theme.accent} size={64} />
            <div
              style={{
                fontFamily: 'var(--serif)',
                fontSize: '34px',
                fontWeight: 500,
                color: theme.text,
                lineHeight: 1.2,
              }}
            >
              Your {year} shelf awaits
            </div>
            <div
              style={{
                fontFamily: 'var(--sans)',
                fontSize: '22px',
                color: theme.muted,
                lineHeight: 1.45,
              }}
            >
              Tap books from search to watch your card come alive
            </div>
          </div>
        </div>
      );
    }

    // 1 book: monumental hero cover
    if (totalBooks === 1) {
      const onlyBook = books[0];
      const isCrowned = bookOfYearId === onlyBook.id;
      return (
        <div
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '36px',
            textAlign: 'center',
          }}
        >
          {isCrowned && (
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '12px',
                padding: '12px 26px',
                borderRadius: '999px',
                backgroundColor: theme.highlightSoft,
                border: `1.5px solid ${theme.highlight}`,
                color: theme.highlight,
                fontFamily: 'var(--sans)',
                fontSize: '22px',
                fontWeight: 700,
                letterSpacing: '0.04em',
              }}
            >
              <CrownGlyph color={theme.highlight} size={24} />
              <span>Book of the Year</span>
            </div>
          )}
          <CardBookCover
            book={onlyBook}
            width={450}
            height={675}
            isFeatured
            theme={theme}
          />
          <div style={{ maxWidth: '820px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div
              style={{
                fontFamily: 'var(--serif)',
                fontSize: '46px',
                fontWeight: 600,
                lineHeight: 1.16,
                letterSpacing: '-0.02em',
                color: theme.text,
                display: '-webkit-box',
                WebkitLineClamp: 2,
                WebkitBoxOrient: 'vertical',
                overflow: 'hidden',
              }}
            >
              {onlyBook.title}
            </div>
            <div
              style={{
                fontFamily: 'var(--sans)',
                fontSize: '28px',
                fontWeight: 500,
                color: theme.muted,
              }}
            >
              {onlyBook.author}
            </div>
          </div>
        </div>
      );
    }

    // 2–3 books: large hero-sized gallery showcase
    if (totalBooks <= 3) {
      const ordered = featuredBook
        ? totalBooks === 3
          ? [otherBooks[0], featuredBook, otherBooks[1]]
          : [featuredBook, ...otherBooks]
        : books;

      const coverW = totalBooks === 2 ? 360 : 272;
      const coverH = totalBooks === 2 ? 540 : 408;

      return (
        <div
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '48px',
          }}
        >
          {featuredBook && (
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '12px',
                padding: '11px 24px',
                borderRadius: '999px',
                backgroundColor: theme.highlightSoft,
                border: `1.5px solid ${theme.highlight}`,
                color: theme.highlight,
                fontFamily: 'var(--sans)',
                fontSize: '21px',
                fontWeight: 700,
              }}
            >
              <CrownGlyph color={theme.highlight} size={22} />
              <span>Book of the Year: {featuredBook.title}</span>
            </div>
          )}

          <div
            style={{
              display: 'flex',
              alignItems: 'flex-end',
              justifyContent: 'center',
              gap: totalBooks === 2 ? '48px' : '28px',
              width: '100%',
            }}
          >
            {ordered.map((book, idx) => {
              const isHero = featuredBook?.id === book.id;
              const tilt =
                totalBooks === 3
                  ? idx === 0
                    ? 'rotate(-3deg) translateY(14px)'
                    : idx === 2
                      ? 'rotate(3deg) translateY(14px)'
                      : 'translateY(-18px)'
                  : isHero
                    ? 'translateY(-16px)'
                    : 'translateY(8px)';

              return (
                <div
                  key={book.id}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: '18px',
                    width: `${coverW}px`,
                    transform: tilt,
                  }}
                >
                  <CardBookCover
                    book={book}
                    width={isHero ? Math.round(coverW * 1.06) : coverW}
                    height={isHero ? Math.round(coverH * 1.06) : coverH}
                    isFeatured={isHero}
                    theme={theme}
                  />
                  <div style={{ textAlign: 'center', width: '100%' }}>
                    <div
                      style={{
                        fontFamily: 'var(--serif)',
                        fontSize: '24px',
                        fontWeight: 600,
                        lineHeight: 1.2,
                        color: theme.text,
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical',
                        overflow: 'hidden',
                      }}
                    >
                      {book.title}
                    </div>
                    <div
                      style={{
                        fontFamily: 'var(--sans)',
                        fontSize: '18px',
                        color: theme.muted,
                        marginTop: '4px',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {book.author}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      );
    }

    // 4+ books: Optional Book of the Year spotlight + adaptive cover grid (scales cleanly up to 50+)
    const gridBooks = featuredBook ? otherBooks : books;
    const gridCount = gridBooks.length;

    let columns = 3;
    let maxVisible = 12;
    let spotlightSize: { w: number; h: number } | null = featuredBook ? { w: 210, h: 315 } : null;

    if (gridCount <= 4) {
      columns = featuredBook ? 3 : 2;
      maxVisible = 4;
      if (featuredBook) spotlightSize = { w: 230, h: 345 };
    } else if (gridCount <= 6) {
      columns = 3;
      maxVisible = 6;
      if (featuredBook) spotlightSize = { w: 210, h: 315 };
    } else if (gridCount <= 12) {
      columns = 4;
      maxVisible = 12;
      if (featuredBook) spotlightSize = { w: 180, h: 270 };
    } else if (gridCount <= 20) {
      columns = 5;
      maxVisible = 20;
      if (featuredBook) spotlightSize = { w: 152, h: 228 };
    } else if (gridCount <= 30) {
      columns = 6;
      maxVisible = 30;
      if (featuredBook) spotlightSize = { w: 140, h: 210 };
    } else if (gridCount <= 42) {
      columns = 7;
      maxVisible = 42;
      if (featuredBook) spotlightSize = { w: 132, h: 198 };
    } else {
      columns = 8;
      maxVisible = 48;
      if (featuredBook) spotlightSize = { w: 126, h: 189 };
    }

    const overflowCount = gridCount > maxVisible ? gridCount - (maxVisible - 1) : 0;
    const visibleGridBooks =
      overflowCount > 0 ? gridBooks.slice(0, maxVisible - 1) : gridBooks.slice(0, maxVisible);

    const innerWidth = 936;
    const gap = columns >= 7 ? 14 : columns >= 5 ? 18 : 26;
    const cellW = Math.floor((innerWidth - gap * (columns - 1)) / columns);
    const maxCellW = columns === 2 ? 320 : columns === 3 ? 250 : cellW;
    const finalW = Math.min(cellW, maxCellW);
    const finalH = Math.round(finalW * 1.5);
    const showCaptionsUnderGrid = gridCount <= 6 && !featuredBook;

    return (
      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          gap: featuredBook ? '34px' : '28px',
        }}
      >
        {featuredBook && spotlightSize && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '32px',
              padding: '26px 30px',
              borderRadius: '24px',
              backgroundColor: theme.surface,
              border: `1.5px solid ${theme.border}`,
            }}
          >
            <CardBookCover
              book={featuredBook}
              width={spotlightSize.w}
              height={spotlightSize.h}
              isFeatured
              theme={theme}
            />
            <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '10px',
                  alignSelf: 'flex-start',
                  padding: '8px 18px',
                  borderRadius: '999px',
                  backgroundColor: theme.highlightSoft,
                  color: theme.highlight,
                  fontFamily: 'var(--sans)',
                  fontSize: '19px',
                  fontWeight: 700,
                }}
              >
                <CrownGlyph color={theme.highlight} size={20} />
                <span>Book of the Year</span>
              </div>
              <div
                style={{
                  fontFamily: 'var(--serif)',
                  fontSize: gridCount > 24 ? '34px' : '40px',
                  fontWeight: 600,
                  lineHeight: 1.15,
                  letterSpacing: '-0.02em',
                  color: theme.text,
                  display: '-webkit-box',
                  WebkitLineClamp: 2,
                  WebkitBoxOrient: 'vertical',
                  overflow: 'hidden',
                }}
              >
                {featuredBook.title}
              </div>
              <div
                style={{
                  fontFamily: 'var(--sans)',
                  fontSize: '23px',
                  fontWeight: 500,
                  color: theme.muted,
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {featuredBook.author}
              </div>
            </div>
          </div>
        )}

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: `repeat(${columns}, ${finalW}px)`,
            gap: `${gap}px`,
            justifyContent: 'center',
            alignItems: 'start',
          }}
        >
          {visibleGridBooks.map(book => (
            <div
              key={book.id}
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '10px',
                width: `${finalW}px`,
              }}
            >
              <CardBookCover
                book={book}
                width={finalW}
                height={finalH}
                compact={columns >= 5}
                theme={theme}
              />
              {showCaptionsUnderGrid && (
                <div>
                  <div
                    style={{
                      fontFamily: 'var(--serif)',
                      fontSize: '21px',
                      fontWeight: 600,
                      lineHeight: 1.18,
                      color: theme.text,
                      display: '-webkit-box',
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: 'vertical',
                      overflow: 'hidden',
                    }}
                  >
                    {book.title}
                  </div>
                  <div
                    style={{
                      fontFamily: 'var(--sans)',
                      fontSize: '16px',
                      color: theme.muted,
                      marginTop: '3px',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {book.author}
                  </div>
                </div>
              )}
            </div>
          ))}

          {overflowCount > 0 && (
            <div
              style={{
                width: `${finalW}px`,
                height: `${finalH}px`,
                borderRadius: '8px',
                backgroundColor: theme.surface,
                border: `1.5px solid ${theme.border}`,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                textAlign: 'center',
                padding: '10px',
              }}
            >
              <span
                style={{
                  fontFamily: 'var(--serif)',
                  fontSize: '32px',
                  fontWeight: 600,
                  color: theme.accent,
                  lineHeight: 1,
                }}
              >
                +{overflowCount}
              </span>
              <span
                style={{
                  fontFamily: 'var(--sans)',
                  fontSize: '15px',
                  fontWeight: 600,
                  color: theme.muted,
                  marginTop: '6px',
                }}
              >
                more
              </span>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div
      ref={cardRef}
      className="bm-export-card"
      style={{
        width: '1080px',
        height: '1920px',
        background: theme.bgGradient,
        color: theme.text,
        padding: '76px 72px 68px',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        position: 'relative',
        overflow: 'hidden',
        fontFamily: 'var(--sans)',
        boxSizing: 'border-box',
      }}
    >
      {/* Archival inner hairline border */}
      <div
        style={{
          position: 'absolute',
          inset: '30px',
          border: `1.5px solid ${theme.border}`,
          borderRadius: '28px',
          pointerEvents: 'none',
          opacity: 0.75,
        }}
      />

      {/* Top Header */}
      <header
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingBottom: '30px',
          borderBottom: `2px solid ${theme.border}`,
          position: 'relative',
          zIndex: 1,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
          <div
            style={{
              width: '56px',
              height: '56px',
              borderRadius: '16px',
              backgroundColor: theme.highlightSoft,
              border: `1.5px solid ${theme.highlight}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <BookmarkEmblem color={theme.highlight} size={30} />
          </div>
          <div>
            <h1
              style={{
                fontFamily: 'var(--serif)',
                fontSize: '58px',
                fontWeight: 600,
                letterSpacing: '-0.025em',
                lineHeight: 1,
                color: theme.text,
                margin: 0,
              }}
            >
              {year} BOOKMARKED
            </h1>
          </div>
        </div>
        <div
          style={{
            fontFamily: 'var(--sans)',
            fontSize: '22px',
            fontWeight: 600,
            color: theme.muted,
            fontVariantNumeric: 'tabular-nums',
          }}
        >
          Year in Reading
        </div>
      </header>

      {/* Main Cover Showcase */}
      <main
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          minHeight: 0,
          padding: '28px 0',
          position: 'relative',
          zIndex: 1,
        }}
      >
        {renderShowcase()}
      </main>

      {/* Bottom Stats & Branding */}
      <footer
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '28px',
          position: 'relative',
          zIndex: 1,
        }}
      >
        {totalBooks > 0 && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '20px',
              padding: '28px 34px',
              borderRadius: '22px',
              backgroundColor: theme.surface,
              border: `1.5px solid ${theme.border}`,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '48px', flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <span
                  style={{
                    fontFamily: 'var(--serif)',
                    fontSize: '52px',
                    fontWeight: 600,
                    lineHeight: 1,
                    color: theme.text,
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {totalBooks}
                </span>
                <span
                  style={{
                    fontFamily: 'var(--sans)',
                    fontSize: '21px',
                    fontWeight: 500,
                    color: theme.muted,
                  }}
                >
                  {totalBooks === 1 ? 'Book read' : 'Books read'}
                </span>
              </div>

              {totalPages > 0 && (
                <>
                  <div style={{ width: '1.5px', height: '58px', backgroundColor: theme.border }} />
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    <span
                      style={{
                        fontFamily: 'var(--serif)',
                        fontSize: '52px',
                        fontWeight: 600,
                        lineHeight: 1,
                        color: theme.text,
                        fontVariantNumeric: 'tabular-nums',
                      }}
                    >
                      {totalPages.toLocaleString()}
                    </span>
                    <span
                      style={{
                        fontFamily: 'var(--sans)',
                        fontSize: '21px',
                        fontWeight: 500,
                        color: theme.muted,
                      }}
                    >
                      Pages read
                    </span>
                  </div>
                </>
              )}
            </div>

            {topGenre && (
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'flex-end',
                  gap: '6px',
                  flexShrink: 0,
                }}
              >
                <span
                  style={{
                    fontFamily: 'var(--sans)',
                    fontSize: '18px',
                    fontWeight: 500,
                    color: theme.muted,
                  }}
                >
                  Top genre
                </span>
                <span
                  style={{
                    padding: '10px 22px',
                    borderRadius: '999px',
                    backgroundColor: theme.accent,
                    color: theme.accentText,
                    fontFamily: 'var(--sans)',
                    fontSize: '23px',
                    fontWeight: 600,
                  }}
                >
                  {topGenre}
                </span>
              </div>
            )}
          </div>
        )}

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingTop: '18px',
            borderTop: `1.5px solid ${theme.border}`,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke={theme.accent} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
              <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
            </svg>
            <span
              style={{
                fontFamily: 'var(--serif)',
                fontSize: '28px',
                fontWeight: 600,
                color: theme.text,
                letterSpacing: '-0.02em',
              }}
            >
              Deez Books
            </span>
          </div>
          <span
            style={{
              fontFamily: 'var(--sans)',
              fontSize: '20px',
              fontWeight: 500,
              color: theme.muted,
            }}
          >
            {year} Reading Log
          </span>
        </div>
      </footer>
    </div>
  );
}
