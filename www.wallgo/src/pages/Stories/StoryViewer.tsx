import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Eye, Flag, MoreVertical, Pause, Play, Send, Trash2, Volume2, VolumeX, X } from 'lucide-react';
import { api } from '../../services/api';
import type { Story } from '../../types';
import WallPulseIcon from '../../Icons/WallPulseIcon';
import useMoment from '../../hooks/useMoment';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../hooks/AuthProvider';
import { DropdownMenu } from '../../templates/DropdownMenu';
import { useModal } from '../../hooks/ModalProvider';
import ModalTemplate from '../../templates/ModalTemplate';
import { Report } from '../../components/Report';
import { crumblet } from 'crumblet';
import Spinner from '../../templates/Spinner';
import { ErrorPage } from '../../components/ErrorPage';
import { EmptyContent } from '../../components/EmptyContent';
import { requestModeratedContentDeletion } from '../../helpers/moderateContent';
import { goAlerts } from 'goalerts';

interface StoryViewerProps {
  storiesList?: Story[];
  onReact?: (storyId: number | string) => void;
}

const DEFAULT_DURATION_MS = 5000;
const MUSIC_DURATION_MS = 15000;

export const StoryViewer: React.FC<StoryViewerProps> = ({
  storiesList,
  onReact,
}) => {
  const { t, i18n } = useTranslation();
  const { user_id, page_id } = useParams<{ user_id: string; page_id: string }>();
  const navigate = useNavigate();
  const isRTL = i18n.dir() === 'rtl';

  const [activeIndex, setActiveIndex] = useState<number>(0);
  const [progress, setProgress] = useState<number>(0);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [isMuted, setIsMuted] = useState<boolean>(true);
  const [isReacted, setIsReacted] = useState<boolean>(false);
  const [replyText, setReplyText] = useState<string>('');

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const markedSeenIds = useRef<Set<string | number>>(new Set());
  const m = useMoment();
  const { user } = useAuth()!;
  const canModerate = user?.role === 'admin' || user?.role === 'moderator';
  const queryClient = useQueryClient();
  const storyQueryKey = ['stories-viewer', page_id ? `page-${page_id}` : user_id] as const;
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: storyQueryKey,
    enabled: Boolean(page_id || user_id) && (!storiesList || storiesList.length === 0),
    queryFn: async () => {
      const url = page_id ? `/stories/page/${page_id}` : `/stories/${user_id}`;
      const res = await api.get(url, {
        withCredentials: true,
        withXSRFToken: true,
      });
      if (res.data?.success) {
        return (res.data.stories ?? []) as Story[];
      }
      return [] as Story[];
    },
  });
  const [deletedIds, setDeletedIds] = useState<Set<string | number>>(new Set());

  const rawStories: Story[] =
    storiesList && storiesList.length > 0 ? storiesList : data ?? [];

  const allStories: Story[] = rawStories.filter(
    (s: any) => !deletedIds.has(s.id)
  );

  useEffect(() => {
    setActiveIndex(0);
    setProgress(0);
    setIsReacted(false);
  }, [user_id, page_id]);

  const currentStory: any = allStories[activeIndex] ?? null;

  useEffect(() => {
    if (currentStory) {
      setIsReacted(Boolean(currentStory.is_liked));
    }
  }, [currentStory?.id, currentStory?.is_liked]);

  const { show, openModal, closeModal } = useModal()!;
  const reportModalKey = currentStory?.id ? `report-${currentStory.id}-story` : '';
  const isReportOpen = Boolean(reportModalKey && show === reportModalKey);
  const [isReplying, setIsReplying] = useState<boolean>(false);
  const isViewersOpen = Boolean(
    currentStory?.id && show === `viewers-${currentStory.id}`
  );
  const effectivePaused = isPaused || isReportOpen || isViewersOpen || isReplying;

  const handleCloseModalAndResume = useCallback(() => {
    closeModal();
    setIsPaused(false);
  }, [closeModal]);

  const handleClose = useCallback(() => {
    navigate(-1);
  }, [navigate]);

  const fetchViews = async () => {
    try {
      const res = await api.get(`/stories/views/${currentStory?.id}`, { withCredentials: true, withXSRFToken: true });
      if (res.data.success) return res.data.viewers;
    } catch (err) {
      console.error(err);
      throw err;
    }
  }

  const { data: viewers, isLoading: viewersLoading, isError: viewersError, error: viewersQueryError } = useQuery({
    queryKey: [`story-${currentStory?.id}-viewers`, currentStory?.id],
    queryFn: fetchViews
  });


  const handleNext = useCallback(() => {
    if (activeIndex < allStories.length - 1) {
      setActiveIndex((prev) => prev + 1);
      setProgress(0);
    } else {
      handleClose();
    }
  }, [activeIndex, allStories.length, handleClose]);

  const handlePrev = useCallback(() => {
    if (activeIndex > 0) {
      setActiveIndex((prev) => prev - 1);
      setProgress(0);
    } else {
      setProgress(0);
    }
  }, [activeIndex]);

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
      .catch(() => { });
  }, [currentStory?.id]);

  useEffect(() => {
    if (!currentStory || effectivePaused || currentStory.type === 'video') return;

    const tickMs = 50;
    const duration = currentStory.music ? MUSIC_DURATION_MS : DEFAULT_DURATION_MS;
    const step = (tickMs / duration) * 100;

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
  }, [currentStory, effectivePaused, handleNext]);

  // useEffect(() => {
  //   const videoEl = videoRef.current;
  //   if (!videoEl || currentStory?.type !== 'video') return;

  //   if (effectivePaused) {
  //     videoEl.pause();
  //   } else {
  //     videoEl.play().catch(() => { });
  //   }
  // }, [effectivePaused, currentStory?.id, currentStory?.type]);

  useEffect(() => {
    [videoRef.current, audioRef.current].forEach((el) => {
      if (!el) return;
      if (effectivePaused) return el.pause();
      el.play().catch((err) => {
        if (err.name === 'NotAllowedError') {
          setIsMuted(true);
          el.muted = true;
          el.play().catch(() => { });
        }
      });
    });
  }, [effectivePaused, currentStory?.id]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.isContentEditable;

      if (e.key === 'Escape') {
        if (isReportOpen) {
          handleCloseModalAndResume();
          return;
        }
        handleClose();
        return;
      }

      if (isReportOpen || isTyping) return;

      if (e.key === (isRTL ? 'ArrowLeft' : 'ArrowRight')) handleNext();
      if (e.key === (isRTL ? 'ArrowRight' : 'ArrowLeft')) handlePrev();
      if (e.key === ' ') {
        e.preventDefault();
        setIsPaused((p) => !p);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleClose, handleNext, handlePrev, isRTL, isReportOpen, handleCloseModalAndResume]);

  const handleToggleMute = (event: React.MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    // if (videoRef.current) {
    //   videoRef.current.muted = nextMuted;
    // }
  };

  const handleToggleReaction = async () => {
    if (!currentStory?.id) return;
    const prevState = isReacted;
    const nextState = !prevState;
    setIsReacted(nextState);
    onReact?.(currentStory.id);
    try {
      const res = await api.post('/add_like', { type: 'story', story_id: currentStory?.id }, { withCredentials: true, withXSRFToken: true });
      if (res.data.success) {
        const serverLiked =
          typeof res.data.is_liked === 'boolean'
            ? res.data.is_liked
            : typeof res.data.is_liked === 'boolean'
              ? res.data.is_liked
              : nextState;
        setIsReacted(serverLiked);
        queryClient.setQueryData<Story[]>(storyQueryKey, (old) => {
          if (!Array.isArray(old)) return old;
          return old.map((s: any) =>
            s.id === currentStory.id ? { ...s, is_liked: serverLiked } : s
          );
        });
      } else {
        setIsReacted(prevState);
      }
    } catch (err: any) {
      console.error(err?.response.data);
    }
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyText.trim() || !currentStory) return;
    try {
      const res = await api.post('/stories/reply', { message: replyText, 'story_id': currentStory?.id }, { withCredentials: true, withXSRFToken: true });
      if (res.data.success) {
        const conversationId = Number(res.data.conversation_user_id);
        setReplyText('');
        crumblet.success('Message sent!');
        setTimeout(() => {
          navigate(`/messenger/${conversationId}`);
        }, 1000);
      } else {
        crumblet.error('Failed to sent message');
      }
    } catch (error) {
      console.error(error);
    }
  };

  if (isLoading) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/95 text-white">
        <div className="h-9 w-9 animate-spin rounded-full border-2 border-[var(--special-purple)] border-t-transparent" />
      </div>
    );
  }

  if (!currentStory) {
    return (
      <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-3 bg-black/95 text-white">
        <p className="text-sm text-slate-300">{t('story.notFoundOrExpired')}</p>
        <button
          type="button"
          onClick={handleClose}
          className="rounded-xl bg-[var(--special-purple)] px-4 py-2 text-xs font-semibold text-white"
        >
          {t('auth.back')}
        </button>
      </div>
    );
  }

  const authorName =
    currentStory.page?.name || currentStory.user?.name || currentStory.user?.username || 'WallGo User';
  const avatarUrl = currentStory.page?.logo_url || currentStory.user?.avatar_url || '/icons/avatar1.svg';
  const gradientClass =
    currentStory.gradient_class ||
    'bg-gradient-to-br from-[var(--special-purple)] via-blue-600 to-indigo-700';

  const redirectToProfile = currentStory?.page?.id ? `/pages/${currentStory?.page?.id}` : `/profile/${currentStory?.user?.id}/${currentStory?.user?.username}`;

  const storyOptions = [
    ...(currentStory?.user_id !== user?.id ? [
      {
        label: t('story.reportStory'),
        icon: <Flag className="w-4 h-4 text-[var(--special-purple)]" />,
        onClick: () => {
          setIsPaused(true);
          if (currentStory?.id) {
            openModal(`report-${currentStory.id}-story`);
          }
        },
      },
    ] : []),
    ...(currentStory?.user_id === user?.id || canModerate ? [
      {
        label: t('story.deleteStory'),
        icon: <Trash2 className="w-4 h-4 text-[var(--special-purple)]" />,
        onClick: () => {
          setIsPaused(true);
          if (currentStory?.user_id !== user?.id && canModerate) {
            void requestModeratedContentDeletion('story', Number(currentStory?.id), t).then((deleted) => {
              if (!deleted) {
                setIsPaused(false);
                return;
              }
              const idDeleted = currentStory.id;
              setDeletedIds((prev) => new Set(prev).add(idDeleted));
              queryClient.invalidateQueries({ queryKey: [`stories-${user?.id}-all`] });
              queryClient.invalidateQueries({ queryKey: storyQueryKey });
              if (allStories.length <= 1) {
                handleClose();
              } else {
                setActiveIndex((prev) => Math.min(prev, allStories.length - 2));
                setProgress(0);
              }
            });
          } else {
            handleDeleteStory();
          }
        },
      },
    ] : [])
  ];

  const handleDeleteStory = async () => {
    if (!currentStory?.id) return;
    const idDeleted = currentStory.id;

    const result = await goAlerts.fire({
      title: t('story.deleteStory'),
      text: t('story.confirmDelete'),
      icon: 'question',
      showCancel: true,
      confirmText: t('pageSettings.confirmDelete'),
      confirmColor: '#7371FC',
      cancelText: t('common.cancel'),
      preConfirm: async () => {
        const res = await api.delete(`/stories/${idDeleted}`, { withCredentials: true, withXSRFToken: true });
        // الـ error كيبان وسط الـ dialog
        if (!res.data.success) throw new Error('Failed to delete this story');
      },
    });

    if (!result.isConfirmed) return setIsPaused(false);

    crumblet.success('Story deleted successfully');
    setDeletedIds((prev) => new Set(prev).add(idDeleted));
    queryClient.invalidateQueries({ queryKey: [`stories-${user?.id}-all`] });
    queryClient.invalidateQueries({ queryKey: storyQueryKey });

    const remainingCount = allStories.length - 1;
    if (remainingCount <= 0) {
      handleClose();
    } else {
      setActiveIndex((prev) => Math.min(prev, remainingCount - 1));
      setProgress(0);
      setIsPaused(false);
    }
  };
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/95 p-2 sm:p-4">
      {
        isReportOpen && (
          <ModalTemplate show={show!} closeModal={handleCloseModalAndResume}>
            <Report id={currentStory?.id} type='story' />
          </ModalTemplate>
        )
      }
      {
        show === `viewers-${currentStory?.id}` && (
          <ModalTemplate show={show} closeModal={closeModal}>
            {
              viewersLoading ? (
                <Spinner type='mini' text='Fetching users ...' />
              ) : viewersError ? (
                <ErrorPage error={viewersQueryError} />
              ) : viewers.length === 0 ? (
                <EmptyContent icon={<Eye />} text='No views yet !' />
              ) : viewers.map((v: any) => (
                <div className="flex items-center justify-between p-3 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors duration-200">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="relative h-12 w-12 flex-shrink-0">
                      <img
                        src={v?.avatar_url || '/icons/avatar1.svg'}
                        alt={v?.name || 'User'}
                        onClick={() => {
                          closeModal();
                          navigate(`/profile/${v?.id}/${v?.username}`);
                        }}
                        className="h-full w-full cursor-pointer rounded-full object-cover border border-gray-100 dark:border-gray-800"
                      />
                      {Boolean(v?.is_liked) && (
                        <span
                          title={t('story.liked') || 'Liked'}
                          className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-white text-red-500 shadow-sm ring-1 ring-gray-200 dark:bg-gray-900 dark:text-red-400 dark:ring-white/15"
                        >
                          <span className="scale-75 flex items-center justify-center">
                            <WallPulseIcon />
                          </span>
                        </span>
                      )}
                    </div>

                    <div className="flex flex-col min-w-0">
                      <h4
                        onClick={() => {
                          closeModal();
                          navigate(`/profile/${v?.id}/${v?.username}`);
                        }}
                        className="text-sm font-bold text-gray-900 dark:text-gray-100 truncate hover:underline cursor-pointer"
                      >
                        {v?.name}
                      </h4>
                      <span className="text-xs font-medium text-gray-500 dark:text-gray-400 truncate">
                        @{v?.username}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 min-w-0">
                    {(v?.viewed_at || v?.created_at) && (
                      <span
                        title={m(v?.viewed_at || v?.created_at).format('LLLL')}
                        className="whitespace-nowrap rounded-full bg-gray-100 px-2.5 py-1 text-[11px] font-medium text-gray-600 dark:bg-white/5 dark:text-gray-300"
                      >
                        {m(v?.viewed_at || v?.created_at).fromNow()}
                      </span>
                    )}
                  </div>
                </div>
              ))
            }
          </ModalTemplate>
        )
      }
      <button
        type="button"
        onClick={isRTL ? handleNext : handlePrev}
        disabled={!isRTL && activeIndex === 0}
        aria-label={t(isRTL ? 'story.nextStory' : 'story.previousStory')}
        className={`hidden sm:flex absolute ${isRTL ? 'right-4' : 'left-4'} top-1/2 z-30 h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white backdrop-blur-md transition hover:bg-white/20 disabled:opacity-30`}
      >
        <ChevronLeft className="h-5 w-5" />
      </button>

      <button
        type="button"
        onClick={isRTL ? handlePrev : handleNext}
        disabled={isRTL && activeIndex === 0}
        aria-label={t(isRTL ? 'story.previousStory' : 'story.nextStory')}
        className={`hidden sm:flex absolute ${isRTL ? 'left-4' : 'right-4'} top-1/2 z-30 h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white backdrop-blur-md transition hover:bg-white/20 disabled:opacity-30`}
      >
        <ChevronRight className="h-5 w-5" />
      </button>

      <div
        className="relative flex h-[88dvh] max-h-[820px] w-full max-w-[420px] flex-col overflow-hidden rounded-3xl border border-white/10 bg-slate-900 text-white shadow-2xl select-none"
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
              <div className="h-9 w-9 shrink-0 overflow-hidden rounded-full ring-2 ring-[var(--special-purple)]">
                <img
                  src={avatarUrl ?? '/icons/avatar1.svg'}
                  alt={authorName}
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold cursor-pointer" onClick={() => navigate(redirectToProfile)}>{authorName}</p>
                <p className="text-[10px] text-white/70">
                  {m(currentStory.created_at).fromNow()}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              {(currentStory.type === 'video' || currentStory.music) && (
                <button
                  type="button"
                  onClick={handleToggleMute}
                  aria-label={t(isMuted ? 'story.unmuteStory' : 'story.muteStory')}
                  title={t(isMuted ? 'story.unmuteStory' : 'story.muteStory')}
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-black/40 text-white backdrop-blur-sm transition hover:bg-black/60"
                >
                  {isMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                </button>
              )}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setIsPaused(!isPaused);
                }}
                aria-pressed={isPaused}
                aria-label={isPaused ? t('story.playStory') : t('story.pauseStory')}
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
          aria-label={t('story.previousStory')}
          className={`absolute inset-y-0 ${isRTL ? 'right-0' : 'left-0'} z-10 w-1/3 cursor-pointer focus:outline-none`}
        />
        <button
          type="button"
          onClick={handleNext}
          aria-label={t('story.nextStory')}
          className={`absolute inset-y-0 ${isRTL ? 'left-0' : 'right-0'} z-10 w-2/3 cursor-pointer focus:outline-none`}
        />

        <div className="absolute inset-0 flex items-center justify-center bg-black">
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
              muted={isMuted || !!currentStory.music}
              onTimeUpdate={() => {
                if (!videoRef.current?.duration) return;
                const pct =
                  (videoRef.current.currentTime / videoRef.current.duration) * 100;
                setProgress(pct);
              }}
              onEnded={handleNext}
              className="h-full w-full object-contain"
            />
          ) : currentStory.media_url ? (
            <img
              src={currentStory.media_url}
              alt={`${authorName}'s story`}
              className="h-full w-full object-contain"
            />
          ) : (
            <div className="text-xs text-slate-400">{t('story.noMedia')}</div>
          )}
        </div>

        <div className="absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-black/80 via-black/45 to-transparent px-3.5 pt-8 pb-3.5">
          {currentStory.music && (
            <>
              <audio key={currentStory.id} ref={audioRef} src={currentStory.music.audio} muted={isMuted} loop />
              <a
                href={currentStory.music.shareurl}
                target="_blank"
                rel="noreferrer"
                className="mx-auto mb-2 flex w-fit max-w-full items-center gap-1.5 rounded-full bg-black/40 px-3 py-1.5 text-[11px] backdrop-blur-md"
              >
                <span className="truncate">♪ {currentStory.music.name} · {currentStory.music.artist_name} · Jamendo</span>
              </a>
            </>
          )}
          {currentStory.caption && (
            <p className="mb-3 text-center text-xs font-medium text-white/95 drop-shadow">
              {currentStory.caption}
            </p>
          )}

          <div className={`flex items-center gap-2 ${currentStory?.user_id === user?.id ? 'justify-start' : 'justify-between'}`}>
            {
              currentStory?.user_id !== user?.id ? (
                <>
                  <form onSubmit={handleSendReply} className="flex flex-1 items-center gap-2">
                    <input
                      type="text"
                      value={replyText}
                      onChange={(e) => {
                        setReplyText(e.target.value);
                        setIsReplying(true);
                      }}
                      onClick={(e) => {
                        e.stopPropagation();
                        setIsReplying(true);
                      }}
                      onFocus={() => setIsReplying(true)}
                      onBlur={() => setIsReplying(false)}
                      placeholder={`${t('story.replyTo')} ${authorName}...`}
                      className="w-full rounded-full border border-white/20 bg-white/10 px-4 py-2 text-xs text-white placeholder:text-white/60 backdrop-blur-md focus:border-[var(--special-purple)] focus:outline-none"
                    />
                    {replyText.trim() && (
                      <button
                        type="submit"
                        aria-label="Send reply"
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--special-purple)] text-white transition hover:opacity-90"
                      >
                        <Send className="h-4 w-4" />
                      </button>
                    )}
                  </form>
                  <button
                    type="button"
                    onClick={handleToggleReaction}
                    aria-label="React to story"
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border transition ${isReacted
                      ? 'text-red-500 dark:text-red-400 border-0 scale-105'
                      : 'border-white/20 bg-white/10 text-white hover:bg-white/20'
                      }`}
                  >
                    <WallPulseIcon />
                  </button>
                </>
              ) : (
                <div className="flex w-full items-center justify-start gap-2">
                  <button
                    type="button"
                    aria-label="Story views"
                    onClick={(e) => {
                      e.stopPropagation();
                      setIsPaused(true);
                      openModal(`viewers-${currentStory?.id}`);
                    }}
                    className="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/20 bg-black/40 px-3 text-white backdrop-blur-md transition hover:bg-black/60 active:scale-95"
                  >
                    <Eye className="h-4 w-4 shrink-0 text-white/90" />
                    <span className="text-xs font-medium tabular-nums">
                      {currentStory?.views_count ?? 0}
                    </span>
                  </button>
                </div>
              )
            }
            <DropdownMenu
              trigger={
                <button
                  type="button"
                  aria-label="React to story"
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border transition border-white/20 bg-white/10 text-white hover:bg-white/20`}
                >
                  <MoreVertical />
                </button>
              }
              items={storyOptions}
            />
          </div>
        </div>
      </div>
    </div>
  );
};

export default StoryViewer;