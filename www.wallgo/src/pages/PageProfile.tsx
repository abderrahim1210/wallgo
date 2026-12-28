import { useEffect, useRef, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { MainLayout } from '../layouts/MainLayout';
import { PostGrid } from '../templates/PostGrid';
import { Check, Clapperboard, Flag, MoreHorizontal, Pencil, PlusIcon, PlusSquare, Settings, Share2, User, Users } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';

import { api, isAxiosError } from '../services/api';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { EmptyContent } from '../components/EmptyContent';
import { useAuth } from '../hooks/AuthProvider';
import { useModal } from '../hooks/ModalProvider';
import ModalTemplate from '../templates/ModalTemplate';
import { PageSettings } from '../components/PageSettings';
import { useFollowPG } from '../hooks/useFollowPG';
import { Skeleton } from '../templates/Skeleton';
import { ErrorPage } from '../components/ErrorPage';
import { DropdownMenu, type DropdownItem } from '../templates/DropdownMenu';
import ShareDropdown from '../components/ShareDropdown';
import { Report } from '../components/Report';
import { useTranslation } from 'react-i18next';
import PostsGrid from '../templates/PostsGrid';
import FollowersPageGroup from '../components/FollowersPageGroup';
import Gallery from '../templates/Gallery';
import type { Post, Reel } from '../types';
import StoryIcon from '../Icons/StoryIcon';
import useHasStories from './Stories/useHasStories';

type PaginatedResult<T> = {
    current_page: number;
    last_page: number;
    data: T[];
};

type PageContentResult<T> = PaginatedResult<T> | T[];

export const PageProfile = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const { t } = useTranslation();

    const fetchPage = async () => {
        try {
            const res = await api.get(`/pages/${id}`, { withCredentials: true });
            if (res.data.success) return res.data.page;
        } catch (err: unknown) {
            console.error(isAxiosError(err) ? err.response?.data : err);
            throw err;
        }
    }

    const fetchPosts = async ({ pageParam = 1 }: { pageParam?: number }) => {
        try {
            const res = await api.get<{ success: boolean; posts: PageContentResult<Post> }>(`/pages/${id}/posts?page=${pageParam}`, { withCredentials: true });
            if (res.data.success) return res.data.posts;
        } catch (err: unknown) {
            console.error(isAxiosError(err) ? err.response?.data : err);
        }
    }

    const fetchReels = async ({ pageParam = 1 }: { pageParam?: number }) => {
        try {
            const res = await api.get<{ success: boolean; reels: PageContentResult<Reel> }>(`/pages/${id}/reels?page=${pageParam}`, { withCredentials: true, withXSRFToken: true });
            if (res.data.success) return res.data.reels;
        } catch (err: unknown) {
            console.error(isAxiosError(err) ? err.response?.data : err);
        }
    }

    const { data: page, isLoading: pageLoading, isError: pageError, error: pageQueryError } = useQuery({
        queryKey: ['page', id],
        queryFn: fetchPage,
        enabled: Boolean(id),
    });

    const { data: ps, isLoading: postsLoading, isFetchingNextPage, hasNextPage, fetchNextPage } = useInfiniteQuery({
        queryKey: ['posts_pages', id],
        queryFn: fetchPosts,
        getNextPageParam: (lastPage) => {
            if (lastPage && !Array.isArray(lastPage) && lastPage.current_page < lastPage.last_page) {
                return lastPage.current_page + 1;
            }
            return undefined;
        },
        initialPageParam: 1,
        enabled: Boolean(id),
    });

    const { data: rls, isFetchingNextPage: isFetchingNextPageReels, hasNextPage: hasNextPageReels, fetchNextPage: fetchNextPageReels } = useInfiniteQuery({
        queryKey: ['reels_pages', id],
        queryFn: fetchReels,
        getNextPageParam: (lastPage) => {
            if (lastPage && !Array.isArray(lastPage) && lastPage.current_page < lastPage.last_page) {
                return lastPage.current_page + 1;
            }
            return undefined;
        },
        initialPageParam: 1,
        enabled: Boolean(id),
    });

    const posts: Post[] = ps?.pages.flatMap((page) => Array.isArray(page) ? [] : page?.data || []) || [];
    const reels: Reel[] = rls?.pages.flatMap((page) => Array.isArray(page) ? [] : page?.data || []) || [];
    const videos = posts?.filter(p => p?.media_url?.includes('video')) || [];

    const [followOverride, setFollowOverride] = useState<{ pageId: number; source: boolean; value: boolean } | null>(null);
    const sourceFollowed = Boolean(page?.is_followed);
    const followed = followOverride && followOverride.pageId === page?.id && followOverride.source === sourceFollowed
        ? followOverride.value
        : sourceFollowed;

    const { user } = useAuth()!;
    const { isExist: pageHasStories, hasUnseen: pageHasUnseen } = useHasStories({
        page_id: page?.id,
    });

    const { handleFollow } = useFollowPG();

    const follow = () => {
        handleFollow(page?.id, 'page');
        if (page) {
            setFollowOverride({ pageId: page.id, source: sourceFollowed, value: !followed });
        }
    }

    const { show, openModal, closeModal } = useModal()!;
    const postMenuItems: DropdownItem[] = [
        {
            label: t('profile.share_page'),
            icon: <Share2 className="w-4 h-4 text-blue-500 dark:text-blue-400" />,
            onClick: () => openModal(`share-${page?.id}`),
        },

        {
            label: t('profile.report_page'),
            icon: <Flag className="w-4 h-4 text-red-500 dark:text-red-400" />,
            danger: true,
            onClick: () => openModal(`report-${page?.id}`),
        },
    ];

    const createOptions = [
        {
            label: t('profile.create_post_for_page'),
            icon: <PlusIcon className="w-4 h-4 text-[var(--special-purple)]" />,
            onClick: () => { navigate('/create_post', { state: { pageId: page?.id, contentGroup: '', pageName: page?.name } }) },
        },
        {
            label: t('profile.create_story_for_page'),
            icon: <StoryIcon className="w-4 h-4 text-[var(--special-purple)]" />,
            onClick: () => { navigate('/create_story', { state: { pageId: page?.id, contentGroup: '', pageName: page?.name } }) },
        },
        {
            label: t('profile.create_reel_for_page'),
            icon: <Clapperboard className="w-4 h-4 text-[var(--special-purple)]" />,
            onClick: () => { navigate('/create_reel', { state: { pageId: page?.id, pageName: page?.name } }) },
        },
    ];

    const [activeTab, setActiveTab] = useState<'posts' | 'videos' | 'reels' | 'about'>('posts');

    const fetchFollowers = async () => {
        try {
            const res = await api.get(`/pages/${page?.id}/followers`, { withCredentials: true, withXSRFToken: true });
            if (res.data.success) return res.data.followers;
        } catch (err: unknown) {
            console.error(isAxiosError(err) ? err.response?.data : err);
        }
    }

    const { data: followersList } = useQuery({
        queryKey: ['pages-followers', page?.id],
        queryFn: fetchFollowers,
        enabled: Boolean(page?.id),
    });

    const pageRef = useRef<HTMLDivElement>(null);

    const incrementView = async (pageId: number) => {
        try {
            await api.patch(`/pages/${pageId}/impression`, {}, { withCredentials: true, withXSRFToken: true })
        } catch (error: any) {
            console.error(error);
        }
    }

    useEffect(() => {
        const el = pageRef.current;
        if (!el || !page?.id || user?.id === page.owner_id) return;

        let timer: ReturnType<typeof setTimeout> | undefined;

        const observer = new IntersectionObserver(([entry]) => {
            clearTimeout(timer);
            if (entry.isIntersecting) {
                timer = setTimeout(() => {
                    incrementView(page.id);
                    observer.disconnect();
                }, 1500);
            }
        }, { threshold: 0.2 });

        observer.observe(el);

        return () => {
            clearTimeout(timer);
            observer.disconnect();
        };
    }, [page?.id, pageLoading]);

    if (!id) return <p>{t('profile.page_not_found')}</p>;

    return (
        <MainLayout>
            <Helmet>
                <title>{t('common.pages')}</title>
            </Helmet>

            {
                show === `page-${page?.id}-settings` && (
                    <ModalTemplate show={show} closeModal={closeModal}>
                        <PageSettings page_id={page?.id} type='Page' />
                    </ModalTemplate>
                )
            }

            {
                show === `share-${page?.id}` && (
                    <ModalTemplate show={show} closeModal={closeModal}>
                        <ShareDropdown url={window.location.href} />
                    </ModalTemplate>
                )
            }

            {
                show === `report-${page?.id}` && (
                    <ModalTemplate show={show} closeModal={closeModal}>
                        <Report id={page?.id} type='page' />
                    </ModalTemplate>
                )
            }

            {
                show === `followers-page-${page?.id}` && (
                    <ModalTemplate show={show} closeModal={closeModal}>
                        <div>
                            {
                                followersList?.length > 0 ? followersList.map((u: { id: number; username: string; name: string; avatar_url: string; }) => (
                                    <FollowersPageGroup u={u} user={user} obj={page} type='pages' />
                                )) : (
                                    <EmptyContent text={t('profile.no_followers_group')} icon={<User />} />
                                )
                            }
                        </div>
                    </ModalTemplate>
                )
            }

            {
                pageLoading ? (
                    <Skeleton type='profile' />
                ) : pageError ? (
                    <div className='mt-10'>
                        <ErrorPage error={pageQueryError} />
                    </div>
                ) : (
                    <div className="max-w-4xl mx-auto px-4 py-6" ref={pageRef}>
                        <div className="bg-white dark:bg-gray-900 rounded-3xl border border-gray-100 dark:border-gray-800 shadow-sm overflow-hidden">
                            <div className="h-48 w-full bg-gray-200 dark:bg-gray-700 relative">
                                <Gallery items={[{ src: page?.banner_url ?? '/backgrounds/users_banner.svg', alt: page?.name ?? '' }]}>
                                    {(openMedia) => (
                                        <button type="button" onClick={() => openMedia(0)} className="h-full w-full cursor-zoom-in" aria-label={page?.name}>
                                            <img src={page?.banner_url ?? '/backgrounds/users_banner.svg'} alt="" className="h-full w-full object-cover" />
                                        </button>
                                    )}
                                </Gallery>
                            </div>

                            <div className="px-6 pb-6 relative">
                                <div className="flex justify-between items-end -mt-12 mb-4">
                                    <div className={`w-24 h-24 rounded-full overflow-hidden shadow-md ${pageHasStories
                                        ? `p-[3px] ${pageHasUnseen
                                            ? 'bg-gradient-to-tr from-[var(--special-purple)] via-[var(--special-purple)] to-pink-500'
                                            : 'bg-gray-300 dark:bg-gray-700'}`
                                        : 'border-4 border-white bg-white dark:bg-gray-900'
                                        }`}>
                                        <Gallery items={[{ src: page?.logo_url ?? '/icons/users.svg', alt: page?.name ?? '' }]}>
                                            {(openMedia) => (
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        if (pageHasStories && page?.id) {
                                                            navigate(`/story/page/${page.id}`);
                                                            return;
                                                        }
                                                        openMedia(0);
                                                    }}
                                                    className="h-full w-full cursor-pointer overflow-hidden rounded-full"
                                                    aria-label={page?.name}
                                                >
                                                    <img src={page?.logo_url ?? '/icons/users.svg'} alt="" className="h-full w-full object-cover" />
                                                </button>
                                            )}
                                        </Gallery>
                                    </div>

                                    {
                                        user?.id === page?.owner.id ? (
                                            <div className='gap-1 flex  '>
                                                <DropdownMenu
                                                    trigger={
                                                        <button
                                                            className="p-2.5 rounded-xl bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300 transition shadow-sm cursor-pointer flex items-center justify-center"
                                                            title={t('profile.create_post_for_group')}
                                                        >
                                                            <PlusSquare className='w-5 h-5 text-indigo-600 dark:text-indigo-400' />
                                                        </button>
                                                    }
                                                    items={createOptions}
                                                />
                                                <button
                                                    onClick={() => openModal(`page-${page?.id}-settings`)}
                                                    className="p-2.5 rounded-xl bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300 transition shadow-sm cursor-pointer flex items-center justify-center"
                                                    title={t('profile.settings')}
                                                >
                                                    <Settings className='w-5 h-5 text-indigo-600 dark:text-indigo-400' />
                                                </button>
                                                <button
                                                    onClick={() => navigate(`/pages/${page?.id}/edit`)}
                                                    className="p-2.5 rounded-xl bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300 transition shadow-sm cursor-pointer flex items-center justify-center"
                                                    title={t('profile.edit_page')}
                                                >
                                                    <Pencil className='w-5 h-5 text-[var(--special-purple)]' />
                                                </button>
                                            </div>
                                        ) : (
                                            <div className='flex items-center gap-3'>
                                                <button
                                                    onClick={follow}
                                                    className={`px-6 py-2.5 rounded-xl font-semibold text-sm transition shadow-sm cursor-pointer flex items-center gap-2 ${followed
                                                        ? 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700'
                                                        : 'bg-[var(--special-purple)] text-white hover:opacity-90'
                                                        }`}
                                                >
                                                    {followed ? <><Check className="w-4 h-4" /> {t('profile.following')}</> : t('profile.follow_page')}
                                                </button>
                                                <DropdownMenu
                                                    trigger={
                                                        <button className="p-2.5 rounded-xl bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300 transition shadow-sm cursor-pointer flex items-center justify-center">
                                                            <MoreHorizontal className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                                                        </button>
                                                    }
                                                    items={postMenuItems}
                                                />
                                            </div>
                                        )
                                    }
                                </div>

                                <div>
                                    <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">{page?.name}</h1>
                                    <p className="text-sm capitalize text-gray-500 dark:text-gray-400">{page?.category}</p>
                                </div>

                                <div className="flex items-center gap-4 mt-4 pt-4 border-t border-gray-100 dark:border-gray-800 text-sm text-gray-600 dark:text-gray-400">
                                    <span className="flex items-center gap-1.5 font-medium cursor-pointer" onClick={() => openModal(`followers-page-${page?.id}`)}>
                                        <Users className="w-4 h-4 text-[var(--special-purple)]" />
                                        {page?.followers_count} {t('profile.followers')}
                                    </span>
                                </div>
                            </div>
                        </div>

                        <div className="mt-6">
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
                            <h2 className="text-xl font-bold text-gray-900 dark:text-gray-100 mb-4 capitalize">{activeTab}</h2>

                            <div className="space-y-4">
                                {
                                    activeTab === 'posts' && (
                                        <div className="space-y-6">
                                            {posts?.length > 0 && (
                                                <div>
                                                    <h3 className="text-sm font-bold text-gray-500 dark:text-gray-400 uppercase mb-3">{t('discover.filters.posts')}</h3>
                                                    <PostGrid posts={posts} isFetchingNextPage={isFetchingNextPage} hasNextPage={hasNextPage} fetchNextPage={fetchNextPage} isLoading={postsLoading} />
                                                </div>
                                            )}
                                        </div>
                                    )
                                }

                                {
                                    activeTab === 'reels' && (
                                        <div className='space-y-6'>
                                            {reels?.length > 0 && (
                                                <div>
                                                    <h3 className="text-sm font-bold text-gray-500 dark:text-gray-400 uppercase mb-3">{t('discover.filters.reels')}</h3>
                                                    <PostsGrid data={reels} isFetchingNextPage={isFetchingNextPageReels} hasNextPage={hasNextPageReels} fetchNextPage={fetchNextPageReels} />
                                                </div>
                                            )}
                                        </div>
                                    )
                                }

                                {
                                    activeTab === 'videos' && (
                                        <div className="space-y-6">
                                            {posts?.length > 0 && (
                                                <div>
                                                    <h3 className="text-sm font-bold text-gray-500 dark:text-gray-400 uppercase mb-3">{t('discover.filters.videos')}</h3>
                                                    <PostGrid posts={videos} isFetchingNextPage={isFetchingNextPage} hasNextPage={hasNextPage} fetchNextPage={fetchNextPage} isLoading={postsLoading} />
                                                </div>
                                            )}
                                        </div>
                                    )
                                }
                            </div>
                        </div>
                    </div>
                )
            }
        </MainLayout>
    )
}
