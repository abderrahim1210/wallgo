import { AppRoutes } from './router/AppRoutes'
import { useAuth } from './hooks/AuthProvider'
import { usePresence } from './hooks/usePresence'
import { CookieConsent } from './components/CookieConsent'
import { CallProvider } from './hooks/CallProvider'

function App() {
  const { user } = useAuth()!;
  usePresence(user?.id ?? null);

  return (
    <>
      <CallProvider>
        <AppRoutes />
      </CallProvider>
      <CookieConsent />
    </>
  )
}

export default App
