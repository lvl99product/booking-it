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
              <button type="button" className="splash-signin-btn">
                Sign in
              </button>
            </SignInButton>
          )}
        </header>

        <main className="splash-main">
          <section className="splash-hero" aria-labelledby="splash-heading">
            <div className="splash-hero-copy">
              <h1 id="splash-heading" className="splash-headline">
                Keep track of what you read, and the lines worth keeping.
              </h1>
              <p className="splash-lead">
                A quiet reading log for your current shelf, yearly reading pace, and favorite passages. Start right away as a guest, or sign in to sync across devices.
              </p>

              <div className="splash-cta-group">
                {authConfigured ? (
                  <>
                    <SignUpButton mode="modal">
                      <button type="button" className="btn-primary splash-cta-primary">
                        Create free account
                      </button>
                    </SignUpButton>
                    <button
                      type="button"
                      onClick={onContinueAsGuest}
                      className="btn-secondary splash-cta-secondary"
                    >
                      Try as guest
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
            </div>

            {/* Tactile Reading-Room Bookplate Preview */}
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
                <span className="splash-pace-label">Yearly pace</span>
                <div className="splash-pace-bars">
                  {[28, 45, 32, 68, 52, 84, 40, 62].map((h, i) => (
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

          <section className="splash-features" aria-label="What you can do with Deez Books">
            <div className="splash-feature-row">
              <h2>Track active reads</h2>
              <p>
                Search books to pull covers and page counts automatically, juggle multiple reads with shelf tabs, and update your page in seconds.
              </p>
            </div>
            <div className="splash-feature-row">
              <h2>Follow your yearly pace</h2>
              <p>
                Set an annual book goal, inspect completed titles by month, and see where your current pace puts you by December.
              </p>
            </div>
            <div className="splash-feature-row">
              <h2>Save highlights and unwrap your year</h2>
              <p>
                Save highlights with page numbers, reflections, and tags—then generate a shareable 9:16 Bookmarked story card for any year.
              </p>
            </div>
          </section>
        </main>

        <footer className="splash-footer">
          <p>
            Guest mode stores everything privately in your browser. Create an account anytime to automatically move your library to the cloud, or export a JSON backup whenever you want.
          </p>
        </footer>
      </div>
    </div>
  );
}
