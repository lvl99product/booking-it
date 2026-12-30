import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { ClerkProvider } from '@clerk/react';
import './index.css';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary';
import { CLERK_PUBLISHABLE_KEY, IS_CLERK_CONFIGURED } from './config/env';

const rootEl = document.getElementById('root')!;

createRoot(rootEl).render(
  <StrictMode>
    <ErrorBoundary>
      {IS_CLERK_CONFIGURED && CLERK_PUBLISHABLE_KEY ? (
        <ClerkProvider
          publishableKey={CLERK_PUBLISHABLE_KEY}
          afterSignOutUrl={import.meta.env.BASE_URL}
        >
          <App />
        </ClerkProvider>
      ) : (
        <App />
      )}
    </ErrorBoundary>
  </StrictMode>
);
