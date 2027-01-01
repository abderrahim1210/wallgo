import { useCallback, useEffect, useRef } from 'react'

interface useRingtoneProps {
    active: boolean;
    src?: string;
    volume?: number;
}

const useRingtone = ({
    active,
    src = '/sounds/ringback.mp3',
    volume = 0.7
}: useRingtoneProps) => {
    const audioRef = useRef<HTMLAudioElement | null>(null);

    useEffect(() => {
        const audio = new Audio(src);
        audio.src = src;
        audio.loop = true;
        audio.preload = 'auto';
        audioRef.current = audio;

        return () => {
            audio.pause();
            audio.src = '';
            audioRef.current = null;
        };
    }, [src]);

    useEffect(() => {
        const audio = audioRef.current;
        if (!audio) return;

        audio.volume = volume;
        if (!active) {
            audio.pause();
            try {
                audio.currentTime = 0;
            } catch {
                // Audio may not be ready to seek yet.
            }
            return;
        }

        let cancelled = false;
        try {
            audio.currentTime = 0;
        } catch {
            // Playback can start before metadata is available.
        }
        void audio.play().catch((error: unknown) => {
            if (cancelled || (error instanceof DOMException && error.name === 'AbortError')) return;
            console.warn('Call ringtone playback was blocked:', error);
        });
        return () => {
            cancelled = true;
            audio.pause();
            try {
                audio.currentTime = 0;
            } catch {
                // Audio may not be ready to seek yet.
            }
        }
    }, [active, volume, src]);

    return useCallback(() => {
        const audio = audioRef.current;
        if (!audio || !audio.paused) return;

        const wasMuted = audio.muted;
        audio.muted = true;
        void audio.play().then(() => {
            audio.pause();
            audio.currentTime = 0;
            audio.muted = wasMuted;
        }).catch((error: unknown) => {
            audio.muted = wasMuted;
            if (!(error instanceof DOMException && error.name === 'AbortError')) {
                console.warn('Could not unlock call ringtone playback:', error);
            }
        });
    }, []);
}

export default useRingtone