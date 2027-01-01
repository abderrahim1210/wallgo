import { useEffect, useRef, useState } from 'react'
import { MainLayout } from '../layouts/MainLayout'
import { FaUsers, FaVenusMars } from 'react-icons/fa'
import { PostGrid } from '../templates/PostGrid'
import type { Post, Reel } from '../types'
import { Helmet } from 'react-helmet-async'
import { FiCalendar, FiHeart, FiMapPin } from 'react-icons/fi'
import { Ban, Clapperboard, Flag, Image, Lock, MoreHorizontal, Pencil, PlusIcon, PlusSquare, Settings, Share2 } from 'lucide-react'
import { useNavigate, useParams } from 'react-router-dom'
import ModalTemplate from '../templates/ModalTemplate'
import { useModal } from '../hooks/ModalProvider'
import axios from 'axios'
import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query'
import { EmptyContent } from '../components/EmptyContent'
import { useAuth } from '../hooks/AuthProvider'
import { FollowUser } from '../components/FollowUser'
import { useFollow } from '../hooks/useFollow'
import { Skeleton } from '../templates/Skeleton'
import { ErrorPage } from '../components/ErrorPage'
import { DropdownMenu, type DropdownItem } from '../templates/DropdownMenu'
import ShareDropdown from '../components/ShareDropdown'
import { Report } from '../components/Report'
import { useTranslation } from 'react-i18next'
import Gallery from '../templates/Gallery'
import useHasStories from './Stories/useHasStories'
import StoryIcon from '../Icons/StoryIcon'
import PostsGrid from '../templates/PostsGrid'
import BanUser from '../components/BanUser'
import { api } from '../services/api'

import { getCountryName } from '../assets/scripts/location'
import i18n from '../config/i18n'
import { goAlerts } from 'goalerts'
import { crumblet } from 'crumblet'

type User = {
    id: number;
    name: string;
    username: string;
    bio?: string;
    email?: string;
    birth?: string;
    avatar_url?: string;
    banner_url?: string;
    phone?: number;
    status?: string;
    gender?: string;
    location?: string;
    is_following?: boolean;
    visibility: string;
    views_count: number;
    blocked: boolean;
    account_status?: 'active' | 'banned' | 'suspended';
    has_stories: boolean;
    has_unseen: boolean;
}

type PaginatedResult<T> = {
    current_page: number;
    last_page: number;
    data: T[];
};

type ProfileContentResult<T> = PaginatedResult<T> | T[];

export const Profile = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const { t } = useTranslation();
    const { show, openModal, closeModal } = useModal()!;
    const { user } = useAuth()!;
    const queryClient = useQueryClient();
    const canModerate = user?.role === 'admin' || user?.role === 'moderator';
    const [follow, setFollow] = useState(false);
    const [loading, setLoading] = useState<boolean>(false);

    // useEffect(() => {
    //     if (id) {
    //         api.get(`/check_follow/${id}`, { withCredentials: true, withXSRFToken: true }).then((res: any) => {
    //             if (res.data.success) setFollow(Boolean(res.data.is_followed));
    //         });
    //     }
    // }, [id]);

    useEffect(() => {
        let cancelled = false;
        setFollow(false);

        if (id) {
            api.get(`/check_follow/${id}`).then((res) => {
                if (!cancelled && res.data.success) setFollow(Boolean(res.data.is_followed));
            });
        }

        return () => { cancelled = true; };
    }, [id]);

    const fetchInfos = async () => {
        try {
            const url = id ? `/get_user/${id}` : `/get_user`;
            const res = await api.get(url, { withCredentials: true, withXSRFToken: true });
            if (res.data.success) return res.data;
        } catch (err: any) {
            console.log(axios.isAxiosError(err) ? err.response?.data : err);
        }
    }

    const fetchPosts = async ({ pageParam = 1 }: { pageParam?: number }) => {
        try {
            const url = id ? `/get_posts/${id}` : `/get_posts`;
            const res = await api.get<{ success: boolean; posts: ProfileContentResult<Post> }>(`${url}?page=${pageParam}`, { withCredentials: true, withXSRFToken: true });
            if (res.data.success) return res.data.posts;
        } catch (err: any) {
            console.error(axios.isAxiosError(err) ? err.response?.data : err);
            throw err;
        }
    }
    const fetchReels = async ({ pageParam = 1 }: { pageParam?: number }) => {
        try {
            const url = id ? `/get_reels/${id}` : `/get_reels`;
            const res = await api.get<{ success: boolean; reels: ProfileContentResult<Reel> }>(`${url}?page=${pageParam}`, { withCredentials: true, withXSRFToken: true });
            if (res.data.success) return res.data.reels;
        } catch (err: any) {
            console.error(axios.isAxiosError(err) ? err.response?.data : err);
            throw err;
        }
    }

    const { data, isLoading, isError, error } = useQuery({
        queryKey: ['user_data', id],
        queryFn: fetchInfos,
    });

    const { data: ps, isLoading: postsLoading, fetchNextPage, hasNextPage, isFetchingNextPage } = useInfiniteQuery({
        queryKey: ['posts', id ?? 'self'],
        queryFn: fetchPosts,
        getNextPageParam: (lastPage) => {
            if (lastPage && !Array.isArray(lastPage) && lastPage.current_page < lastPage.last_page) {
                return lastPage.current_page + 1;
            }
            return undefined;
        },
        initialPageParam: 1
    });
    const { data: rls, isFetchingNextPage: isFetchingNextPageReels, hasNextPage: hasNextPageReels, fetchNextPage: fetchNextPageReels } = useInfiniteQuery({
        queryKey: ['personal_reels', id ?? 'self'],
        queryFn: fetchReels,
        getNextPageParam: (lastPage) => {
            if (lastPage && !Array.isArray(lastPage) && lastPage.current_page < lastPage.last_page) {
                return lastPage.current_page + 1;
            }
            return undefined;
        },
        initialPageParam: 1,
    });
    const posts_list: Post[] = ps?.pages.flatMap((page) => Array.isArray(page) ? [] : page?.data || []) || [];
    const reels: Reel[] = rls?.pages.flatMap((reel) => Array.isArray(reel) ? [] : reel?.data || []) || [];
    const videos = posts_list.filter(post => post?.media_url?.includes('video'));

    const profile: User = data?.user;
    const blocked: boolean = data?.blocked || false;
    const canViewConnections: boolean = data?.can_view_connections || false;
    // const canViewPrivateProfile = user?.id === profile?.id || canModerate || follow;
    const canViewPrivateProfile = canViewConnections;
    const stats = data?.stats || [];
    const followers = data?.followers_list || [];
    const followings = data?.followings_list || [];

    const { add_follow } = useFollow();

    const set_follow = async (following_id: number) => {
        await add_follow(following_id);
        const res = await api.get(`/check_follow/${following_id}`);
        setFollow(Boolean(res.data.is_followed));

        await queryClient.resetQueries({ queryKey: ['posts', id] });
        await queryClient.resetQueries({ queryKey: ['personal_reels', id] });
        await queryClient.invalidateQueries({ queryKey: ['user_data', id] });
    };

    const moderateAccount = async () => {
        if (!profile?.id) return;
        const isBanned = profile.account_status === 'banned';
        const result = await goAlerts.fire({
            title: t(isBanned ? 'adminModeration.accountUnbanTitle' : 'adminModeration.accountBanTitle'),
            inputs: [{
                name: 'reason',
                type: 'textarea',
                label: t('adminModeration.reason'),
                placeholder: t('adminModeration.reasonPlaceholder'),
                attributes: { maxlength: 355 },
            }],
            showCancel: true,
            confirmText: t(isBanned ? 'adminModeration.confirmUnban' : 'adminModeration.confirmBan'),
            confirmColor: isBanned ? '#16a34a' : '#dc2626',
            cancelText: t('common.cancel'),
            preConfirm: async ({ reason }) => {
                if (!reason.trim()) throw new Error(t('adminModeration.reasonRequired'));
                return reason;
            }
        });

        if (!result.isConfirmed) {
            return false;
        }

        const reason = result.value as string;
        try {
            const response = await api.post(`/admin/users/${profile.id}/toggle-ban`, {
                reason: reason.trim() || undefined,
            });
            if (!response.data.success) {
                throw new Error(response.data.message || t('adminModeration.accountActionFailed'));
            }
            crumblet.success(response.data.message || t(isBanned ? 'adminModeration.accountUnbanned' : 'adminModeration.accountBanned'));
            await queryClient.invalidateQueries({ queryKey: ['user_data', id] });
        } catch (error: any) {
            const message = axios.isAxiosError<{ message?: string }>(error)
                ? error.response?.data?.message
                : error instanceof Error ? error.message : undefined;
            crumblet.error(message || t('adminModeration.accountActionFailed'));
        }

    };

    const postMenuItems: DropdownItem[] = [
        {
            label: t('profile.share_profile'),
            icon: <Share2 className="w-4 h-4 text-blue-500 dark:text-blue-400" />,
            onClick: () => openModal(`share-${profile?.id}`),
        },

        {
            label: t('profile.report_profile'),
            icon: <Flag className="w-4 h-4 text-red-500 dark:text-red-400" />,
            danger: true,
            onClick: () => openModal(`report-${profile?.id}`),
        },

        ...(canModerate ? [{
            label: t(profile?.account_status === 'banned' ? 'adminModeration.unbanAccount' : 'adminModeration.banAccount'),
            icon: <Ban className="w-4 h-4 text-red-500 dark:text-red-400" />,
            danger: true,
            onClick: moderateAccount,
        }] : [{
            label: t('profile.blockUser'),
            icon: <Ban className="w-4 h-4 text-red-500 dark:text-red-400" />,
            danger: true,
            onClick: () => openModal(`ban-${profile?.id}-user`),
        }]),
    ];

    const profileRef = useRef<HTMLDivElement>(null);

    const incrementView = async (profileId: number) => {
        try {
            await api.post(`/profiles/${profileId}/view`, {}, {
                withCredentials: true,
                withXSRFToken: true
            });
        } catch (err) {
            console.error("Failed to increment view", err);
        }
    }

    useEffect(() => {
        const observer = new IntersectionObserver(
            ([entry]) => {
                if (entry.isIntersecting) {
                    const timer = setTimeout(() => {
                        incrementView(profile.id);
                        observer.disconnect();
                    }, 1500);

                    return () => clearTimeout(timer);
                }
            },
            { threshold: 0.5 }
        );

        if (profileRef.current) {
            observer.observe(profileRef.current);
        }

        return () => {
            observer.disconnect();
        };
    }, [profile?.id]);

    const createOptions = [
        {
            label: t('common.createPost'),
            icon: <PlusIcon className="w-4 h-4 text-[var(--special-purple)]" />,
            onClick: () => { navigate('/create_post') },
        },
        {
            label: t('common.createStory'),
            icon: <StoryIcon className="w-4 h-4 text-[var(--special-purple)]" />,
            onClick: () => { navigate('/create_story') },
        },
        {
            label: t('common.createReel'),
            icon: <Clapperboard className="w-4 h-4 text-[var(--special-purple)]" />,
            onClick: () => { navigate('/create_reel') },
        },
    ];

    const { isExist, hasUnseen } = useHasStories({ user_id: profile?.id });

    const [activeTab, setActiveTab] = useState<'posts' | 'videos' | 'reels'>('posts');

    const unblock = async () => {
        if (!profile?.id) return;
        setLoading(true);
        try {
            const res = await api.delete('/unblock', { data: { blocked_id: profile.id }, withCredentials: true, withXSRFToken: true });
            if (res.data.success) {
                setLoading(false);
                crumblet.success('Unblocked successfully');
                setTimeout(() => {
                    window.location.reload();
                }, 1000);
            } else {
                setLoading(false);
                crumblet.error('Failed to unblock');
            }
        } catch (error) {
            setLoading(false);
            console.error(error);
        }
    }

    const lang: string = i18n.language;

    return (
        <MainLayout>
            <Helmet>
                <title>{t('common.profile')}</title>
            </Helmet>

            {
                canViewConnections && show === 'followers' && (
                    <ModalTemplate show={show} closeModal={closeModal}>
                        {
                            followers.length > 0 ? (
                                followers?.map((u: User) => (
                                    <FollowUser user={u} onFollow={add_follow} closeModal={closeModal} />
                                ))
                            ) : (<EmptyContent icon={<FaUsers />} text={t('profile.no_followers')} />)
                        }
                    </ModalTemplate>
                )
            }
            {
                show === `share-${profile?.id}` && (
                    <ModalTemplate show={show} closeModal={closeModal}>
                        <ShareDropdown url={window.location.href} />
                    </ModalTemplate>
                )
            }

            {
                show === `report-${profile?.id}` && (
                    <ModalTemplate show={show} closeModal={closeModal}>
                        <Report id={profile?.id} type='user' />
                    </ModalTemplate>
                )
            }
            {
                show === `ban-${profile?.id}-user` && (
                    <ModalTemplate show={show} closeModal={closeModal}>
                        <BanUser user_id={profile?.id} closeModal={closeModal} />
                    </ModalTemplate>
                )
            }
            {
                canViewConnections && show === 'followings' && (
                    <ModalTemplate show={show} closeModal={closeModal}>
                        {
                            followings.length > 0 ? (
                                followings?.map((u: User) => (
                                    <FollowUser user={u} onFollow={add_follow} closeModal={closeModal} />
                                ))
                            ) : (<EmptyContent icon={<FaUsers />} text={t('profile.no_followings')} />)
                        }
                    </ModalTemplate>
                )
            }

            {
                isLoading ? (
                    <Skeleton type='profile' />
                ) : isError ? (
                    <div className='mt-10'>
                        <ErrorPage error={error} />
                    </div>
                ) : (
                    <div className="max-w-4xl mx-auto px-4 py-8 pb-20" ref={profileRef}>
                        <div className="bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 rounded-xl overflow-hidden shadow-sm">
                            {
                                <div className="h-48 md:h-60 w-full rounded-xl overflow-hidden relative bg-gray-200 dark:bg-gray-700">
                                    <Gallery items={[{ src: profile?.banner_url ?? '/backgrounds/user_banner.svg', alt: t('common.profileBanner') }]}>
                                        {(openMedia) => (
                                            <button type="button" onClick={() => openMedia(0)} className="h-full w-full cursor-zoom-in" aria-label={t('common.profileBanner')}>
                                                <img src={profile?.banner_url ?? '/backgrounds/user_banner.svg'} alt="" className="h-full w-full object-cover" />
                                            </button>
                                        )}
                                    </Gallery>
                                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/30 to-transparent"></div>
                                </div>
                            }
                            <div className="px-6 pb-6 relative">
                                <div className="flex flex-col sm:flex-row justify-between shrink-0 items-start sm:items-end -mt-16 md:-mt-20 mb-4 gap-4">
                                    <div className="flex items-end gap-4">
                                        <Gallery items={[{ src: profile?.avatar_url ?? '/icons/avatar1.svg', alt: t('common.avatar') }]}>
                                            {(openMedia) => (
                                                <DropdownMenu
                                                    trigger={
                                                        <button
                                                            type="button"
                                                            aria-label={t('common.avatar')}
                                                            className={`relative h-28 w-28 shrink-0 overflow-hidden rounded-full md:h-36 md:w-36 ${isExist
                                                                ? hasUnseen
                                                                    ? 'cursor-pointer bg-gradient-to-tr from-[var(--special-purple)] via-[var(--special-purple)] to-pink-500 p-[3.5px] shadow-md'
                                                                    : 'cursor-pointer bg-gray-300 p-[3px] shadow-md dark:bg-gray-700'
                                                                : 'cursor-pointer shadow-md'
                                                                }`}
                                                        >
                                                            <div
                                                                className={`h-full w-full overflow-hidden rounded-full ${isExist ? 'bg-white p-[2px] dark:bg-gray-900' : ''
                                                                    }`}
                                                            >
                                                                <img
                                                                    src={profile?.avatar_url ?? '/icons/avatar1.svg'}
                                                                    alt=""
                                                                    className={`h-full w-full rounded-full object-cover ${isExist ? '' : 'border-4 border-white dark:border-gray-900'
                                                                        }`}
                                                                />
                                                            </div>
                                                        </button>
                                                    }
                                                    items={[
                                                        {
                                                            label: t('profile.showPhotoProfile'),
                                                            icon: <Image className="w-4 h-4 text-[var(--special-purple)]" />,
                                                            onClick: () => openMedia(0),
                                                        },
                                                        ...(isExist && profile?.id ? [{
                                                            label: t('profile.showStory'),
                                                            icon: <StoryIcon className="w-4 h-4 text-[var(--special-purple)]" />,
                                                            onClick: () => navigate(`/story/${profile.id}`),
                                                        }] : []),
                                                    ]}
                                                />
                                            )}
                                        </Gallery>
                                        <div className="">
                                            <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100 flex items-center gap-2">
                                                {profile?.name}
                                            </h1>
                                            <p className="text-sm font-medium text-gray-500 dark:text-gray-400">@{profile?.username}</p>
                                        </div>
                                    </div>
                                    {
                                        user?.id === profile?.id ? (
                                            <div className='gap-1 flex  '>
                                                <button
                                                    onClick={() => navigate('/account/edit')}
                                                    className="p-2.5 rounded-xl bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300 transition shadow-sm cursor-pointer flex items-center justify-center"
                                                    title={t('profile.edit_account')}
                                                >
                                                    <Pencil className='w-5 h-5 text-[var(--special-purple)]' />
                                                </button>
                                                <DropdownMenu
                                                    trigger={
                                                        <button
                                                            className="p-2.5 rounded-xl bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300 transition shadow-sm cursor-pointer flex items-center justify-center"
                                                            title={t('profile.create_post_for_profile')}
                                                        >
                                                            <PlusSquare className='w-5 h-5 text-indigo-600 dark:text-indigo-400' />
                                                        </button>
                                                    }
                                                    items={createOptions}
                                                />
                                                <button
                                                    onClick={() => {
                                                        openModal('pages')
                                                        navigate('/settings');
                                                    }}
                                                    className="p-2.5 rounded-xl bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300 transition shadow-sm cursor-pointer flex items-center justify-center"
                                                    title={t('profile.settings')}
                                                >
                                                    <Settings className='w-5 h-5 text-indigo-600 dark:text-indigo-400' />
                                                </button>
                                            </div>
                                        ) : (
                                            <div className="flex items-center gap-3">
                                                {
                                                    blocked ? (
                                                        <button onClick={unblock} className="flex items-center justify-center gap-2 px-6 py-2.5 bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-800 dark:text-gray-200 rounded-xl text-sm font-semibold transition shadow-sm cursor-pointer shrink-0">
                                                            <span>{loading ? t('profile.unblocking') : t('profile.unblock')}</span>
                                                        </button>
                                                    ) : (
                                                        <>
                                                            <button onClick={() => set_follow(Number(id))} className={`flex items-center justify-center gap-2 px-6 py-2.5 ${follow ? 'bg-fuchsia-50 dark:bg-fuchsia-950/40 border border-[var(--special-purple)] text-[var(--special-purple)]' : 'bg-[var(--special-purple)] text-white'} hover:opacity-90  rounded-xl text-sm font-semibold transition shadow-sm cursor-pointer shrink-0`}>
                                                                <span>{follow ? t('profile.followed') : t('profile.follow')}</span>
                                                            </button>

                                                            {
                                                                canViewPrivateProfile && (
                                                                    <button type="button" onClick={() => profile?.id && navigate(`/messenger/${profile.id}`, { state: { id: profile.id } })} className="flex items-center justify-center gap-2 px-6 py-2.5 bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-800 dark:text-gray-200 rounded-xl text-sm font-semibold transition shadow-sm cursor-pointer shrink-0">
                                                                        <span>{t('profile.message')}</span>
                                                                    </button>
                                                                )
                                                            }
                                                        </>
                                                    )
                                                }
                                                <DropdownMenu
                                                    trigger={
                                                        <button className="p-2.5 rounded-xl bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300 transition shadow-sm cursor-pointer flex items-center justify-center">
                                                            <MoreHorizontal className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                                                        </button>
                                                    }
                                                    items={postMenuItems}
                                                />
                                            </div>
                                        )}

                                </div>

                                <p className="text-gray-600 dark:text-gray-400 text-sm max-w-2xl mb-6">
                                    {profile?.bio}
                                </p>

                                <div className="flex items-center gap-6 py-4 border-y border-gray-100 dark:border-gray-800 mb-6 text-sm">
                                    <div>
                                        <span className="font-bold text-gray-900 dark:text-gray-100 text-base">{stats.postsCount}</span> <span className="text-gray-500 dark:text-gray-400">{t('profile.posts')}</span>
                                    </div>
                                    <div>
                                        <span className={`font-bold text-gray-900 dark:text-gray-100 text-base ${canViewConnections ? 'cursor-pointer' : ''}`} onClick={canViewConnections ? () => openModal('followers') : undefined}>{stats?.followers_count} </span><span className="text-gray-500 dark:text-gray-400">{t('profile.followers')}</span>
                                    </div>
                                    <div>
                                        <span className={`font-bold text-gray-900 dark:text-gray-100 text-base ${canViewConnections ? 'cursor-pointer' : ''}`} onClick={canViewConnections ? () => openModal('followings') : undefined}>{stats?.followings_count} </span> <span className="text-gray-500 dark:text-gray-400">{t('profile.following')}</span>
                                    </div>
                                    <div>
                                        <span className="font-bold text-gray-900 dark:text-gray-100 text-base">{profile?.views_count} </span> <span className="text-gray-500 dark:text-gray-400">{t('profile.visitors')}</span>
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-sm text-gray-600 dark:text-gray-400">
                                    {
                                        profile?.location && (
                                            <div className="flex items-center gap-3 bg-gray-50 dark:bg-gray-800 p-3 rounded-xl border border-gray-100 dark:border-gray-800">
                                                <FiMapPin className="text-[var(--special-purple)] w-5 h-5" />
                                                <span>{getCountryName(profile?.location, lang)}</span>
                                            </div>
                                        )
                                    }

                                    {
                                        profile?.birth && (
                                            <div className="flex items-center gap-3 bg-gray-50 dark:bg-gray-800 p-3 rounded-xl border border-gray-100 dark:border-gray-800">
                                                <FiCalendar className="text-[var(--special-purple)] w-5 h-5" />
                                                <span>{t('profile.born_on', { date: profile.birth })}</span>
                                            </div>
                                        )
                                    }

                                    {
                                        profile?.status && (
                                            <div className="flex items-center gap-3 bg-gray-50 dark:bg-gray-800 p-3 rounded-xl border border-gray-100 dark:border-gray-800">
                                                <FiHeart className="text-[var(--special-purple)] w-5 h-5" />
                                                <span className='capitalize'>{t(`editProfile.${profile.status}`)}</span>
                                            </div>
                                        )
                                    }
                                    {
                                        profile?.gender && (
                                            <div className="flex items-center gap-3 bg-gray-50 dark:bg-gray-800 p-3 rounded-xl border border-gray-100 dark:border-gray-800">
                                                <FaVenusMars className="text-[var(--special-purple)] w-5 h-5" />
                                                <span className="capitalize">{t(`editProfile.${profile.gender}`)}</span>
                                            </div>
                                        )
                                    }
                                </div>
                            </div>
                        </div>
                        {
                            (profile?.visibility === 'private' && !canViewPrivateProfile) ? (
                                <EmptyContent icon={<Lock />} text={t('profile.private_profile')} />
                            ) : (
                                <>
                                    <div className='flex space-x-2 border-b border-gray-100 dark:border-gray-800 pb-3 mb-3 mt-3'>
                                        <button
                                            onClick={() => setActiveTab('posts')}
                                            className={`px-4 py-1.5 cursor-pointer rounded-full text-sm font-bold transition ${activeTab === 'posts' ? 'bg-[var(--special-purple)] text-white' : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700'}`}
                                        >
                                            {t('profile.posts')}
                                        </button>
                                        <button
                                            onClick={() => setActiveTab('reels')}
                                            className={`px-4 py-1.5 cursor-pointer rounded-full text-sm font-bold transition ${activeTab === 'reels' ? 'bg-[var(--special-purple)] text-white' : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700'}`}
                                        >
                                            {t('profile.reels')}
                                        </button>
                                        <button
                                            onClick={() => setActiveTab('videos')}
                                            className={`px-4 py-1.5 cursor-pointer rounded-full text-sm font-bold transition ${activeTab === 'videos' ? 'bg-[var(--special-purple)] text-white' : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700'}`}
                                        >
                                            {t('profile.videos')}
                                        </button>
                                    </div>
                                    <div className='mt-3'>
                                        {
                                            activeTab === 'posts' && (
                                                <div className="space-y-6">
                                                    <div>
                                                        <h3 className="text-sm font-bold text-gray-500 dark:text-gray-400 uppercase mb-3">{t('discover.filters.posts')}</h3>
                                                        <PostGrid posts={posts_list} isFetchingNextPage={isFetchingNextPage} hasNextPage={hasNextPage} fetchNextPage={fetchNextPage} isLoading={postsLoading} emptyText={t('feed.noPostsYet')} />
                                                    </div>
                                                </div>
                                            )
                                        }

                                        {
                                            activeTab === 'reels' && (
                                                <div className='space-y-6'>
                                                    <div>
                                                        <h3 className="text-sm font-bold text-gray-500 dark:text-gray-400 uppercase mb-3">{t('discover.filters.reels')}</h3>
                                                        <PostsGrid data={reels} isFetchingNextPage={isFetchingNextPageReels} hasNextPage={hasNextPageReels} fetchNextPage={fetchNextPageReels} />
                                                    </div>
                                                </div>
                                            )
                                        }

                                        {
                                            activeTab === 'videos' && (
                                                <div className='space-y-6'>
                                                    <div>
                                                        <h3 className="text-sm font-bold text-gray-500 dark:text-gray-400 uppercase mb-3">{t('discover.filters.videos')}</h3>
                                                        <PostGrid posts={videos} isFetchingNextPage={isFetchingNextPage} hasNextPage={hasNextPage} fetchNextPage={fetchNextPage} isLoading={postsLoading} />
                                                    </div>
                                                </div>
                                            )
                                        }
                                    </div>
                                </>
                            )
                        }

                    </div >

                )
            }
        </MainLayout >
    )
}
