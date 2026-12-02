import React, { useEffect, useRef } from 'react'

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
        if (!active){
            if (audioRef.current){
                audioRef.current.pause();
                audioRef.current.currentTime = 0;
            }
            return;
        }

        const audio = audioRef.current ?? new Audio(src);
        audio.src = src;
        audio.loop = true;
        audio.volume = volume;
        audioRef.current = audio;

        void audio.play().catch(() => {
            //
        })

        return () => {
            audio.pause();
            audio.currentTime = 0;
        }
    },[active,src,volume]);
}

export default useRingtone