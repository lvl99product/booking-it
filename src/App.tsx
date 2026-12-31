import React, { useState, useRef, useEffect } from 'react';
import { SignInButton, UserButton } from '@clerk/react';
import { AppProvider } from './context/AppContext';
import { useAppContext } from './context/useAppContext';
import { HomeTab } from './components/HomeTab';
import { HighlightsTab } from './components/HighlightsTab';
import { LibraryTab } from './components/LibraryTab';
import { ToastContainer } from './components/Toast';
import { ConfirmDialog } from './components/ConfirmDialog';
import { MigrationModal } from './components/MigrationModal';
import { OnboardingModal } from './components/OnboardingModal';
import { BookFinishedModal } from './components/BookFinishedModal';
import { BookDetailDrawer } from './components/BookDetailDrawer';
import { SplashPage } from './components/SplashPage';
import { BrandLogo } from './components/BrandLogo';
import { ENABLE_DEV_TOOLS, ENV_BADGE_LABEL, IS_CLERK_CONFIGURED } from './config/env';

// ---- SVG Icons ----
const HomeIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
    <polyline points="9 22 9 12 15 12 15 22" />
  </svg>
);

const HighlightsIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1-2.5-2.5Z" />
    <path d="M8 7h8" /><path d="M8 11h6" />
  </svg>
);

const LibraryIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
    <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
  </svg>
);

const MoreIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="1" />
    <circle cx="19" cy="12" r="1" />
    <circle cx="5" cy="12" r="1" />
  </svg>
);

const ExportIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
    <polyline points="17 8 12 3 7 8" />
    <line x1="12" x2="12" y1="3" y2="15" />
  </svg>
);

const ImportIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
    <polyline points="7 10 12 15 17 10" />
    <line x1="12" x2="12" y1="15" y2="3" />
  </svg>
);

const DatabaseIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <ellipse cx="12" cy="5" rx="9" ry="3" />
    <path d="M3 5v14a9 3 0 0 0 18 0V5" />
    <path d="M3 12a9 3 0 0 0 18 0" />
  </svg>
);

const ResetIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
    <path d="M3 3v5h5" />
  </svg>
);

const GuideIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="10" />
    <polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76" />
  </svg>
);

type TabId = 'home' | 'highlights' | 'library';

function AppShell() {
  const [activeTab, setActiveTab] = useState<TabId>('home');
  const [menuOpen, setMenuOpen] = useState(false);
  const [editingBookId, setEditingBookId] = useState<string | null>(null);
  const mainRef = useRef<HTMLElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const {
    isAuthLoaded,
    isSignedIn,
    isSyncingCloud,
    storageMode,
    hasEnteredGuestMode,
    enterGuestMode,
    books,
    quotes,
    handleExport,
    handleImport,
    showDiscoveryQuotes,
    toggleDiscoveryQuotes,
    openOnboarding,
    showConfirm,
    resetToStarter,
    resetToTestData,
  } = useAppContext();

  const editingBook = editingBookId ? books.find(b => b.id === editingBookId) || null : null;

  // Scroll to top on tab change
  useEffect(() => {
    mainRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  }, [activeTab]);

  // Close header menu on outside click or Escape
  useEffect(() => {
    if (!menuOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  // Handle virtual keyboard viewport adjustments on mobile
  const [viewportStyle, setViewportStyle] = useState<React.CSSProperties>({});

  useEffect(() => {
    if (!window.visualViewport) return;

    const handleViewportChange = () => {
      const vv = window.visualViewport;
      if (vv && window.innerWidth < 480) {
        setViewportStyle({
          height: `${vv.height}px`,
          top: `${vv.offsetTop}px`,
          position: 'absolute',
        });
      } else {
        setViewportStyle({});
      }
    };

    window.visualViewport.addEventListener('resize', handleViewportChange);
    window.visualViewport.addEventListener('scroll', handleViewportChange);
    handleViewportChange();

    return () => {
      window.visualViewport?.removeEventListener('resize', handleViewportChange);
      window.visualViewport?.removeEventListener('scroll', handleViewportChange);
    };
  }, []);

  // Smoothly scroll focused form fields into view on mobile keyboards
  useEffect(() => {
    const handleFocusIn = (e: FocusEvent) => {
      const target = e.target as HTMLElement;
      if (!target) return;

      const isInput =
        target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT';
      if (isInput) {
        setTimeout(() => {
          target.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 250);
      }
    };

    document.addEventListener('focusin', handleFocusIn);
    return () => {
      document.removeEventListener('focusin', handleFocusIn);
    };
  }, []);

  if (!isAuthLoaded) {
    return (
      <div className="app-boot-screen" role="status" aria-label="Loading no folded corners">
        <BrandLogo variant="mark" size={44} />
        <span className="app-boot-logo">no folded corners</span>
      </div>
    );
  }

  const shouldShowSplash =
    !isSignedIn && !hasEnteredGuestMode && books.length === 0 && quotes.length === 0;

  if (shouldShowSplash) {
    return (
      <>
        <SplashPage
          authConfigured={IS_CLERK_CONFIGURED}
          onContinueAsGuest={enterGuestMode}
          envLabel={ENV_BADGE_LABEL}
        />
        <ToastContainer />
      </>
    );
  }

  const handleRequestSampleData = () => {
    setMenuOpen(false);
    if (books.length === 0 && quotes.length === 0) {
      resetToTestData();
      return;
    }
    showConfirm({
      title: 'Replace library with sample data?',
      message: `This will replace your current ${books.length} ${books.length === 1 ? 'book' : 'books'} and ${quotes.length} ${quotes.length === 1 ? 'highlight' : 'highlights'} with sample data.`,
      confirmLabel: 'Load sample library',
      isDanger: true,
      onConfirm: resetToTestData,
    });
  };

  const handleRequestReset = () => {
    setMenuOpen(false);
    showConfirm({
      title: 'Clear your entire library?',
      message:
        storageMode === 'cloud'
          ? 'This will permanently delete all synced books, highlights, and goals from your account. Export a JSON backup first if you want a copy.'
          : 'This will permanently remove all books, highlights, and goals saved in this browser. Export a JSON backup first if you want a copy.',
      confirmLabel: 'Clear library',
      isDanger: true,
      onConfirm: resetToStarter,
    });
  };

  const showSampleDataOption = ENABLE_DEV_TOOLS || books.length === 0;

  const tabs: { id: TabId; label: string; icon: React.ReactNode }[] = [
    { id: 'home', label: 'Home', icon: <HomeIcon /> },
    { id: 'highlights', label: 'Highlights', icon: <HighlightsIcon /> },
    { id: 'library', label: 'Library', icon: <LibraryIcon /> },
  ];

  return (
    <div className="app-container" style={viewportStyle}>
      <header className="app-header">
        <div className="app-logo-group">
          <BrandLogo variant="mark" size={24} className="app-logo-mark" />
          <h1 className="app-logo">no folded corners</h1>
          {ENV_BADGE_LABEL && <span className="env-pill">{ENV_BADGE_LABEL}</span>}
          {isSyncingCloud && (
            <span className="sync-status-pill" role="status">
              Syncing…
            </span>
          )}
        </div>

        <div className="header-actions" ref={menuRef}>
          {IS_CLERK_CONFIGURED && (
            isSignedIn ? (
              <div className="header-user-btn">
                <UserButton />
              </div>
            ) : (
              <SignInButton mode="modal">
                <button
                  type="button"
                  className="header-sync-cta"
                  title="Sign in to sync your library across devices"
                >
                  Sign in to sync
                </button>
              </SignInButton>
            )
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept=".json"
            onChange={e => {
              handleImport(e);
              e.target.value = '';
              setMenuOpen(false);
            }}
            style={{ display: 'none' }}
          />
          <button
            type="button"
            onClick={() => setMenuOpen(prev => !prev)}
            className="action-btn header-action-btn"
            title="Backup and options"
            aria-label="Backup and options"
            aria-expanded={menuOpen}
            aria-haspopup="menu"
          >
            <MoreIcon />
          </button>

          {menuOpen && (
            <div className="header-menu-popover" role="menu">
              <div className="header-menu-status">
                {storageMode === 'cloud' ? 'Synced to your account' : 'Guest mode · Saved locally'}
              </div>

              <div className="header-menu-divider" />
              <div className="header-menu-label">Preferences</div>
              <button
                type="button"
                role="menuitemcheckbox"
                aria-checked={showDiscoveryQuotes}
                className="header-menu-item header-menu-toggle"
                onClick={toggleDiscoveryQuotes}
              >
                <span className="header-menu-toggle-text">
                  <span>Discovery quotes</span>
                  <small>Show on Highlights</small>
                </span>
                <span
                  className={`toggle-pill ${showDiscoveryQuotes ? 'on' : ''}`}
                  aria-hidden="true"
                >
                  <span className="toggle-pill-thumb" />
                </span>
              </button>

              <div className="header-menu-divider" />
              <div className="header-menu-label">Backup</div>
              <button
                type="button"
                role="menuitem"
                className="header-menu-item"
                onClick={() => {
                  handleExport();
                  setMenuOpen(false);
                }}
              >
                <ExportIcon />
                <span>Export JSON backup</span>
              </button>
              <button
                type="button"
                role="menuitem"
                className="header-menu-item"
                onClick={() => fileInputRef.current?.click()}
              >
                <ImportIcon />
                <span>Import JSON backup</span>
              </button>

              <div className="header-menu-divider" />
              <div className="header-menu-label">Library tools</div>
              <button
                type="button"
                role="menuitem"
                className="header-menu-item"
                onClick={() => {
                  openOnboarding();
                  setMenuOpen(false);
                }}
              >
                <GuideIcon />
                <span>Replay walkthrough</span>
              </button>
              {showSampleDataOption && (
                <button
                  type="button"
                  role="menuitem"
                  className="header-menu-item"
                  onClick={handleRequestSampleData}
                >
                  <DatabaseIcon />
                  <span>Load sample library</span>
                </button>
              )}
              <button
                type="button"
                role="menuitem"
                className="header-menu-item header-menu-item--danger"
                onClick={handleRequestReset}
              >
                <ResetIcon />
                <span>Clear library</span>
              </button>
            </div>
          )}
        </div>
      </header>

      <main className="main-content" ref={mainRef}>
        {activeTab === 'home' && <HomeTab />}
        {activeTab === 'highlights' && <HighlightsTab />}
        {activeTab === 'library' && <LibraryTab />}
      </main>

      <nav className="bottom-nav" aria-label="Main navigation">
        {tabs.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`nav-item ${activeTab === tab.id ? 'active' : ''}`}
            aria-label={tab.label}
            aria-current={activeTab === tab.id ? 'page' : undefined}
          >
            {tab.icon}
            <span>{tab.label}</span>
          </button>
        ))}
      </nav>

      <ToastContainer />
      <ConfirmDialog />
      <MigrationModal />
      <OnboardingModal />
      <BookFinishedModal onEditDetails={id => setEditingBookId(id)} />
      {editingBook && (
        <BookDetailDrawer book={editingBook} onClose={() => setEditingBookId(null)} />
      )}
    </div>
  );
}

function App() {
  return (
    <AppProvider>
      <AppShell />
    </AppProvider>
  );
}

export default App;
