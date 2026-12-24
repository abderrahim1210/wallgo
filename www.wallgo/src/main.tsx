import React, { Suspense } from 'react'
import { createRoot } from 'react-dom/client'
const App = React.lazy(() => import('./App.tsx'));
import './index.css';
import './config/i18n.ts';
import './services/echo.ts';
import { BrowserRouter } from 'react-router-dom'
import { ModalProvider } from './hooks/ModalProvider.tsx'
import { AuthProvider } from './hooks/AuthProvider.tsx'
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client'
import { queryClient, persister } from './services/queryClient'
import { ThemeProvider } from './hooks/useDarkMode'
import { LoadingFallback } from './components/LoadingFallback.tsx';

createRoot(document.getElementById('root')!).render(
  <>
    <ThemeProvider>
      <PersistQueryClientProvider client={queryClient} persistOptions={{persister, maxAge: 86_400_000}}>
        <BrowserRouter>
          <AuthProvider>
            <ModalProvider>
              <Suspense fallback={<LoadingFallback />}>
                <App />
              </Suspense>
            </ModalProvider>
          </AuthProvider>
        </BrowserRouter>
      </PersistQueryClientProvider>
    </ThemeProvider>
  </>,
)
