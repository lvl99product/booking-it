import { SignInButton, SignUpButton } from '@clerk/react';

interface SplashPageProps {
  authConfigured: boolean;
  onContinueAsGuest: () => void;
  envLabel?: string;
}

const BookmarkMark = () => (
  <svg width="24" height="24" viewBox="0 0 64 64" fill="none" aria-hidden="true">
    <rect width="64" height="64" rx="15" fill="#1E5245" />
    <rect x="13" y="12" width="38" height="40" rx="5" fill="#FDFBF5" />
    <path d="M13 17a5 5 0 0 1 5-5h4v40h-4a5 5 0 0 1-5-5V17Z" fill="#EAE4D5" />
    <path d="M35 12h10v21l-5-3.6L35 33V12Z" fill="#B63E30" />
  </svg>
);

const CheckDot = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <polyline points="20 6 9 17 4 12" />
  </svg>
);

export function SplashPage({ authConfigured, onContinueAsGuest, envLabel }: SplashPageProps) {
  return (
    <div className="splash-page">
      <div className="splash-sheet">
        <header className="splash-header">
          <div className="splash-brand">
            <BookmarkMark />
            <span className="splash-brand-name">Deez Books</span>
            {envLabel && <span className="env-pill">{envLabel}</span>}
          </div>

          {authConfigured && (
            <SignInButton mode="modal">
              <button type="button" className="splash-login-btn">
                Log in
              </button>
            </SignInButton>
          )}
        </header>

        <main className="splash-main">
          <section className="splash-hero" aria-labelledby="splash-heading">
            <div className="splash-hero-copy">
              <h1 id="splash-heading" className="splash-headline">
                Track what you read. Keep what sticks.
              </h1>
              <p className="splash-lead">
                A quiet, private reading log for your active shelf, yearly pace, and favorite highlights—without feeds, ads, or noise.
              </p>

              <ul className="splash-cvp-list" aria-label="Core benefits">
                <li>
                  <span className="splash-cvp-icon"><CheckDot /></span>
                  <span><strong>Pages &amp; pace</strong> — auto covers, shelf tabs, and yearly goal tracking</span>
                </li>
                <li>
                  <span className="splash-cvp-icon"><CheckDot /></span>
                  <span><strong>Searchable highlights</strong> — save passages, reflections, and tags in seconds</span>
                </li>
                <li>
                  <span className="splash-cvp-icon"><CheckDot /></span>
                  <span><strong>Year in review</strong> — unwrap a shareable 9:16 Bookmarked story card</span>
                </li>
              </ul>

              <div className="splash-cta-block">
                <div className="splash-cta-group">
                  {authConfigured ? (
                    <>
                      <SignUpButton mode="modal">
                        <button type="button" className="btn-primary splash-cta-primary">
                          Sign up free
                        </button>
                      </SignUpButton>
                      <button
                        type="button"
                        onClick={onContinueAsGuest}
                        className="btn-secondary splash-cta-secondary"
                      >
                        Continue as guest
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={onContinueAsGuest}
                      className="btn-primary splash-cta-primary"
                    >
                      Open reading log
                    </button>
                  )}
                </div>
                <p className="splash-note">
                  No account required to start—sign up anytime to sync your library across devices.
                </p>
              </div>
            </div>

            {/* Compact Tactile Reading-Room Bookplate Preview */}
            <aside className="splash-bookplate" aria-label="Sample reading card preview">
              <div className="splash-bookplate-ribbon" aria-hidden="true" />
              <div className="splash-bookplate-top">
                <div className="splash-mini-cover" aria-hidden="true">
                  <span className="splash-mini-cover-title">The Left Hand of Darkness</span>
                  <span className="splash-mini-cover-author">Ursula K. Le Guin</span>
                </div>
                <div className="splash-bookplate-meta">
                  <div className="splash-bookplate-title">The Left Hand of Darkness</div>
                  <div className="splash-bookplate-author">Ursula K. Le Guin</div>
                  <div className="splash-bookplate-progress">
                    <div className="splash-bookplate-progress-row">
                      <span>Page 186 of 304</span>
                      <strong>61%</strong>
                    </div>
                    <div className="progress-bar-container">
                      <div className="progress-bar-fill" style={{ width: '61%' }} />
                    </div>
                  </div>
                </div>
              </div>

              <blockquote className="splash-bookplate-quote">
                &ldquo;Light is the left hand of darkness and darkness the right hand of light.&rdquo;
              </blockquote>

              <div className="splash-bookplate-pace" aria-hidden="true">
                <span className="splash-pace-label">Yearly pace · 14 of 20 completed</span>
                <div className="splash-pace-bars">
                  {[28, 48, 34, 70, 52, 86, 42, 64].map((h, i) => (
                    <span
                      key={i}
                      className={`splash-pace-bar ${i === 5 ? 'is-peak' : ''}`}
                      style={{ height: `${h}%` }}
                    />
                  ))}
                </div>
              </div>
            </aside>
          </section>
        </main>
      </div>
    </div>
  );
}
