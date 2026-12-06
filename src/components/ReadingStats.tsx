import { useMemo } from 'react';
import { useAppContext } from '../context/AppContext';
import { parseCalendarDate } from '../services/storage';

const TrendIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <polyline points="22 7 13.5 15.5 8.5 10.5 2 17" />
    <polyline points="16 7 22 7 22 13" />
  </svg>
);

export function ReadingStats() {
  const { books } = useAppContext();

  const now = new Date();
  const currentYear = now.getFullYear();

  const { yearlyData, maxCount, completedThisYear, totalCompleted } = useMemo(() => {
    const countsByYear = new Map<number, number>();
    countsByYear.set(currentYear, 0);

    let total = 0;
    for (const book of books) {
      if (book.status !== 'completed') continue;
      const parsed = parseCalendarDate(book.endDate);
      if (!parsed) continue;
      countsByYear.set(parsed.year, (countsByYear.get(parsed.year) ?? 0) + 1);
      total += 1;
    }

    const sortedYears = Array.from(countsByYear.keys()).sort((a, b) => a - b);
    const data = sortedYears.map(year => ({
      year,
      count: countsByYear.get(year) ?? 0,
      isCurrent: year === currentYear,
    }));

    const max = Math.max(1, ...data.map(d => d.count));

    return {
      yearlyData: data,
      maxCount: max,
      completedThisYear: countsByYear.get(currentYear) ?? 0,
      totalCompleted: total,
    };
  }, [books, currentYear]);

  const daysInCurrentMonth = new Date(currentYear, now.getMonth() + 1, 0).getDate();
  const monthsElapsed = Math.max(1, now.getMonth() + now.getDate() / daysInCurrentMonth);
  const monthlyRate = completedThisYear / monthsElapsed;
  const formattedRate = monthlyRate.toFixed(1).replace(/\.0$/, '');
  const projectedTotal = Math.max(completedThisYear, Math.round(monthlyRate * 12));

  return (
    <section className="glass-card reading-stats-card" aria-label="Reading stats and forecast">
      <div className="reading-stats-header">
        <span className="section-label">Books completed by year</span>
        <span className="reading-stats-total">
          {totalCompleted} total
        </span>
      </div>

      {/* Yearly Book Count Bar Chart */}
      <div
        className={`yearly-chart ${yearlyData.length === 1 ? 'yearly-chart--single' : ''}`}
        role="list"
        aria-label="Completed books per year"
      >
        {yearlyData.map(({ year, count, isCurrent }) => {
          const heightPct = count > 0 ? Math.max(12, Math.round((count / maxCount) * 100)) : 4;
          return (
            <div
              key={year}
              role="listitem"
              className={`yearly-bar-col ${isCurrent ? 'is-current' : ''}`}
              aria-label={`${year}: ${count} ${count === 1 ? 'book' : 'books'} completed`}
            >
              <span className="yearly-bar-count">{count}</span>
              <div className="yearly-bar-track">
                <div
                  className={`yearly-bar-fill ${count === 0 ? 'is-empty' : ''}`}
                  style={{ height: `${heightPct}%` }}
                />
              </div>
              <span className="yearly-bar-year">{year}</span>
            </div>
          );
        })}
      </div>

      {/* Yearly Reading Forecast Callout */}
      <div className="forecast-callout" role="status">
        <span className="forecast-callout-icon">
          <TrendIcon />
        </span>
        {completedThisYear > 0 ? (
          <p className="forecast-callout-text">
            At your current rate of <strong>{formattedRate}</strong>{' '}
            {formattedRate === '1' ? 'book' : 'books'} a month, you&apos;ll read{' '}
            <strong>{projectedTotal}</strong> {projectedTotal === 1 ? 'book' : 'books'} this year.
          </p>
        ) : (
          <p className="forecast-callout-text">
            Log your first finished book of {currentYear} to see your monthly reading pace and year-end forecast.
          </p>
        )}
      </div>
    </section>
  );
}
