import { useState, useMemo } from 'react';
import { useAppContext } from '../context/AppContext';
import { getLocalDateString, parseCalendarDate } from '../services/storage';

const TrendIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <polyline points="22 7 13.5 15.5 8.5 10.5 2 17" />
    <polyline points="16 7 22 7 22 13" />
  </svg>
);

type Timeframe = 'week' | 'month' | 'year';

const WEEKDAY_SHORT = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const WEEKDAY_FULL = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const MONTH_SHORT = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];
const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function getMondayOfCurrentWeek(now: Date): Date {
  const dayOffset = (now.getDay() + 6) % 7;
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() - dayOffset);
}

export function ReadingGraphCard() {
  const { books, dailyPages } = useAppContext();

  const [timeframe, setTimeframe] = useState<Timeframe>('week');
  const [inspectedDay, setInspectedDay] = useState<string | null>(null);

  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonthIdx = now.getMonth();

  // --- WEEK DATA (Mon..Sun of current week) ---
  const weekDays = useMemo(() => {
    const monday = getMondayOfCurrentWeek(new Date());
    const today = getLocalDateString();
    return WEEKDAY_SHORT.map((short, idx) => {
      const d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + idx);
      const dateStr = getLocalDateString(d);
      const pages = dailyPages[dateStr] || 0;
      return {
        short,
        full: WEEKDAY_FULL[idx],
        dateStr,
        pages,
        logged: pages > 0,
        isToday: dateStr === today,
        isFuture: dateStr > today,
      };
    });
  }, [dailyPages]);

  const weekTotalPages = weekDays.reduce((sum, d) => sum + d.pages, 0);
  const weekActiveDays = weekDays.filter(d => d.logged).length;
  const weekMaxPages = Math.max(30, ...weekDays.map(d => d.pages));
  const elapsedWeekDays = Math.max(1, weekDays.filter(d => !d.isFuture).length);
  const weekAvgPages = Math.round(weekTotalPages / elapsedWeekDays);

  // --- MONTH DATA (4 weeks x 7 days ending this week) ---
  const monthRows = useMemo(() => {
    const thisMonday = getMondayOfCurrentWeek(new Date());
    const today = getLocalDateString();
    const rowLabels = ['3w ago', '2w ago', 'Last w', 'This w'];

    return rowLabels.map((label, rIdx) => {
      const weekOffset = (rIdx - 3) * 7;
      const cells = WEEKDAY_SHORT.map((short, cIdx) => {
        const d = new Date(
          thisMonday.getFullYear(),
          thisMonday.getMonth(),
          thisMonday.getDate() + weekOffset + cIdx
        );
        const dateStr = getLocalDateString(d);
        const pages = dailyPages[dateStr] || 0;
        const logged = pages > 0;
        let level = 0;
        if (logged) {
          if (pages >= 35) level = 3;
          else if (pages >= 15) level = 2;
          else level = 1;
        }
        const niceDate = `${MONTH_NAMES[d.getMonth()]} ${d.getDate()}`;
        return {
          dateStr,
          short,
          niceDate,
          pages,
          logged,
          level,
          isToday: dateStr === today,
          isFuture: dateStr > today,
        };
      });
      return { label, cells };
    });
  }, [dailyPages]);

  const allMonthCells = monthRows.flatMap(r => r.cells).filter(c => !c.isFuture);
  const monthDaysLogged = allMonthCells.filter(c => c.logged).length;
  const monthTotalDays = allMonthCells.length;

  // --- YEAR DATA (12 months books completed + forecast) ---
  const monthlyCompleted = useMemo(() => {
    const counts = new Array(12).fill(0) as number[];
    for (const book of books) {
      if (book.status !== 'completed') continue;
      const parsed = parseCalendarDate(book.endDate);
      if (!parsed || parsed.year !== currentYear) continue;
      if (parsed.month >= 1 && parsed.month <= 12) {
        counts[parsed.month - 1] += 1;
      }
    }
    return counts;
  }, [books, currentYear]);

  const completedThisYear = monthlyCompleted.reduce((a, b) => a + b, 0);
  const maxMonthBooks = Math.max(2, ...monthlyCompleted);

  const daysInCurrentMonth = new Date(currentYear, currentMonthIdx + 1, 0).getDate();
  const monthsElapsed = Math.max(1, currentMonthIdx + now.getDate() / daysInCurrentMonth);
  const monthlyRate = completedThisYear / monthsElapsed;
  const formattedRate = monthlyRate.toFixed(1).replace(/\.0$/, '');
  const projectedTotal = Math.max(completedThisYear, Math.round(monthlyRate * 12));

  return (
    <section className="glass-card reading-graph-card" aria-label="Reading activity graph">
      {/* Header: Dynamic metric + Week / Month / Year segmented switch */}
      <div className="graph-card-top">
        <div className="graph-card-heading">
          <span className="section-label">
            {timeframe === 'week' && 'This week'}
            {timeframe === 'month' && 'Last 4 weeks'}
            {timeframe === 'year' && `${currentYear} reading pace`}
          </span>

          <div className="graph-headline">
            {timeframe === 'week' && (
              <>
                {weekTotalPages}
                <span>pages read</span>
              </>
            )}
            {timeframe === 'month' && (
              <>
                {monthDaysLogged} of {monthTotalDays}
                <span>days active</span>
              </>
            )}
            {timeframe === 'year' && (
              <>
                {completedThisYear}
                <span>{completedThisYear === 1 ? 'book completed' : 'books completed'}</span>
              </>
            )}
          </div>
        </div>

        <div className="timeframe-switch" role="tablist" aria-label="Reading graph timeframe">
          {(['week', 'month', 'year'] as Timeframe[]).map(tf => (
            <button
              key={tf}
              type="button"
              role="tab"
              aria-selected={timeframe === tf}
              onClick={() => setTimeframe(tf)}
              className={`timeframe-btn ${timeframe === tf ? 'active' : ''}`}
            >
              {tf === 'week' ? 'Week' : tf === 'month' ? 'Month' : 'Year'}
            </button>
          ))}
        </div>
      </div>

      {/* PANE 1: WEEKLY PAGES BAR CHART */}
      {timeframe === 'week' && (
        <>
          <div className="week-bar-chart">
            {weekTotalPages > 0 && (
              <div
                className="week-avg-rule"
                style={{
                  top: `${16 + Math.max(8, Math.min(68, Math.round((1 - weekAvgPages / weekMaxPages) * 66)))}px`,
                }}
              >
                <span>avg {weekAvgPages}p</span>
              </div>
            )}
            <div className="week-bars-grid" role="list" aria-label="Pages read each day this week">
              {weekDays.map(day => {
                const barPct =
                  day.pages > 0
                    ? Math.max(14, Math.round((day.pages / weekMaxPages) * 100))
                    : 0;
                return (
                  <div
                    key={day.dateStr}
                    role="listitem"
                    className={`week-bar-col ${day.isToday ? 'today' : ''} ${day.logged ? 'logged' : ''} ${day.isFuture ? 'future' : ''}`}
                    title={
                      day.pages > 0
                        ? `${day.full}: ${day.pages} pages`
                        : `${day.full}: No pages logged`
                    }
                  >
                    <span className="week-bar-val">
                      {day.pages > 0 ? day.pages : ''}
                    </span>
                    <div className="week-bar-track">
                      {barPct > 0 && (
                        <div
                          className="week-bar-fill"
                          style={{ height: `${barPct}%` }}
                        />
                      )}
                    </div>
                    <span className="week-bar-day">{day.short}</span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="graph-card-meta-footer">
            {weekTotalPages > 0 ? (
              <span>
                {weekActiveDays} of {elapsedWeekDays} {elapsedWeekDays === 1 ? 'day' : 'days'} active · avg {weekAvgPages}p/day
              </span>
            ) : (
              <span>Update your page count on a book to track daily pages.</span>
            )}
          </div>
        </>
      )}

      {/* PANE 2: 4-WEEK HEATMAP */}
      {timeframe === 'month' && (
        <div className="month-heatmap">
          <div className="heatmap-weekdays">
            <span />
            {WEEKDAY_SHORT.map((d, i) => (
              <span key={i}>{d}</span>
            ))}
          </div>
          <div className="heatmap-rows">
            {monthRows.map(row => (
              <div key={row.label} className="heatmap-row">
                <span className="heatmap-row-label">{row.label}</span>
                {row.cells.map(cell => (
                  <button
                    key={cell.dateStr}
                    type="button"
                    disabled={cell.isFuture}
                    onClick={() =>
                      setInspectedDay(
                        cell.pages > 0
                          ? `${cell.niceDate}: ${cell.pages} pages`
                          : `${cell.niceDate}: Rest day`
                      )
                    }
                    className={`heat-cell ${cell.level > 0 ? `lvl-${cell.level}` : ''} ${cell.isToday ? 'today' : ''} ${cell.isFuture ? 'future' : ''}`}
                    aria-label={`${cell.niceDate}: ${cell.pages > 0 ? `${cell.pages} pages` : 'rest day'}`}
                    title={`${cell.niceDate}: ${cell.pages > 0 ? `${cell.pages} pages` : 'Rest day'}`}
                  />
                ))}
              </div>
            ))}
          </div>
          <div className="heatmap-footer">
            <span className="heatmap-inspect">
              {inspectedDay || 'Tap a day to inspect'}
            </span>
            <span className="heatmap-legend" aria-hidden="true">
              <span>Less</span>
              <span className="legend-sq" />
              <span className="legend-sq lvl-1" />
              <span className="legend-sq lvl-2" />
              <span className="legend-sq lvl-3" />
              <span>More</span>
            </span>
          </div>
        </div>
      )}

      {/* PANE 3: YEARLY 12-MONTH BAR CHART + FORECAST */}
      {timeframe === 'year' && (
        <div className="year-graph-pane">
          <div className="year-bars-grid" role="list" aria-label={`Books completed per month in ${currentYear}`}>
            {MONTH_SHORT.map((m, idx) => {
              const count = monthlyCompleted[idx];
              const hPct = count > 0 ? Math.max(20, Math.round((count / maxMonthBooks) * 100)) : 0;
              const isCur = idx === currentMonthIdx;
              return (
                <div
                  key={idx}
                  role="listitem"
                  className={`year-bar-col ${isCur ? 'current' : ''}`}
                  title={`${MONTH_NAMES[idx]}: ${count} ${count === 1 ? 'book' : 'books'} completed`}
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
                </div>
              );
            })}
          </div>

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
                Complete your first book of {currentYear} to see your monthly reading pace and year-end forecast.
              </p>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
