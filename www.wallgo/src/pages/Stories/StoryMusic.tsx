import { useEffect, useRef, useState } from 'react';
import { Music, Pause, Play, Search, X } from 'lucide-react';
import MusicList from '../../helpers/MusicList';
import { t } from 'i18next';
import type { Track } from '../../types';

type Props = { value: Track | null; onChange: (track: Track | null) => void };

export default function StoryMusic({ value, onChange }: Props) {
    const [query, setQuery] = useState('');
    const [playing, setPlaying] = useState(false);
    const [progress, setProgress] = useState(0);
    const audioRef = useRef<HTMLAudioElement>(null);

    useEffect(() => setProgress(0), [value?.id]);

    const toggle = () => {
        const audio = audioRef.current;
        if (!audio) return;
        if (audio.paused) audio.play();
        else audio.pause();
    };

    if (!value) {
        return (
            <div className="rounded-2xl border border-slate-200 bg-white p-2 dark:border-slate-700 dark:bg-slate-900">
                <div className="flex items-center gap-2 px-2">
                    <Search className="h-4 w-4 text-[var(--special-purple)]" />
                    <input
                        type="search"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()}
                        placeholder={t('common.searchMusic')}
                        className="w-full bg-transparent py-1.5 text-sm text-slate-900 outline-none placeholder:text-slate-400 dark:text-slate-100"
                    />
                </div>
                <MusicList query={query} onSelect={onChange} />
            </div>
        );
    }

    return (
        <div className="overflow-hidden rounded-2xl border border-[var(--special-purple)]/30 bg-[var(--special-purple)]/8">
            <audio
                ref={audioRef}
                src={value.audio}
                autoPlay
                loop
                onPlay={() => setPlaying(true)}
                onPause={() => setPlaying(false)}
                onTimeUpdate={(e) => setProgress((e.currentTarget.currentTime / e.currentTarget.duration) * 100 || 0)}
            />
            <div className="flex items-center gap-3 p-3">
                <button
                    type="button"
                    onClick={toggle}
                    aria-label={playing ? 'Pause' : 'Play'}
                    className="relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[var(--special-purple)] text-white shadow-md shadow-[var(--special-purple)]/30"
                >
                    {value.image ? (
                        <img src={value.image} alt="" className="absolute inset-0 h-full w-full object-cover brightness-50" />
                    ) : (
                        <Music className="absolute h-6 w-6 opacity-20" />
                    )}
                    {playing ? <Pause className="relative h-5 w-5" /> : <Play className="relative h-5 w-5" />}
                </button>
                <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-slate-800 dark:text-slate-100">{value.name}</p>
                    <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                        {value.artist_name} ·{' '}
                        <a href={value.shareurl} target="_blank" rel="noreferrer" className="font-semibold text-[var(--special-purple)]">
                            Jamendo
                        </a>
                    </p>
                </div>
                <button
                    type="button"
                    onClick={() => onChange(null)}
                    aria-label="Remove music"
                    className="rounded-full p-1.5 text-slate-400 transition hover:bg-rose-500/10 hover:text-rose-500"
                >
                    <X className="h-4 w-4" />
                </button>
            </div>
            <div dir="ltr" className="h-1 bg-[var(--special-purple)]/15">
                <div className="h-full bg-[var(--special-purple)]" style={{ width: `${progress}%` }} />
            </div>
        </div>
    );
}