import React, { useEffect, useState } from 'react'
import { MainLayout } from '../layouts/MainLayout'
import { PostCard } from './Post/PostCard';
import { Bookmark, Code, Compass, Flame, Globe, ImageIcon, Layers, Pencil, Plus, Settings, TrendingUp, Users } from 'lucide-react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useModal } from '../hooks/ModalProvider';
import ModalTemplate from '../templates/ModalTemplate';
import axios from 'axios';
import type { Post, User } from '../types';
import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query';
import { PostGrid } from '../templates/PostGrid';
import toast from 'react-hot-toast';
import { useFollow } from '../hooks/useFollow';
import { FollowUser } from '../components/FollowUser';
import Spinner from '../templates/Spinner';
import { ErrorPage } from '../components/ErrorPage';
import { useTranslation } from 'react-i18next';
import StoriesBar from './Stories/StoriesBar';

export const Home = () => {
  const { t } = useTranslation();
  const api_url = 'https://api.wallgo.test';

  const fetchPosts = async ({ pageParam = 1 }): Promise<Post[]> => {
    try {
      const res = await axios.get(`${api_url}/posts?page=${pageParam}`, { withCredentials: true, withXSRFToken: true });
      return res.data.success ? res.data.posts : [];
    } catch (err: any) {
      console.log(err?.response?.data?.message);
      throw err;
    }
  }

  const { data: ps, isLoading: postsLoading, isError: postsError, error: postsQueryError, fetchNextPage, hasNextPage, isFetchingNextPage } = useInfiniteQuery({
    queryKey: ['posts'],
    queryFn: fetchPosts,
    getNextPageParam: (lastPage: any) => {
      if (lastPage.current_page < lastPage.last_page) {
        return lastPage.current_page + 1;
      }
      return undefined;
    },
    initialPageParam: 1
  });
  const posts: Post[] = ps?.pages.flatMap((page: any) => page?.data || []) || [];

  const navigate = useNavigate();
  const fetchInfos = async () => {
    try {
      const res = await axios.get(`${api_url}/get_user`, { withCredentials: true, withXSRFToken: true });
      if (res.data.success) return res.data;
    } catch (err: any) {
      console.error(err?.response?.data);
    }
  }

  const fetchUsers = async () => {
    try {
      const res = await axios.get(`${api_url}/get_suggested_users`, { withCredentials: true, withXSRFToken: true });
      if (res.data.success) return res.data.users;
    } catch (err: any) {
      console.error(err?.response?.data);
    }
  }

  const { data: users = [] } = useQuery({
    queryKey: ['suggested_users'],
    queryFn: fetchUsers,
    staleTime: 1000 * 60 * 5,
    refetchOnWindowFocus: false,
  });

  const { data } = useQuery({
    queryKey: ['user_data_home'],
    queryFn: fetchInfos,
    staleTime: 1000 * 60 * 5,
    refetchOnWindowFocus: false,
  });


  const fetchSearches = async () => {
    try {
      const res = await axios.get(`${api_url}/searches`, { withCredentials: true, withXSRFToken: true });
      if (res.data.success) return res.data.searches;
    } catch (err: any) {
      console.error(err?.response.data);
    }
  }
  const { data: searches = [] } = useQuery({
    queryKey: ['searches'],
    queryFn: fetchSearches
  });

  const profile = data?.user || null;
  const stats = data?.stats || [];
  const quotes = [
    t('feed.quoteOne'),
    t('feed.quoteTwo'),
    t('feed.quoteThree'),
    t('feed.quoteFour'),
  ];
  const [currentIndex, setCurrentIndex] = useState(0);
  const [fade, setFade] = useState(true);
  const [write, isWrite] = useState(false);
  const [content, setContent] = useState('');

  useEffect(() => {
    const interval = setInterval(() => {
      setFade(false);
      setTimeout(() => {
        setCurrentIndex((prevIndex) => (prevIndex + 1) % quotes.length);
        setFade(true);
      }, 300);
    }, 4000);

    return () => clearInterval(interval);
  }, []);

  const checkWrite = (e: React.ChangeEvent<HTMLInputElement>) => {
    isWrite(e.target.value.trim().length > 0);
    setContent(e.target.value);
  }

  const handleSubmit = async () => {
    if (content === '') return toast.error(t('feed.typeTextToPost'));
    try {
      const res = await axios.post(`${api_url}/posts/create`, { content: content }, { withCredentials: true, withXSRFToken: true });
      if (res.data.success) {
        toast.success(res.data.message || t('feed.postUploaded'));
        setTimeout(() => {
          navigate('/account/profile');
        }, 1000);
      } else {
        toast.error(res.data.message || t('feed.postUploadFailed'));
        console.error(res.data.message);
      }
    } catch (err: any) {
      console.log(err?.response?.data);
    }
  }

  const redirectToProfile = () => {
    navigate(`/account/profile`);
  }

  const { add_follow } = useFollow();

  return (
    <MainLayout>
      <div className="min-h-screen bg-gray-50/50 dark:bg-gray-800/50 pb-20 md:pb-10">
        <div className="max-w-7xl mx-auto pt-6 px-2 flex justify-center lg:gap-6">

          <aside className="hidden lg:block w-64 shrink-0">
            <div className="sticky top-20 space-y-4">

              {
                profile ? (
                  <>
                    <div className="bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 rounded-2xl p-4 shadow-sm">
                      <div className="flex items-center space-x-3 mb-3 pb-3 border-b border-gray-100 dark:border-gray-800">
                        <img
                          src={profile?.avatar_url ?? '/icons/avatar1.svg'}
                          alt={t('common.profile')}
                          className="w-11 h-11 rounded-full object-cover border-2 border-purple-100 dark:border-purple-900/60"
                        />
                        <div className="overflow-hidden">
                          <h4 className="font-semibold text-sm text-gray-900 dark:text-gray-100 truncate">{profile?.name}</h4>
                          <p className="text-xs text-gray-500 dark:text-gray-400 truncate">@{profile?.username}</p>
                        </div>
                      </div>
                      <div className="flex justify-around text-center py-1 text-xs text-gray-600 dark:text-gray-400">
                        <div>
                          <span className="block font-bold text-gray-900 dark:text-gray-100 text-sm">{stats?.postsCount}</span>
                          <span>{t('feed.posts')}</span>
                        </div>
                        <div className="border-r border-gray-100 dark:border-gray-800"></div>
                        <div>
                          <span className="block font-bold text-gray-900 dark:text-gray-100 text-sm">{stats?.followers_count}</span>
                          <span className='cursor-pointer' onClick={() => redirectToProfile()}>{t('feed.followers')}</span>
                        </div>
                        <div className="border-r border-gray-100 dark:border-gray-800"></div>
                        <div>
                          <span className="block font-bold text-gray-900 dark:text-gray-100 text-sm">{stats?.followings_count}</span>
                          <span className='cursor-pointer' onClick={() => redirectToProfile()}>{t('feed.following')}</span>
                        </div>
                      </div>
                    </div>

                    <div className="bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 rounded-2xl p-4 shadow-sm space-y-2">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-gray-400 dark:text-gray-500 px-4 mb-2">{t('common.discover')}</h3>

                      <button onClick={() => navigate('/pages')} className="w-full flex items-center space-x-3 px-4 py-3 rounded-xl text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 hover:text-gray-900 dark:hover:text-gray-100 transition-colors font-medium text-sm cursor-pointer">
                        <Layers className="w-5 h-5 text-emerald-500 dark:text-emerald-400" />
                        <span>{t('common.pages')}</span>
                      </button>

                      <button onClick={() => navigate('/groups')} className="w-full flex items-center space-x-3 px-4 py-3 rounded-xl text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 hover:text-gray-900 dark:hover:text-gray-100 transition-colors font-medium text-sm cursor-pointer">
                        <Users className="w-5 h-5 text-[var(--special-red)]" />
                        <span>{t('common.groups')}</span>
                      </button>

                      <button onClick={() => navigate('/saved_posts')} className="w-full flex items-center space-x-3 px-4 py-3 rounded-xl text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 hover:text-gray-900 dark:hover:text-gray-100 transition-colors font-medium text-sm cursor-pointer">
                        <Bookmark className="w-5 h-5 text-purple-500 dark:text-purple-400" />
                        <span>{t('common.bookmarks')}</span>
                      </button>

                      <button onClick={() => navigate('/settings')} className="w-full flex items-center space-x-3 px-4 py-3 rounded-xl text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 text-sm transition-colors cursor-pointer">
                        <Settings className="w-5 h-5 text-[var(--special-gray)]" />
                        <span>{t('common.settings')}</span>
                      </button>

                      <div className="pt-3 border-t border-gray-100 dark:border-gray-800 mt-3">
                        <button onClick={() => navigate('/create_post')} className="w-full py-3 bg-[var(--special-purple)] text-white font-medium text-sm rounded-xl shadow-md shadow-purple-600/20 flex items-center justify-center space-x-2 transition-all cursor-pointer hover:bg-[var(--special-white)] hover:text-[var(--special-purple)] hover:border hover:border-[var(--special-purple)]">
                          <Plus className="w-5 h-5" />
                          <span>{t('feed.createPost')}</span>
                        </button>
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="bg-gradient-to-br from-purple-900 via-purple-800 to-indigo-900 rounded-2xl p-5 text-white shadow-md space-y-4 relative overflow-hidden">
                      <div className="absolute -right-6 -bottom-6 w-24 h-24 bg-white/10 rounded-full blur-xl pointer-events-none"></div>

                      <div className="space-y-1.5 relative z-10">
                        <h3 className="font-bold text-base tracking-tight">{t('feed.joinTitle')}</h3>
                        <p className="text-xs text-purple-200 dark:text-purple-300 leading-relaxed">
                          {t('feed.joinDescription')}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 pt-1 relative z-10">
                        <Link
                          to="/account/login"
                          className="flex-1 py-2.5 px-3 bg-white dark:bg-gray-900 hover:bg-purple-50 dark:hover:bg-purple-950/40 text-purple-900 dark:text-purple-200 text-xs font-semibold rounded-xl text-center transition shadow-sm"
                        >
                          {t('feed.signIn')}
                        </Link>
                        <Link
                          to="/account/signup"
                          className="flex-1 py-2.5 px-3 bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold rounded-xl text-center transition shadow-sm border border-purple-500/50"
                        >
                          {t('feed.signUp')}
                        </Link>
                      </div>
                    </div>
                  </>
                )
              }
            </div>
          </aside>

          <main className="w-full max-w-xl shrink-0">
            {
              !profile && (
                <>
                  <div className="lg:hidden bg-gradient-to-br from-purple-900 via-purple-800 to-indigo-900 rounded-2xl p-5 text-white shadow-md space-y-4 relative overflow-hidden">
                    <div className="absolute -right-6 -bottom-6 w-24 h-24 bg-white/10 rounded-full blur-xl pointer-events-none"></div>

                    <div className="space-y-1.5 relative z-10">
                      <h3 className="font-bold text-base tracking-tight">{t('feed.joinTitle')}</h3>
                      <p className="text-xs text-purple-200 dark:text-purple-300 leading-relaxed">
                        {t('feed.joinDescription')}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 pt-1 relative z-10">
                      <Link
                        to="/account/login"
                        className="flex-1 py-2.5 px-3 bg-white dark:bg-gray-900 hover:bg-purple-50 dark:hover:bg-purple-950/40 text-purple-900 dark:text-purple-200 text-xs font-semibold rounded-xl text-center transition shadow-sm"
                      >
                        {t('feed.signIn')}
                      </Link>
                      <Link
                        to="/account/signup"
                        className="flex-1 py-2.5 px-3 bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold rounded-xl text-center transition shadow-sm border border-purple-500/50"
                      >
                        {t('feed.signUp')}
                      </Link>
                    </div>
                  </div>
                </>
              )
            }
            <div className="bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 rounded-2xl p-4 shadow-sm mb-6 w-full">
              <StoriesBar />
              <div className='mb-3 px-1 h-10 flex items-center overflow-hidden'>
                <p className={`quote text-2xs text-gray-500 dark:text-gray-400 transition-opacity duration-300 ${fade ? 'opacity-100' : 'opacity-0'}`}>
                  {quotes[currentIndex]}
                </p>

              </div>
              <div className='flex items-center space-x-3 flex-1 min-w-0'>
                <img
                  src={profile?.avatar_url ?? '/icons/avatar1.svg'}
                  alt={t('common.profile')}
                  className="w-10 h-10 rounded-full object-cover shrink-0"
                />
                <div className="relative flex-1 flex items-center space-x-2 min-w-0">
                  <input
                    name='content'
                    value={content}
                    type="text"
                    placeholder={profile?.username
                      ? t('feed.whatsOnYourMind', { username: profile.username })
                      : t('feed.whatsOnYourMindNoName')}
                    onChange={checkWrite}
                    className="w-full bg-gray-100/80 dark:bg-gray-800/80 hover:bg-gray-100 dark:hover:bg-gray-800 focus:bg-white dark:focus:bg-gray-900 focus:ring-2 focus:ring-purple-500/20 focus:border-[var(--special-purple)] transition-all rounded-full px-4 py-2.5 text-sm text-gray-800 dark:text-gray-200 outline-none border border-gray-200 dark:border-gray-700"
                  />
                  {
                    write && (
                      <button onClick={handleSubmit} className='px-5 py-2.5 bg-[var(--special-purple)] text-white text-sm font-medium rounded-full hover:opacity-90 transition-all shadow-sm cursor-pointer animate-fadeIn font-semibold shrink-0'>{t('feed.post')}</button>
                    )
                  }
                </div>
              </div>


            </div>

            <div className="space-y-4">
              {
                postsLoading ? (
                  <Spinner text={t('feed.fetchingPosts')} type='mini' />
                ) : postsError ? (
                  <ErrorPage error={postsQueryError} />
                ) : (
                  <PostGrid posts={posts} isLoading={postsLoading} fetchNextPage={fetchNextPage} hasNextPage={hasNextPage} isFetchingNextPage={isFetchingNextPage} suggested_follow={users} />
                )
              }
            </div>
          </main>

          <aside className="hidden xl:block w-80 shrink-0 space-y-6">
            <div className="sticky top-20 space-y-4">

              {
                searches.length > 0 && (
                  <div className="bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 rounded-2xl p-5 shadow-sm">
                    <div className="flex items-center space-x-2 mb-4 text-gray-900 dark:text-gray-100 font-bold text-sm">
                      <TrendingUp className="w-4 h-4 text-[var(--special-purple)]" />
                      <span>{t('feed.trendingForYou')}</span>
                    </div>
                    <div className="space-y-3">
                      {
                        searches?.map((item: any, index: number) => (
                          <div className="cursor-pointer group">
                            <h4 className="text-sm font-semibold text-gray-800 dark:text-gray-200 group-hover:text-[var(--special-purple)] transition-colors">#{item.term}</h4>
                            <p className="text-xs text-gray-500 dark:text-gray-400">{t('feed.searchCount', { count: item.searchs_count })}</p>
                          </div>
                        ))
                      }
                    </div>
                  </div>
                )
              }

              {
                users?.length > 0 && (
                  <div className="bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 rounded-2xl p-5 shadow-sm">
                    <div className="flex items-center space-x-2 mb-4 text-gray-900 dark:text-gray-100 font-bold text-sm">
                      <Users className="w-4 h-4 text-[var(--special-purple)]" />
                      <span>{t('feed.whoToFollow')}</span>
                    </div>
                    {
                      users?.map((u: User, index: number) => (
                        <FollowUser user={u} onFollow={add_follow} key={index} />
                      ))
                    }
                  </div>
                )
              }
            </div>
          </aside>

        </div>
      </div>
    </MainLayout>
  )
}
