import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Pause, Play, Send, X } from 'lucide-react';
import { api } from '../../services/api';
import type { Story } from '../../types';

interface StoryViewerProps {
  storiesList?: Story[];
  user_id:number;
  onReact?: (storyId: number | string) => void;
}

const DEFAULT_DURATION_MS = 5000;

export const StoryViewer: React.FC<StoryViewerProps> = ({
  storiesList,
  user_id,
  onReact,
}) => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [activeIndex, setActiveIndex] = useState<number>(0);
  const [progress, setProgress] = useState<number>(0);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [isReacted, setIsReacted] = useState<boolean>(false);
  const [replyText, setReplyText] = useState<string>('');

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const markedSeenIds = useRef<Set<string | number>>(new Set());

  const { data, isLoading } = useQuery({
    queryKey: ['stories-viewer-list'],
    enabled: !storiesList || storiesList.length === 0,
    queryFn: async () => {
      const res = await api.get(`/stories/${user_id}`, {
        withCredentials: true,
        withXSRFToken: true,
      });
      if (res.data?.success) {
        return [
          ...(res.data.my_stories ?? []),
          ...(res.data.friends_stories ?? []),
        ] as Story[];
      }
      return [] as Story[];
    },
  });

  const allStories: Story[] =
    storiesList && storiesList.length > 0 ? storiesList : data ?? [];

  useEffect(() => {
    if (!allStories.length) return;
    if (!id) {
      setActiveIndex(0);
      return;
    }
    const foundIdx = allStories.findIndex((s: any) => String(s.id) === String(id));
    setActiveIndex(foundIdx >= 0 ? foundIdx : 0);
    setProgress(0);
  }, [id, allStories]);

  const currentStory: any = allStories[activeIndex] ?? null;

  const handleClose = useCallback(() => {
    navigate(-1);
  }, [navigate]);

  const handleNext = useCallback(() => {
    if (activeIndex < allStories.length - 1) {
      const nextIdx = activeIndex + 1;
      const nextStory: any = allStories[nextIdx];
      setActiveIndex(nextIdx);
      setProgress(0);
      setIsReacted(Boolean(nextStory?.is_reacted));
      if (nextStory?.id) {
        navigate(`/story/${nextStory.id}`, { replace: true });
      }
    } else {
      handleClose();
    }
  }, [activeIndex, allStories, handleClose, navigate]);

  const handlePrev = useCallback(() => {
    if (activeIndex > 0) {
      const prevIdx = activeIndex - 1;
      const prevStory: any = allStories[prevIdx];
      setActiveIndex(prevIdx);
      setProgress(0);
      setIsReacted(Boolean(prevStory?.is_reacted));
      if (prevStory?.id) {
        navigate(`/story/${prevStory.id}`, { replace: true });
      }
    } else {
      setProgress(0);
    }
  }, [activeIndex, allStories, navigate]);

  useEffect(() => {
    if (!currentStory?.id) return;
    if (markedSeenIds.current.has(currentStory.id)) return;

    markedSeenIds.current.add(currentStory.id);
    api
      .post(
        `/stories/${currentStory.id}/view`,
        {},
        { withCredentials: true, withXSRFToken: true }
      )
      .catch(() => {
      });
  }, [currentStory?.id]);

  useEffect(() => {
    if (!currentStory || isPaused || currentStory.type === 'video') return;

    const tickMs = 50;
    const step = (tickMs / DEFAULT_DURATION_MS) * 100;

    const timer = window.setInterval(() => {
      setProgress((prev) => {
        if (prev + step >= 100) {
          window.clearInterval(timer);
          handleNext();
          return 100;
        }
        return prev + step;
      });
    }, tickMs);

    return () => window.clearInterval(timer);
  }, [currentStory, isPaused, handleNext]);

  useEffect(() => {
    const videoEl = videoRef.current;
    if (!videoEl || currentStory?.type !== 'video') return;

    if (isPaused) {
      videoEl.pause();
    } else {
      videoEl.play().catch(() => {});
    }
  }, [isPaused, currentStory?.id, currentStory?.type]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleClose();
      if (e.key === 'ArrowRight') handleNext();
      if (e.key === 'ArrowLeft') handlePrev();
      if (e.key === ' ') {
        e.preventDefault();
        setIsPaused((p) => !p);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleClose, handleNext, handlePrev]);

  const handleToggleReaction = () => {
    if (!currentStory?.id) return;
    const nextState = !isReacted;
    setIsReacted(nextState);
    onReact?.(currentStory.id);
  };

  const handleSendReply = (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyText.trim() || !currentStory) return;
    setReplyText('');
  };

  if (isLoading) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/95 text-white">
        <div className="h-9 w-9 animate-spin rounded-full border-2 border-[#0078ff] border-t-transparent" />
      </div>
    );
  }

  if (!currentStory) {
    return (
      <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-3 bg-black/95 text-white">
        <p className="text-sm text-slate-300">Story not found or expired.</p>
        <button
          type="button"
          onClick={handleClose}
          className="rounded-xl bg-[#0078ff] px-4 py-2 text-xs font-semibold text-white"
        >
          Back
        </button>
      </div>
    );
  }

  const authorName =
    currentStory.user?.name || currentStory.user?.username || 'WallGo User';
  const avatarUrl = currentStory.user?.avatar_url || null;
  const gradientClass =
    currentStory.gradient_class ||
    'bg-gradient-to-br from-[#0078ff] via-blue-600 to-indigo-700';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/95 p-2 sm:p-4">
      <button
        type="button"
        onClick={handlePrev}
        disabled={activeIndex === 0}
        aria-label="Previous story"
        className="hidden sm:flex absolute left-4 top-1/2 z-30 h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white backdrop-blur-md transition hover:bg-white/20 disabled:opacity-30"
      >
        <ChevronLeft className="h-5 w-5" />
      </button>

      <button
        type="button"
        onClick={handleNext}
        aria-label="Next story"
        className="hidden sm:flex absolute right-4 top-1/2 z-30 h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white backdrop-blur-md transition hover:bg-white/20"
      >
        <ChevronRight className="h-5 w-5" />
      </button>

      <div
        onMouseDown={() => setIsPaused(true)}
        onMouseUp={() => setIsPaused(false)}
        onMouseLeave={() => setIsPaused(false)}
        onTouchStart={() => setIsPaused(true)}
        onTouchEnd={() => setIsPaused(false)}
        className="relative flex h-[88vh] max-h-[820px] w-full max-w-[420px] flex-col justify-between overflow-hidden rounded-3xl border border-white/10 bg-slate-900 text-white shadow-2xl select-none"
      >
        <div className="pointer-events-none absolute inset-x-0 top-0 z-20 bg-gradient-to-b from-black/75 via-black/35 to-transparent px-3 pt-3 pb-6">
          <div className="mb-3 flex items-center gap-1.5">
            {allStories.map((st, idx) => {
              const fillPercent =
                idx < activeIndex ? 100 : idx === activeIndex ? progress : 0;

              return (
                <div
                  key={(st as any).id ?? idx}
                  className="h-1 flex-1 overflow-hidden rounded-full bg-white/25"
                >
                  <div
                    style={{ width: `${Math.min(Math.max(fillPercent, 0), 100)}%` }}
                    className="h-full rounded-full bg-white transition-[width] duration-75 ease-linear"
                  />
                </div>
              );
            })}
          </div>

          <div className="pointer-events-auto flex items-center justify-between">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="h-9 w-9 shrink-0 overflow-hidden rounded-full ring-2 ring-[#0078ff]">
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt={authorName}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center bg-[#0078ff] text-xs font-bold">
                    {authorName.slice(0, 2).toUpperCase()}
                  </div>
                )}
              </div>
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold">{authorName}</p>
                <p className="text-[10px] text-white/70">
                  {currentStory.created_at ?? 'Just now'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setIsPaused((p) => !p);
                }}
                aria-label={isPaused ? 'Play story' : 'Pause story'}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-black/40 text-white backdrop-blur-sm transition hover:bg-black/60"
              >
                {isPaused ? (
                  <Play className="h-4 w-4 fill-current" />
                ) : (
                  <Pause className="h-4 w-4" />
                )}
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleClose();
                }}
                aria-label="Close stories"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-black/40 text-white backdrop-blur-sm transition hover:bg-black/60"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={handlePrev}
          aria-label="Tap previous"
          className="absolute inset-y-0 left-0 z-10 w-1/3 cursor-pointer focus:outline-none"
        />
        <button
          type="button"
          onClick={handleNext}
          aria-label="Tap next"
          className="absolute inset-y-0 right-0 z-10 w-2/3 cursor-pointer focus:outline-none"
        />

        <div className="flex h-full w-full items-center justify-center">
          {currentStory.type === 'text' ? (
            <div
              className={`flex h-full w-full items-center justify-center p-6 text-center ${gradientClass}`}
            >
              <p className="break-words text-xl font-bold leading-relaxed drop-shadow-md">
                {currentStory.text_content}
              </p>
            </div>
          ) : currentStory.type === 'video' && currentStory.media_url ? (
            <video
              ref={videoRef}
              src={currentStory.media_url}
              playsInline
              autoPlay
              onTimeUpdate={() => {
                if (!videoRef.current?.duration) return;
                const pct =
                  (videoRef.current.currentTime / videoRef.current.duration) * 100;
                setProgress(pct);
              }}
              onEnded={handleNext}
              className="h-full w-full object-cover"
            />
          ) : currentStory.media_url ? (
            <img
              src={currentStory.media_url}
              alt={`${authorName}'s story`}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="text-xs text-slate-400">No media available</div>
          )}
        </div>

        <div className="relative z-20 bg-gradient-to-t from-black/80 via-black/45 to-transparent px-3.5 pt-8 pb-3.5">
          {currentStory.caption && (
            <p className="mb-3 text-center text-xs font-medium text-white/95 drop-shadow">
              {currentStory.caption}
            </p>
          )}

          <div className="flex items-center gap-2">
            <form onSubmit={handleSendReply} className="flex flex-1 items-center gap-2">
              <input
                type="text"
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                onFocus={() => setIsPaused(true)}
                onBlur={() => setIsPaused(false)}
                placeholder={`Reply to ${authorName}...`}
                className="w-full rounded-full border border-white/20 bg-white/10 px-4 py-2 text-xs text-white placeholder:text-white/60 backdrop-blur-md focus:border-[#0078ff] focus:outline-none"
              />
              {replyText.trim() && (
                <button
                  type="submit"
                  aria-label="Send reply"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#0078ff] text-white transition hover:opacity-90"
                >
                  <Send className="h-4 w-4" />
                </button>
              )}
            </form>

            <button
              type="button"
              onClick={handleToggleReaction}
              aria-label="React to story"
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border transition ${
                isReacted
                  ? 'border-[#0078ff] bg-[#0078ff]/25 text-[#3898ff] scale-105'
                  : 'border-white/20 bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              <span className="text-xs font-bold">W</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default StoryViewer;