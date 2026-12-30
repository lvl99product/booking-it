import { useState, useMemo } from 'react';
import { useAppContext } from '../context/useAppContext';
import { parseCalendarDate } from '../services/storage';
import type { Book } from '../types';

const TrendIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <polyline points="22 7 13.5 15.5 8.5 10.5 2 17" />
    <polyline points="16 7 22 7 22 13" />
  </svg>
);

const MONTH_SHORT = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];
const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTH_FULL = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export function ReadingGraphCard() {
  const { books } = useAppContext();

  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonthIdx = now.getMonth();

  const availableYears = useMemo(() => {
    const years = new Set<number>([currentYear]);
    for (const book of books) {
      if (book.status !== 'completed') continue;
      const parsed = parseCalendarDate(book.endDate);
      if (parsed) years.add(parsed.year);
    }
    return Array.from(years).sort((a, b) => a - b);
  }, [books, currentYear]);

  const [selectedYear, setSelectedYear] = useState<number>(currentYear);
  const [inspectedMonth, setInspectedMonth] = useState<{ year: number; monthIdx: number } | null>(null);

  const activeYear = availableYears.includes(selectedYear) ? selectedYear : currentYear;
  const activeInspectedMonthIdx =
    inspectedMonth && inspectedMonth.year === activeYear ? inspectedMonth.monthIdx : null;

  // --- YEAR DATA (12 months books completed + forecast) ---
  const monthlyBuckets = useMemo(() => {
    const buckets: Book[][] = Array.from({ length: 12 }, () => []);
    for (const book of books) {
      if (book.status !== 'completed') continue;
      const parsed = parseCalendarDate(book.endDate);
      if (!parsed || parsed.year !== activeYear) continue;
      if (parsed.month >= 1 && parsed.month <= 12) {
        buckets[parsed.month - 1].push(book);
      }
    }
    return buckets;
  }, [books, activeYear]);

  const monthlyCounts = monthlyBuckets.map(list => list.length);
  const completedInYear = monthlyCounts.reduce((a, b) => a + b, 0);
  const maxMonthBooks = Math.max(2, ...monthlyCounts);

  const isCurrentYear = activeYear === currentYear;
  const daysInCurrentMonth = new Date(currentYear, currentMonthIdx + 1, 0).getDate();
  const monthsElapsed = Math.max(1, currentMonthIdx + now.getDate() / daysInCurrentMonth);
  const monthlyRate = completedInYear / monthsElapsed;
  const formattedRate = monthlyRate.toFixed(1).replace(/\.0$/, '');
  const projectedTotal = Math.max(completedInYear, Math.round(monthlyRate * 12));

  const inspectedBooks = activeInspectedMonthIdx !== null ? monthlyBuckets[activeInspectedMonthIdx] : null;

  return (
    <section className="glass-card reading-graph-card" aria-label="Yearly books read">
      {/* Header: Yearly metric + optional year selector when multiple years exist */}
      <div className="graph-card-top">
        <div className="graph-card-heading">
          <span className="section-label">
            {isCurrentYear ? `${activeYear} reading pace` : `${activeYear} books read`}
          </span>

          <div className="graph-headline">
            {completedInYear}
            <span>{completedInYear === 1 ? 'book completed' : 'books completed'}</span>
          </div>
        </div>

        {availableYears.length > 1 && (
          <div className="timeframe-switch" role="tablist" aria-label="Select year">
            {availableYears.map(year => (
              <button
                key={year}
                type="button"
                role="tab"
                aria-selected={activeYear === year}
                onClick={() => {
                  setSelectedYear(year);
                  setInspectedMonth(null);
                }}
                className={`timeframe-btn ${activeYear === year ? 'active' : ''}`}
              >
                {year}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Yearly 12-Month Books Completed Bar Chart */}
      <div className="year-graph-pane">
        <ul className="year-bars-grid" aria-label={`Books completed per month in ${activeYear}`}>
          {MONTH_SHORT.map((m, idx) => {
            const count = monthlyCounts[idx];
            const hPct = count > 0 ? Math.max(20, Math.round((count / maxMonthBooks) * 100)) : 0;
            const isCur = isCurrentYear && idx === currentMonthIdx;
            const isFutureMonth = isCurrentYear && idx > currentMonthIdx;
            const isSelected = activeInspectedMonthIdx === idx;
            const label = `${MONTH_FULL[idx]} ${activeYear}: ${count} ${count === 1 ? 'book' : 'books'} completed`;

            return (
              <li key={idx} className="year-bar-item">
                <button
                  type="button"
                  onClick={() =>
                    setInspectedMonth(prev =>
                      prev && prev.year === activeYear && prev.monthIdx === idx
                        ? null
                        : { year: activeYear, monthIdx: idx }
                    )
                  }
                  className={`year-bar-col ${isCur ? 'current' : ''} ${isFutureMonth ? 'future' : ''} ${isSelected ? 'selected' : ''}`}
                  aria-label={label}
                  aria-pressed={isSelected}
                >
                  <span className="year-bar-count">{count > 0 ? count : ''}</span>
                  <div className="year-bar-track">
                    {hPct > 0 && (
                      <div
                        className={`year-bar-fill ${isCur ? '' : 'past'}`}
                        style={{ height: `${hPct}%` }}
                      />
                    )}
                  </div>
                  <span className="year-bar-mon">{m}</span>
                </button>
              </li>
            );
          })}
        </ul>

        {activeInspectedMonthIdx !== null && inspectedBooks && (
          <div className="year-month-detail" role="status">
            <span className="year-month-detail-label">
              {MONTH_NAMES[activeInspectedMonthIdx]} {activeYear}:
            </span>{' '}
            {inspectedBooks.length > 0 ? (
              <span>{inspectedBooks.map(b => b.title).join(', ')}</span>
            ) : (
              <span>No books completed</span>
            )}
          </div>
        )}

        <div className="forecast-callout" role="status">
          <span className="forecast-callout-icon">
            <TrendIcon />
          </span>
          {!isCurrentYear ? (
            <p className="forecast-callout-text">
              You completed <strong>{completedInYear}</strong>{' '}
              {completedInYear === 1 ? 'book' : 'books'} in {activeYear}.
            </p>
          ) : completedInYear > 0 ? (
            <p className="forecast-callout-text">
              At your current rate of <strong>{formattedRate}</strong>{' '}
              {formattedRate === '1' ? 'book' : 'books'} a month, you&apos;ll read{' '}
              <strong>{projectedTotal}</strong> {projectedTotal === 1 ? 'book' : 'books'} this year.
            </p>
          ) : (
            <p className="forecast-callout-text">
              Complete your first book of {currentYear} to see your monthly reading pace and year-end forecast.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
