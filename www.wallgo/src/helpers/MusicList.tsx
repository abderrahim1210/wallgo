import { useEffect, useState } from "react";
import type { Track } from "../types";
import { api } from "../services/api";

type Props = {
    query: string;
    onSelect?: (track: Track) => void;
};

export default function MusicList({ query, onSelect }: Props) {
    const [tracks, setTracks] = useState<Track[]>([]);

    useEffect(() => {
        const controller = new AbortController();
        const timer = setTimeout(async () => {
            if (query.trim().length < 2) return setTracks([]);
            try {
                const res = await api.get('/music', { params: { q: query }, signal: controller.signal });
                setTracks(res.data);
            } catch {
                if (!controller.signal.aborted) setTracks([]);
            }
        }, 500);
        return () => {
            clearTimeout(timer);
            controller.abort();
        };
    }, [query]);

    return (
        <ul className="max-h-64 overflow-y-auto">
            {tracks.map((track) => (
                <li key={track.id}>
                    <button type="button" onClick={() => onSelect?.(track)} className="w-full px-3 py-2 text-left">
                        {track.name} <span className="text-sm opacity-70">· {track.artist_name}</span>
                    </button>
                </li>
            ))}
        </ul>
    );
}