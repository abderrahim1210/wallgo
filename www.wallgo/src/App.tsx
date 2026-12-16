import { AppRoutes } from './router/AppRoutes'
import { useAuth } from './hooks/AuthProvider'
import { usePresence } from './hooks/usePresence'
import { CookieConsent } from './components/CookieConsent'

function App() {
  const { user } = useAuth()!;
  usePresence(user?.id ?? null);
  return (
    <>
      <AppRoutes />
      <CookieConsent />
    </>
  )
}

export default App
