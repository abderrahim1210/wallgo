import { QueryClient } from "@tanstack/react-query";
import { createSyncStoragePersister } from '@tanstack/query-sync-storage-persister';

export const queryClient = new QueryClient({
    defaultOptions:{
        queries:{staleTime:60_000, gcTime:86_400_000, refetchOnWindowFocus:false},
    },
});

export const persister = createSyncStoragePersister({storage: window.localStorage});

export const clearUserCache = () => {
  queryClient.removeQueries({ predicate: (q) => q.queryKey[0] !== 'user' });
  persister.removeClient();
};