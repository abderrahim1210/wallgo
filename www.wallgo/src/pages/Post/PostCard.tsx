import { Bookmark, CalendarClock, Check, Crown, Edit3, EyeIcon, Flag, Globe, Link, Lock, Maximize, MessageCircle, MoreHorizontal, Play, Share2, Timer, Trash2, Volume2, VolumeX, X } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react'
import { DropdownMenu, type DropdownItem } from '../../templates/DropdownMenu';
import { useModal } from '../../hooks/ModalProvider';
import ModalTemplate from '../../templates/ModalTemplate';
import { CommentSection } from '../../components/CommentSection';
import ShareDropdown from '../../components/ShareDropdown';
import moment from 'moment';
// @ts-expect-error Moment's Arabic locale module has no declaration file.
import 'moment/dist/locale/ar';
import { useAuth } from '../../hooks/AuthProvider';
import { useLocation, useNavigate } from 'react-router-dom';
import type { Post } from '../../types';
import { SelectedPosts } from '../../components/SelectedPosts';
import { Report } from '../../components/Report';
import { Link as LinkR } from 'react-router-dom'

import { api, isAxiosError } from '../../services/api';
import TimeCapsuleLocked from '../../Icons/TimeCapsule';
import { Tooltip } from '../../templates/Tooltip';
import { useTranslation } from 'react-i18next';
import Gallery from '../../templates/Gallery';
import WallPulseIcon from '../../Icons/WallPulseIcon';
// import useHasStories from '../Stories/useHasStories';
import { requestModeratedContentDeletion } from '../../helpers/moderateContent';
import { useContentPreference } from '../../hooks/useContentPreference';
import { goAlerts } from 'goalerts';
import { crumblet } from 'crumblet';
import { usePostEditWindow } from '../../hooks/usePostEditWindow';
interface PostCardProps {
    post: Post;
}

type ValueOverride<T> = {
    source: T;
    value: T;
};

export const PostCard: React.FC<PostCardProps> = ({ post }) => (
    <PostCardContent key={post.id} post={post} />
);

const PostCardContent: React.FC<PostCardProps> = ({
    post,
}) => {
    const { t, i18n } = useTranslation();
    const currentLang = i18n.language?.toLowerCase().startsWith('ar') ? 'ar' : 'en';

    const m = (date?: string | Date | null) => moment.utc(date).local().locale(currentLang);
    const likedSource = Boolean(post?.is_liked);
    const likesSource = Number(post?.likes_count) || 0;
    const savedSource = Boolean(post?.is_saved);
    const [likedOverride, setLikedOverride] = useState<ValueOverride<boolean> | null>(null);
    const [likesOverride, setLikesOverride] = useState<ValueOverride<number> | null>(null);
    const [savedOverride, setSavedOverride] = useState<ValueOverride<boolean> | null>(null);
    const liked = likedOverride?.source === likedSource ? likedOverride.value : likedSource;
    const likes = likesOverride?.source === likesSource ? likesOverride.value : likesSource;
    const saved = savedOverride?.source === savedSource ? savedOverride.value : savedSource;
    const setLiked = (value: boolean) => setLikedOverride({ source: likedSource, value });
    const setLikes = (value: number) => setLikesOverride({ source: likesSource, value });
    const setSaved = (value: boolean) => setSavedOverride({ source: savedSource, value });
    const { show, openModal, closeModal } = useModal()!;
    const { user: currentUser } = useAuth()!;
    const [isPostMenuOpen, setIsPostMenuOpen] = useState(false);
    const { status: contentPreference, setPreference } = useContentPreference('posts', post.id, isPostMenuOpen);
    const handleLike = async () => {
        const previousLiked = liked;
        const previousLikes = likes;

        const newLikedState = !liked;
        setLiked(newLikedState);
        setLikes(newLikedState ? previousLikes + 1 : Math.max(0, previousLikes - 1));
        try {
            const res = await api.post(`/add_like`, { post_id: post?.id, type: 'post', 'owner_id': post.user?.id }, { withCredentials: true, withXSRFToken: true });
            if (res.data.success) {
                if (typeof res.data.is_liked === 'boolean') {
                    setLiked(res.data.is_liked);
                }
                if (typeof res.data.likes_count === 'number') {
                    setLikes(res.data.likes_count);
                }
            } else {
                setLiked(previousLiked);
                setLikes(previousLikes);
                console.log(res.data.message);
            }
        } catch (err: unknown) {
            setLiked(previousLiked);
            setLikes(previousLikes);
            console.error(isAxiosError(err) ? err.response?.data : err);
        }
    }

    const isOwner = Boolean(post?.is_owner) || currentUser?.id === post?.user?.id;
    const canEditPost = usePostEditWindow(post?.created_at, post?.schedule_time);
    const canModerate = currentUser?.role === 'admin' || currentUser?.role === 'moderator';

    const navigate = useNavigate();
    const { user } = useAuth()!;
    const isAuthorGroupOwner = post?.user?.id === post?.postable?.owner_id;
    const isGroupOwner = user?.id === post?.postable?.owner_id;
    const deletePost = async (id: number) => {
        if (!id) return crumblet.error(t('feed.postIdNotFound'));
        if (canModerate && !isOwner) {
            const deleted = await requestModeratedContentDeletion('post', id, t);
            if (deleted) window.location.reload();
            return;
        }
        try {
            goAlerts.fire({
                icon: "question",
                title: t('feed.deletePost'),
                text: t('feed.confirmDeletePost'),
                confirmColor: "#DB5461",
                confirmText: t('feed.yes'),
                cancelText: t('feed.no'),
                showCancel: true,
                preConfirm: async (result) => {
                    if (result.isConfirmed) {
                        const url = isGroupOwner ? `/groups/${post?.postable?.id}/${post?.id}` : `/posts/${id}`;
                        const res = await api.delete(url, { withCredentials: true, withXSRFToken: true });
                        if (res.data.success) {
                            crumblet.success(t('feed.postDeleted'));
                            setTimeout(() => {
                                window.location.reload();
                            }, 1000);
                        } else {
                            crumblet.error(t('feed.postDeleteFailed'));
                            console.log(res.data.message);
                        }
                    }
                },
            })
        } catch (err: unknown) {
            console.log(isAxiosError(err) ? err.response?.data : err);
        }
    }

    const interest = async (action: 'interested' | 'not_interested') => {
        const saved = await setPreference(action);
        if (saved) {
            crumblet.success(t(action === 'interested' ? 'feed.interested' : 'feed.notInterested'));
        } else {
            crumblet.error(t('errors.badRequestMessage'));
        }
    }

    const postMenuItems: DropdownItem[] = [
        {
            label: t('feed.copyLink'),
            icon: <Link className="w-4 h-4 text-blue-500 dark:text-blue-400" />,
            onClick: () => {
                navigator.clipboard.writeText(`${window.location.href}post/${post?.id}`);
                crumblet.success(t('feed.linkCopied'))
            }
        },

        ...((isOwner && canEditPost) ? [
            {
                label: t('feed.editPost'),
                icon: <Edit3 className="w-4 h-4 text-emerald-500 dark:text-emerald-400" />,
                onClick: () => navigate(`/post/${post?.id}/edit`, { state: { postToEdit: { content: post?.content, media_url: post?.media_url, created_at: post?.created_at }, id: post?.id } }),
            },
        ] : []),
        ...((isOwner || post?.is_group_owner || canModerate) ? [
            {
                label: t('feed.deletePost'),
                icon: <Trash2 className="w-4 h-4 text-red-500 dark:text-red-400" />,
                danger: true,
                onClick: () => deletePost(post?.id),
            },
        ] : []),
        ...(!isOwner ? [
            ...(contentPreference === 'interested' ? [
                {
                    label: t('feed.notInterested'),
                    icon: <X className="w-4 h-4 text-gray-500 dark:text-gray-400" />,
                    danger: false,
                    onClick: () => interest('not_interested'),
                },
            ] : contentPreference === 'not_interested' ? [
                {
                    label: t('feed.interested'),
                    icon: <Check className="w-4 h-4 text-emerald-500 dark:text-emerald-400" />,
                    danger: false,
                    onClick: () => interest('interested'),
                },
            ] : [
                {
                    label: t('feed.interested'),
                    icon: <Check className="w-4 h-4 text-emerald-500 dark:text-emerald-400" />,
                    danger: false,
                    onClick: () => interest('interested'),
                },
                {
                    label: t('feed.notInterested'),
                    icon: <X className="w-4 h-4 text-gray-500 dark:text-gray-400" />,
                    danger: false,
                    onClick: () => interest('not_interested'),
                },
            ]),
            {
                label: t('feed.reportPost'),
                icon: <Flag className="w-4 h-4 text-red-500 dark:text-red-400" />,
                danger: true,
                onClick: () => openModal(`report-${post?.id}`),
            },
        ] : [])
    ];

    const [selectedPost, setSelectedPost] = useState<Post | null>(null);
    const [openReport, setOpenReport] = useState(false);

    const handleSavePost = async () => {
        if (!post) return null;
        setSaved(!saved);
        try {
            await api.post(`/post/save`, { post_id: post?.id, type: 'post' }, { withCredentials: true, withXSRFToken: true });
        } catch (err: unknown) {
            console.error(isAxiosError(err) ? err.response?.data : err);
        }
    }

    const location = useLocation();
    const isLocked = post?.unlock_time && m(post?.unlock_time).isAfter(m());
    const [commentId, setCommentId] = useState<number | null>(null);
    const videoRef = useRef<HTMLVideoElement | null>(null);
    const isVideoFullyVisibleRef = useRef(false);
    const [isPlaying, setIsPlaying] = useState(false);
    const [isMuted, setIsMuted] = useState(true);

    const togglePlay = () => {
        const video = videoRef.current;
        if (!video) return;

        if (!video.paused) {
            video.pause();
            setIsPlaying(false);
        } else if (isVideoFullyVisibleRef.current) {
            void video.play().catch((error: unknown) => {
                console.error('Could not play post video:', error);
            });
        }
    };

    const postRef = useRef<HTMLDivElement>(null);

    const incrementView = async (postId: number) => {
        try {
            await api.post(`/posts/${postId}/view`, {}, {
                withCredentials: true,
                withXSRFToken: true
            });
        } catch (err) {
            console.error("Failed to increment view", err);
        }
    };

    useEffect(() => {
        const video = videoRef.current;
        if (!video) return;

        const observer = new IntersectionObserver(
            ([entry]) => {
                const isFullyVisible = entry.intersectionRatio >= 1;
                isVideoFullyVisibleRef.current = isFullyVisible;
                if (isFullyVisible) {
                    void video.play().catch((error: unknown) => {
                        console.error('Could not autoplay post video:', error);
                    });
                } else {
                    video.pause();
                }
            },
            { threshold: [0, 1] }
        );

        observer.observe(video);
        return () => {
            observer.disconnect();
            isVideoFullyVisibleRef.current = false;
            video.pause();
        };
    }, [post?.media_url]);

    useEffect(() => {
        const observer = new IntersectionObserver(
            ([entry]) => {
                if (entry.isIntersecting) {
                    const timer = setTimeout(() => {
                        incrementView(post.id);
                        observer.disconnect();
                    }, 1500);

                    return () => clearTimeout(timer);
                }
            },
            { threshold: 0.5 }
        );

        if (postRef.current) {
            observer.observe(postRef.current);
        }

        return () => {
            observer.disconnect();
        };
    }, [post.id]);

    // const { isExist, hasUnseen } = useHasStories({ user_id: post.user?.id });
    const isExist = Boolean(post?.user?.has_stories);
    const hasUnseen = Boolean(post?.user?.has_unseen);

    return (
        <div className="bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 rounded-2xl shadow-sm mb-6 transition-all duration-200 hover:shadow-md" ref={postRef}>
            <div className="flex items-center justify-between p-4 pb-3 transition-all rounded-t-2xl">
                <div className="flex items-center space-x-3">
                    {
                        post?.postable_type?.includes('Page') || post?.postable_type?.includes('Group') ? (
                            <img
                                src={post?.postable?.logo_url || '/icons/users.svg'}
                                alt={t('common.profile')}
                                onContextMenu={(event) => event.preventDefault()}
                                className="w-10 h-10 rounded-full object-cover border border-purple-100 dark:border-purple-900/60"
                            />
                        ) : (
                            <button onClick={() => isExist ? navigate(`/story/${post.user?.id}`) : {}} className={`rounded-full ${isExist
                                ? hasUnseen
                                    ? 'cursor-pointer bg-gradient-to-tr from-[var(--special-purple)] via-[var(--special-purple)] to-pink-500 p-[3px] shadow-md'
                                    : 'cursor-pointer bg-gray-300 p-[3px] shadow-md dark:bg-gray-700'
                                : 'cursor-zoom-in shadow-md'
                                }`}>
                                <img
                                    src={post?.user?.avatar_url || '/icons/avatar1.svg'}
                                    alt={t('common.profile')}
                                    onContextMenu={(event) => event.preventDefault()}
                                    className="w-10 h-10 rounded-full object-cover border border-purple-100 dark:border-purple-900/60"
                                />
                            </button>
                        )
                    }
                    <div>
                        <h4 className="flex gap-1 items-center font-semibold text-sm text-gray-900 dark:text-gray-100 leading-tight">
                            {
                                (post?.postable_type?.includes('Page')) ? (
                                    <LinkR to={`/pages/${post?.postable?.id}`}>
                                        {post?.postable?.name}
                                    </LinkR>
                                ) : post?.postable_type?.includes('Group') ?
                                    (
                                        <LinkR to={`/groups/${post?.postable?.id}`}>
                                            {t('feed.postedInGroup', {
                                                username: post?.is_anonymous ? t('feed.anonymousMember') : post?.user?.name ?? t('feed.anonymousMember'),
                                                group: post?.postable?.name
                                            })}
                                        </LinkR>
                                    ) : (
                                        post?.user ? (
                                            <LinkR to={`/profile/${post.user.id}/${post.user.username}`}>
                                                {post.user.name}
                                            </LinkR>
                                        ) : t('feed.anonymousMember')
                                    )
                            }
                            {
                                isAuthorGroupOwner && (
                                    <Tooltip label={t('feed.adminOf', { name: post?.postable?.name })}>
                                        <Crown className='w-3.5 h-3.5 text-[var(--special-purple)]' />
                                    </Tooltip>
                                )
                            }
                        </h4>
                        <div className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                            {!post?.postable && post?.user && (
                                <>
                                    <span>@{post?.user.username}</span>
                                    <span>•</span>
                                </>
                            )}
                            <span title={m(post?.created_at).format('LLL')}>
                                {m(post?.created_at).fromNow()}
                            </span>
                            <span>•</span>
                            {
                                post?.unlock_time ? (
                                    <Tooltip label={t('feed.unlockAt', { date: m(post?.unlock_time).calendar(), time: m(post?.unlock_time).format('MMM D, YYYY h:mm A') })}><Timer className='w-3.5 h-3.5' /></Tooltip>
                                ) : post?.schedule_time ? <Tooltip label={t('feed.scheduledAt', { date: m(post?.schedule_time).calendar(), time: m(post?.schedule_time).format('MMM D, YYYY h:mm A') })}><CalendarClock className='w-3.5 h-3.5' /></Tooltip> : post?.visibility === 'public' ? <Tooltip label={t('feed.publicPost')}><Globe className='w-3.5 h-3.5' /></Tooltip> : <Tooltip label={t('feed.privatePost')}><Lock className='w-3.5 h-3.5' /></Tooltip>
                            }
                        </div>
                    </div>
                </div>
                <Tooltip label={t('feed.moreOptions')}>
                    <DropdownMenu
                        trigger={
                            <button className="p-2 text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 rounded-full transition-colors cursor-pointer">
                                <MoreHorizontal className="w-5 h-5" />
                            </button>
                        }
                        items={postMenuItems}
                        onOpenChange={setIsPostMenuOpen}
                    />

                </Tooltip>
            </div>

            {
                isLocked ? (
                    <TimeCapsuleLocked unlockTime={post?.unlock_time} createdAt={post?.created_at} />
                ) : (
                    <>
                        <div className="px-4 pb-3 text-sm text-gray-800 dark:text-gray-200 whitespace-pre-wrap leading-relaxed hover:bg-gray-200 dark:hover:bg-gray-700 cursor-pointer" onClick={() => navigate(`/post/${post?.id}`)}>
                            {post?.content}
                        </div>

                        {post?.media_url && post?.media_url.includes('image') && (
                            <div className="w-full bg-gray-50 dark:bg-gray-800 max-h-[500px] overflow-hidden flex items-center justify-center">
                                <img src={post?.media_url} onContextMenu={(event) => event.preventDefault()} alt={t('feed.postContent')} className="w-full h-auto object-cover max-h-[500px]" onClick={() => setSelectedPost(post)} />
                            </div>
                        )}

                        {post?.media_url && post?.media_url.includes('video') && (
                            <div className="w-full bg-gray-50 dark:bg-gray-800 max-h-[500px] overflow-hidden flex items-center justify-center">
                                <Gallery items={[{ src: post.media_url, alt: t('feed.postContent'), type: 'video' }]}>
                                    {(openMedia) => (
                                        <div className="relative flex items-center justify-center overflow-hidden border border-gray-200 bg-black dark:border-gray-700">
                                            <video
                                                src={post?.media_url}
                                                className="max-h-[500px] max-w-full object-contain"
                                                playsInline
                                                muted={isMuted}
                                                onClick={togglePlay}
                                                onPlay={() => setIsPlaying(true)}
                                                onPause={() => setIsPlaying(false)}
                                                ref={videoRef}
                                                onContextMenu={(event) => event.preventDefault()}
                                            />

                                            <button
                                                type="button"
                                                onClick={() => {
                                                    videoRef.current?.pause();
                                                    openMedia(0);
                                                }}
                                                aria-label={t('common.viewMedia')}
                                                className="absolute right-3 top-3 z-20 rounded-full bg-black/60 p-2 text-white transition hover:bg-black/80"
                                            >
                                                <Maximize className="h-5 w-5" />
                                            </button>

                                            <button
                                                type="button"
                                                onClick={() => setIsMuted((muted) => !muted)}
                                                aria-label={t(isMuted ? 'feed.unmuteVideo' : 'feed.muteVideo')}
                                                title={t(isMuted ? 'feed.unmuteVideo' : 'feed.muteVideo')}
                                                className="absolute right-3 top-14 z-20 rounded-full bg-black/60 p-2 text-white transition hover:bg-black/80"
                                            >
                                                {isMuted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
                                            </button>

                                            {!isPlaying && (
                                                <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-black/30">
                                                    <div className="rounded-full bg-black/60 p-3 text-white backdrop-blur-md">
                                                        <Play className="h-6 w-6" />
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </Gallery>
                            </div>
                        )}
                    </>
                )
            }

            {
                (show === `comments-${post?.id}-post`) && (location.pathname !== `/post/${post?.id}`) && (
                    <ModalTemplate show={show} closeModal={closeModal}>
                        <CommentSection key={post?.id} postId={post?.id} type='post' setOpenModal={setOpenReport} setCommentId={setCommentId} />
                    </ModalTemplate>
                )
            }

            {
                show === `share-${post?.id}` && (
                    <ModalTemplate show={show} closeModal={closeModal}>
                        <ShareDropdown url={`${window.location.href}post/${post?.id}`} />
                    </ModalTemplate>
                )
            }

            {
                show === `report-${post?.id}` && (
                    <ModalTemplate show={show} closeModal={closeModal}>
                        <Report id={post?.id} type='post' />
                    </ModalTemplate>
                )
            }

            {
                (openReport && commentId) && (
                    <ModalTemplate show={openReport} closeModal={() => setOpenReport(false)}>
                        <Report id={commentId} type='comment' onClose={() => setOpenReport(false)} />
                    </ModalTemplate>
                )
            }

            <div className="px-4 py-3 flex items-center justify-between border-t border-gray-50 dark:border-gray-800 mt-1">
                <div className="flex items-center space-x-6">
                    <Tooltip label={t('feed.like')}>
                        <button
                            onClick={handleLike}
                            className="flex items-center space-x-2 text-gray-600 dark:text-gray-400 hover:text-red-500 dark:hover:text-red-400 transition-colors group cursor-pointer"
                        >
                            <WallPulseIcon
                                active={liked}
                                className={`w-6 h-6 active:scale-125 ${liked ? 'text-red-500 dark:text-red-400' : 'group-hover:scale-110'
                                    }`}
                            />
                            <span className="text-xs font-semibold text-gray-700 dark:text-gray-300">{likes || post?.likes_count}</span>
                        </button>
                    </Tooltip>

                    <Tooltip label={t('feed.comments', { count: post?.comments_count })}>
                        <button onClick={() => openModal(`comments-${post?.id}-post`)} className="flex items-center space-x-2 text-gray-600 dark:text-gray-400 hover:text-[var(--special-purple)] transition-colors group cursor-pointer">
                            <MessageCircle className="w-6 h-6 group-hover:scale-110 transition-transform" />
                            <span className="text-xs font-semibold text-gray-700 dark:text-gray-300">{post?.comments_count}</span>
                        </button>
                    </Tooltip>

                    <Tooltip label={t('feed.share')}>
                        <button onClick={() => openModal(`share-${post?.id}`)} className="text-gray-600 dark:text-gray-400 hover:text-blue-500 dark:hover:text-blue-400 transition-colors group cursor-pointer">
                            <Share2 className="w-5 h-5 group-hover:scale-110 transition-transform" />
                        </button>
                    </Tooltip>
                </div>

                <div className='space-x-4'>
                    <Tooltip label={t('feed.insights', { views: post?.views_count })}>
                        <div className="flex items-center justify-items-center gap-1.5 text-xs font-medium text-gray-400 dark:text-gray-500">
                            <EyeIcon className="w-4 h-4" />
                            <span>{post?.views_count || 0}</span>
                        </div>
                    </Tooltip>
                    <Tooltip label={t('feed.savePost')}>
                        <button
                            onClick={handleSavePost}
                            className={`text-gray-600 dark:text-gray-400 hover:text-[var(--special-purple)] transition-colors cursor-pointer ${saved ? 'text-[var(--special-purple)]' : ''
                                }`}
                        >
                            <Bookmark className={`w-5 h-5 ${saved ? 'fill-[var(--special-purple)]' : ''}`} />
                        </button>
                    </Tooltip>
                </div>
            </div>
            {selectedPost && (
                <SelectedPosts post={selectedPost} onClose={() => setSelectedPost(null)} onDelete={deletePost} />
            )}
        </div>
    )
}
