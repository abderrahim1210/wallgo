import { useMemo, useRef } from 'react';
import { useAuth } from '../../hooks/AuthProvider';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../services/api';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Play, Plus, Type } from 'lucide-react';
import type { Story } from '../../types';
import { t } from 'i18next';

const EMPTY_STORIES: Story[] = [];

interface GroupedStories {
  key: string;
  id: number | string;
  userName: string;
  avatarUrl?: string | null;
  isPage: boolean;
  stories: Story[];
}

interface StoryMediaPreviewProps {
  story: Story;
  alt: string;
  className: string;
}

const StoryMediaPreview = ({ story, alt, className }: StoryMediaPreviewProps) => (
  story.type === 'video' ? (
    <video
      src={story.media_url}
      aria-label={alt}
      muted
      preload="metadata"
      className={className}
    />
  ) : (
    <img
      src={story.media_url}
      alt={alt}
      loading="lazy"
      className={className}
    />
  )
);

const StoriesBar = () => {
  const { user } = useAuth()!;
  const navigate = useNavigate();
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const fetchStories = async () => {
    const res = await api.get('/stories/', {
      withCredentials: true,
      withXSRFToken: true,
    });
    if (res.data?.success) return res.data;
    return { my_stories: [], friends_stories: [], pages_stories: [] };
  };

  const { data, isLoading, isError } = useQuery({
    queryKey: [`stories-${user?.id}-all`],
    queryFn: fetchStories,
    enabled: Boolean(user?.id),
  });

  const myStories: Story[] = data?.my_stories ?? [];
  const rawFriendsStories: Story[] = data?.friends_stories ?? EMPTY_STORIES;
  const rawPagesStories: Story[] = data?.pages_stories ?? EMPTY_STORIES;

  const groupedFriends = useMemo<GroupedStories[]>(() => {
    const map = new Map<string, GroupedStories>();

    for (const story of rawFriendsStories) {
      const friendUser = story.user;
      const friendId = friendUser?.id ?? story.user_id;
      if (!friendId) continue;

      const key = `user:${friendId}`;
      if (!map.has(key)) {
        map.set(key, {
          key,
          id: friendId,
          userName: friendUser?.name ?? 'User',
          avatarUrl: friendUser?.avatar_url ?? null,
          isPage: false,
          stories: [],
        });
      }

      map.get(key)!.stories.push(story);
    }

    for (const story of rawPagesStories) {
      const page = story.page;
      if (!page?.id) continue;

      const key = `page:${page.id}`;
      if (!map.has(key)) {
        map.set(key, {
          key,
          id: page.id,
          userName: page.name,
          avatarUrl: page.logo_url,
          isPage: true,
          stories: [],
        });
      }

      map.get(key)!.stories.push(story);
    }

    return Array.from(map.values()).sort((a, b) => {
      const aHasUnseen = a.stories.some((s) => !s.is_seen);
      const bHasUnseen = b.stories.some((s) => !s.is_seen);
      if (aHasUnseen === bHasUnseen) return 0;
      return aHasUnseen ? -1 : 1;
    });
  }, [rawFriendsStories, rawPagesStories]);

  const onSelect = (id: number | string) => {
    navigate(`/story/${id}`);
  };

  const onCreateStory = () => {
    navigate('/create_story');
  };

  const scrollByAmount = (direction: 'left' | 'right') => {
    if (!scrollRef.current) return;
    scrollRef.current.scrollBy({
      left: direction === 'left' ? -320 : 320,
      behavior: 'smooth',
    });
  };

  const latestMyStory = myStories[myStories.length - 1];

  const handleMyStoryClick = () => {
    if (myStories.length > 0) {
      onSelect(user.id);
      return;
    }
    onCreateStory();
  };

  if (isLoading) {
    return (
      <div className="flex gap-3 overflow-hidden rounded-2xl border border-slate-200/80 bg-[#f6f8fb] p-3 dark:border-slate-800 dark:bg-[#131822]">
        {Array.from({ length: 5 }).map((_, idx) => (
          <div
            key={idx}
            className="h-52 w-32 shrink-0 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800"
          />
        ))}
      </div>
    );
  }

  if (isError) {
    return null;
  }

  return (
    <section
      aria-label="Stories"
      className="relative rounded-2xl border border-slate-200/85 bg-[#f6f8fb] p-3 shadow-sm dark:border-slate-800 dark:bg-[#131822]"
    >
      <button
        type="button"
        onClick={() => scrollByAmount('left')}
        aria-label="Scroll stories left"
        className="absolute left-2 top-1/2 z-20 hidden h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border border-slate-200 bg-white/95 text-slate-700 shadow-md transition hover:scale-105 hover:text-[var(--special-purple)] dark:border-slate-700 dark:bg-slate-900/95 dark:text-slate-200 md:flex"
      >
        <ChevronLeft className="h-4 w-4" />
      </button>

      <button
        type="button"
        onClick={() => scrollByAmount('right')}
        aria-label="Scroll stories right"
        className="absolute right-2 top-1/2 z-20 hidden h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border border-slate-200 bg-white/95 text-slate-700 shadow-md transition hover:scale-105 hover:text-[var(--special-purple)] dark:border-slate-700 dark:bg-slate-900/95 dark:text-slate-200 md:flex"
      >
        <ChevronRight className="h-4 w-4" />
      </button>

      <div
        ref={scrollRef}
        className="flex gap-3 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        <div className="group relative flex h-52 w-32 shrink-0 flex-col justify-end overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:border-[var(--special-purple)]/50 dark:border-slate-800 dark:bg-[#19202e]">
          <button
            type="button"
            onClick={handleMyStoryClick}
            className="relative flex h-full w-full flex-col justify-end text-left focus:outline-none"
          >
            {latestMyStory?.type === 'text' ? (
              <div
                className={`absolute inset-0 flex items-center justify-center p-3 text-center ${latestMyStory.gradient_class ??
                  'bg-gradient-to-br from-[var(--special-purple)] via-blue-600 to-indigo-700'
                  }`}
              >
                <p className="line-clamp-4 text-xs font-semibold text-white">
                  {latestMyStory.text_content}
                </p>
              </div>
            ) : latestMyStory?.media_url ? (
              <StoryMediaPreview
                story={latestMyStory}
                alt={user?.name ?? t('story.yourStory')}
                className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
              />
            ) : (
              <div className="absolute inset-0 bg-gradient-to-b from-[var(--special-purple)]/12 via-slate-100 to-slate-200 dark:from-[var(--special-purple)]/15 dark:via-slate-900 dark:to-slate-950" />
            )}

            <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/10 via-transparent to-black/75" />

            <div className="relative z-10 p-2.5 text-white">
              <p className="line-clamp-1 text-xs font-semibold">
                {myStories.length > 0 ? t('story.yourStory') : t('story.createStory')}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onCreateStory();
            }}
            aria-label="Create story"
            className="absolute bottom-2.5 right-2.5 z-20 flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-[var(--special-purple)] text-white shadow-md transition hover:scale-110 dark:border-[#19202e]"
          >
            <Plus className="h-4 w-4 stroke-[2.5]" />
          </button>
        </div>

        {groupedFriends.map((group) => {
          const firstStory =
            group.stories.find((s) => !s.is_seen) ?? group.stories[0];
          const hasUnseen = group.stories.some((s) => !s.is_seen);

          return (
            <button
              key={group.key}
              type="button"
              onClick={() => navigate(group.isPage ? `/story/page/${group.id}` : `/story/${group.id}`)}
              className="group relative flex h-52 w-32 shrink-0 flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/85 bg-white text-left shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:border-[var(--special-purple)]/50 hover:shadow-lg hover:shadow-[var(--special-purple)]/10 focus:outline-none focus:ring-2 focus:ring-[var(--special-purple)] dark:border-slate-800 dark:bg-[#19202e]"
            >
              {firstStory?.type === 'text' ? (
                <div
                  className={`flex h-full w-full items-center justify-center p-3 text-center transition-transform duration-500 group-hover:scale-105 ${firstStory.gradient_class ??
                    'bg-gradient-to-br from-[var(--special-purple)] via-blue-600 to-indigo-700'
                    }`}
                >
                  <p className="line-clamp-4 text-xs font-semibold leading-snug text-white drop-shadow">
                    {firstStory.text_content}
                  </p>
                </div>
              ) : firstStory?.media_url ? (
                <StoryMediaPreview
                  story={firstStory}
                  alt={`${group.userName}'s story`}
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
              ) : (
                <div className="h-full w-full bg-slate-800" />
              )}

              <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/45 via-transparent to-black/80" />

              <div className="relative z-10 flex items-start justify-between p-2">
                <div
                  className={`h-11 w-11 overflow-hidden rounded-full p-[2.5px] ${hasUnseen
                      ? 'bg-[var(--special-purple)] dark:bg-[#3898ff]'
                      : 'bg-slate-300 dark:bg-slate-700'
                    }`}
                >
                  <img
                    src={group.avatarUrl ?? '/icons/avatar1.svg'}
                    alt={group.userName}
                    className="h-full w-full rounded-full object-cover"
                  />
                </div>

                {(firstStory?.type === 'video' || firstStory?.type === 'text') && (
                  <span className="mt-1 flex h-6 w-6 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-sm">
                    {firstStory.type === 'video' && (
                      <Play className="h-3 w-3 fill-current" />
                    )}
                    {firstStory.type === 'text' && <Type className="h-3 w-3" />}
                  </span>
                )}
              </div>

              <div className="relative z-10 p-2.5 text-white">
                <p className="line-clamp-1 text-xs font-semibold tracking-tight drop-shadow-sm">
                  {group.userName}
                </p>
                {group.isPage && (
                  <p className="text-[10px] font-medium text-white/75">{t('common.pages')}</p>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
};

export default StoriesBar;