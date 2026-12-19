import { useCallback, useEffect, useState } from 'react';
import {
    getContentPreference,
    interested,
    type ContentPreferenceStatus,
} from '../helpers/interestsFunc';

type ContentType = 'posts' | 'reels';

export function useContentPreference(type: ContentType, id: number, enabled = true) {
    const key = `${type}:${id}`;
    const [loadedPreference, setLoadedPreference] = useState<{
        key: string;
        status: ContentPreferenceStatus | null;
    } | null>(null);
    const status = loadedPreference?.key === key ? loadedPreference.status : undefined;

    useEffect(() => {
        if (!enabled) {
            return;
        }

        let cancelled = false;

        getContentPreference(type, id)
            .then((preference) => {
                if (!cancelled) {
                    setLoadedPreference({ key, status: preference });
                }
            })
            .catch((error: unknown) => {
                console.error('Could not load content preference', error);
                if (!cancelled) {
                    setLoadedPreference({ key, status: null });
                }
            });

        return () => {
            cancelled = true;
        };
    }, [enabled, id, key, type]);

    const setPreference = useCallback(async (preference: ContentPreferenceStatus) => {
        const saved = await interested(type, preference, id);
        if (saved) {
            setLoadedPreference({ key, status: preference });
        }
        return saved;
    }, [id, key, type]);

    return { status, setPreference };
}
