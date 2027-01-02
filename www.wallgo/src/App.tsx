import { AppRoutes } from './router/AppRoutes'
import { useAuth } from './hooks/AuthProvider'
import { usePresence } from './hooks/usePresence'
import { CookieConsent } from './components/CookieConsent'
import { CallProvider } from './hooks/CallProvider'
import { HelmetProvider } from 'react-helmet-async'

function App() {
  const { user } = useAuth()!;
  usePresence(user?.id ?? null);

  return (
    <HelmetProvider>
      <>
        <CallProvider>
          <AppRoutes />
        </CallProvider>
        <CookieConsent />
      </>
    </HelmetProvider>
  )
}

export default App
