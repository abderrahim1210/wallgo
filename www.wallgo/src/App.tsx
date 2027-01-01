import { useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { AppRoutes } from './router/AppRoutes'
import { useAuth } from './hooks/AuthProvider'
import { usePresence } from './hooks/usePresence'
import { CookieConsent } from './components/CookieConsent'

function App() {
  const { user } = useAuth()!;
  const queryClient = useQueryClient();
  usePresence(user?.id ?? null);

  useEffect(() => {
    if (!user?.id || !window.Echo) return;

    const channelName = `user.${user.id}`;
    const channel = window.Echo.private(channelName);
    channel.listen('.message.sent', () => {
      void queryClient.invalidateQueries({ queryKey: ['messages_count', user.id] });
    });

    return () => {
      channel.stopListening('.message.sent');
      window.Echo.leave(channelName);
    };
  }, [queryClient, user?.id]);

  return (
    <>
      <AppRoutes />
      <CookieConsent />
    </>
  )
}

export default App
