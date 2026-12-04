import React from 'react'
import type { Story } from '../../types'
import { Eye, Play, Type } from 'lucide-react';

interface StoryCardProps {
    story: Story;
    onSelect?: (story: Story) => void;
}

const StoryCard = ({ story, onSelect }: StoryCardProps) => {
    return (
        <article
            onClick={() => onSelect?.(story)}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelect?.(story);
                }
            }}
            className="group relative h-60 w-36 shrink-0 cursor-pointer select-none overflow-hidden rounded-2xl bg-[#f6f8fb] shadow-sm ring-1 ring-slate-200/80 transition-all duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-[#0078ff]/15 focus:outline-none focus:ring-2 focus:ring-[#0078ff] dark:bg-[#131822] dark:ring-slate-800/90"
        >
            {story.type === 'text' ? (
                <div
                    className={`flex h-full w-full items-center justify-center p-3.5 text-center transition-transform duration-500 group-hover:scale-105 bg-gradient-to-br from-[#0078ff] via-blue-600 to-indigo-700`}
                >
                    <p className="line-clamp-5 text-sm font-semibold leading-snug text-white drop-shadow">
                        {story.text_content}
                    </p>
                </div>
            ) : (
                <img
                    src={story.media_url}
                    alt={`${story.user?.username}'s story`}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                />
            )}

            <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/50 via-transparent to-black/75" />

            <div className="relative z-10 flex items-start justify-between p-2.5">
                <div
                    className={`rounded-full p-[2.5px] transition-transform duration-300 group-hover:scale-105 ${story.hasUnseen
                        ? 'bg-gradient-to-tr from-[#0078ff] via-sky-400 to-cyan-300 shadow-[0_0_12px_rgba(0,120,255,0.65)]'
                        : 'bg-white/40 dark:bg-slate-500/50'
                        }`}
                >
                    <div className="h-8 w-8 overflow-hidden rounded-full bg-slate-900 ring-1 ring-black/20">
                        <img
                            src={story.user?.avatar_url}
                            alt={story.user?.username}
                            className="h-full w-full object-cover"
                        />
                    </div>
                </div>

                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-md">
                    {story.type === 'video' && <Play className="h-3 w-3 fill-current" />}
                    {story.type === 'text' && <Type className="h-3 w-3" />}
                    {story.type === 'image' && (
                        <span className="h-2 w-2 rounded-full bg-[#3898ff]" />
                    )}
                </span>
            </div>

            <div className="absolute inset-x-0 bottom-0 z-10 flex flex-col gap-1 p-2.5 text-white">
                <div className="flex items-center justify-between gap-1 text-[10px] text-white/80">
                    <span>{story.created_at}</span>
                    {typeof story.views_count === 'number' && (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-black/40 px-1.5 py-0.5 backdrop-blur-sm">
                            <Eye className="h-2.5 w-2.5" />
                            {story.views_count}
                        </span>
                    )}
                </div>
                <p className="line-clamp-1 text-xs font-semibold tracking-tight drop-shadow-sm">
                    {story.user?.username}
                </p>
            </div>
        </article>
    )
}

export default StoryCard