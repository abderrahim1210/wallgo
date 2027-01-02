import React, { useEffect, useState } from 'react'
import { MainLayout } from '../layouts/MainLayout'
import { Helmet } from 'react-helmet-async'
import { Bell, ChartArea, ChevronRight, Globe, LogOut, Moon, Settings as SettingsIcon, Shield, ShieldOff, User, UserRoundMinus, UserX } from 'lucide-react'
import { useAuth } from '../hooks/AuthProvider'

import { Link, useNavigate } from 'react-router-dom'
import { api, isAxiosError } from '../services/api'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import LoadingButton from '../Icons/LoadingButton'
import { useTranslation } from 'react-i18next'
import useDarkMode from '../hooks/useDarkMode'
import { clearUserCache } from '../services/queryClient'
import { crumblet } from 'crumblet'
import { PasswordInput } from '../components/PasswordInput'
import { firePasswordAlert } from '../helpers/firePasswordAlert'

export const Settings = () => {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState('account');
  const [unblockingUserId, setUnblockingUserId] = useState<number | null>(null);
  const { user } = useAuth()!;
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState({
    visibility: 'public',
    currentPassword: '',
    password: '',
    emails_likes_notifications: false,
    new_follower_alerts: false,
    show_online: true
  });

  useEffect(() => {
    if (user) {
      setData({
        visibility: user?.visibility,
        password: '',
        currentPassword: '',
        emails_likes_notifications: Boolean(user?.emails_likes_notifications),
        new_follower_alerts: Boolean(user?.new_follower_alerts),
        show_online: Boolean(user?.show_online ?? true)
      })
    }
  }, [user]);

  const navigate = useNavigate();

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, type } = e.target;
    if (type === 'checkbox') {
      const { checked } = e.target as HTMLInputElement;
      setData(prev => ({ ...prev, [name]: checked }));
    } else {
      const { value } = e.target;
      setData(prev => ({ ...prev, [name]: value }));
    }
  }

  const handleSubmit = async () => {
    setLoading(true);
    try {
      await api.post(`/settings`, data, { withCredentials: true, withXSRFToken: true }).then(res => {
        if (res.data.success) {
          setLoading(false);
          crumblet.success(t('settings.updatedSuccessfully'));
          setTimeout(() => {
            window.location.reload();
          }, 1000);
        }
        else {
          setLoading(false);
          crumblet.error(t('settings.updateFailed'));
          console.log(res.data.message);
        }
      });
    } catch (err: any) {
      setLoading(false);
      crumblet.error(err?.response?.data?.message || t('settings.updateFailed'));
      console.log(err?.response?.data);
    }
  }

  const handleLogOut = async () => {
    try {
      const res = await api.delete(`/logout`, { withCredentials: true, withXSRFToken: true });
      if (res.data.success) {
        clearUserCache();
        queryClient.setQueryData(['user'], null);
        crumblet.success(t('common.logoutSuccess'));
        setTimeout(() => {
          navigate('/account/login');
        }, 1000);
      }
    } catch (err: any) {
      console.error(err?.response?.data);
      crumblet.error(t('settings.logoutFailed'));
    }
  }

  const { i18n, t } = useTranslation();
  const { theme, setTheme } = useDarkMode();

  const { data: blockedUsers = [], isLoading: blockedUsersLoading, isError: blockedUsersError, refetch: refetchBlockedUsers } = useQuery({
    queryKey: ['blocked-users'],
    queryFn: async () => {
      const res = await api.get<{ success: boolean; users: { id: number; name: string; username: string; avatar_url: string | null }[] }>(
        `/blocked-users`,
        { withCredentials: true, withXSRFToken: true }
      );
      if (!res.data.success) throw new Error('Failed to fetch blocked users');
      return res.data.users;
    },
    enabled: activeTab === 'blockeds',
  });

  const handleUnblock = async (blockedId: number) => {
    setUnblockingUserId(blockedId);
    try {
      const res = await api.delete<{ success: boolean; message?: string }>(
        `/unblock`,
        { data: { blocked_id: blockedId }, withCredentials: true, withXSRFToken: true }
      );
      if (!res.data.success) throw new Error('Failed to unblock user');
      crumblet.success(t('settings.userUnblocked'));
      await refetchBlockedUsers();
    } catch (err) {
      console.error(err);
      crumblet.error(t('settings.unblockFailed'));
    } finally {
      setUnblockingUserId(null);
    }
  };

  const handleThemeChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const selectedTheme = e.target.value;
    if (selectedTheme === 'light' || selectedTheme === 'dark' || selectedTheme === 'system') {
      setTheme(selectedTheme);
    }
  }

  const handleChangeLanguages = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const lang = e.target.value;
    i18n.changeLanguage(lang);
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.lang = lang;
  }

  const handleDeleteAccount = async () => {
    const result = await firePasswordAlert({
      title: t('common.deleteAccount'),
      text: t('common.confirmDeleteAccount'),
      icon: 'warning',
      input: 'password',
      placeholder: t('common.password'),
      showCancel: true,
      confirmText: t('feed.yesDelete'),
      confirmColor: '#dc2626',
      cancelText: t('feed.cancel'),
      preConfirm: async (password: string) => {
        if (!password) throw new Error(t('common.passwordRequired'));
        try {
          await api.delete('/account', { data: { password }, withCredentials: true, withXSRFToken: true });
          return true;
        } catch (err) {
          const message = isAxiosError(err) ? err.response?.data?.message : null;
          throw new Error(message ?? t('common.deleteAccountFailed'));
        }
      },
    });

    if (result.isConfirmed) {
      clearUserCache();
      queryClient.setQueryData(['user'], null);
      navigate('/account/login');
    }
  };
  const handleDeactivateAccount = async () => {
    const result = await firePasswordAlert({
      title: t('common.deactiveAccount'),
      text: t('common.confirmDeactiveAccount'),
      icon: 'warning',
      input: 'password',
      placeholder: t('common.password'),
      showCancel: true,
      confirmText: t('common.deactive'),
      confirmColor: '#dc2626',
      cancelText: t('feed.cancel'),
      preConfirm: async (password: string) => {
        if (!password) throw new Error(t('common.passwordRequired'));

        try {
          await api.post('/account/deactivate', { password });
        } catch (err) {
          const message = isAxiosError(err) ? err.response?.data?.message : null;
          throw new Error(message ?? t('common.deactiveAccountFailed'));
        }
      },
    });

    if (result.isConfirmed) {
      clearUserCache();
      queryClient.setQueryData(['user'], null);
      navigate('/account/login');
    }
  };
  return (
    <MainLayout>
      <Helmet>
        <title>{t('settings.title')}</title>
      </Helmet>
      <div className='px-4 py-6'>
        <div className='flex justify-start items-center'>
          <h1 className='font-bold text-3xl flex items-center gap-2'><SettingsIcon className='w-8 h-8 text-[var(--special-purple)]' /> {t('settings.title')}</h1>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-4 mt-5 gap-6">

          <div className="md:col-span-1 space-y-1">
            <button
              onClick={() => setActiveTab('account')}
              className={`w-full flex items-center justify-between px-4 py-3 rounded-xl text-sm font-medium transition cursor-pointer ${activeTab === 'account' ? 'bg-[var(--special-purple)] text-white shadow-sm' : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800'
                }`}
            >
              <span className="flex items-center gap-3"><User className="w-4 h-4" /> {t('common.account')}</span>
              <ChevronRight className="w-4 h-4 opacity-60" />
            </button>

            <button
              onClick={() => setActiveTab('notifications')}
              className={`w-full flex items-center justify-between px-4 py-3 rounded-xl text-sm font-medium transition cursor-pointer ${activeTab === 'notifications' ? 'bg-[var(--special-purple)] text-white shadow-sm' : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800'
                }`}
            >
              <span className="flex items-center gap-3"><Bell className="w-4 h-4" /> {t('common.notifications')}</span>
              <ChevronRight className="w-4 h-4 opacity-60" />
            </button>

            <button
              onClick={() => setActiveTab('security')}
              className={`w-full flex items-center justify-between px-4 py-3 rounded-xl text-sm font-medium transition cursor-pointer ${activeTab === 'security' ? 'bg-[var(--special-purple)] text-white shadow-sm' : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800'
                }`}
            >
              <span className="flex items-center gap-3"><Shield className="w-4 h-4" /> {t('common.security')}</span>
              <ChevronRight className="w-4 h-4 opacity-60" />
            </button>
            <button
              onClick={() => setActiveTab('blockeds')}
              className={`w-full flex items-center justify-between px-4 py-3 rounded-xl text-sm font-medium transition cursor-pointer ${activeTab === 'blockeds' ? 'bg-[var(--special-purple)] text-white shadow-sm' : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800'
                }`}
            >
              <span className="flex items-center gap-3"><ShieldOff className="w-4 h-4" /> {t('settings.blockedUsers')}</span>
              <ChevronRight className="w-4 h-4 opacity-60" />
            </button>

            <button
              onClick={() => setActiveTab('appearance')}
              className={`w-full flex items-center justify-between px-4 py-3 rounded-xl text-sm font-medium transition cursor-pointer ${activeTab === 'appearance' ? 'bg-[var(--special-purple)] text-white shadow-sm' : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800'
                }`}
            >
              <span className="flex items-center gap-3"><Moon className="w-4 h-4" /> {t('common.appearance')}</span>
              <ChevronRight className="w-4 h-4 opacity-60" />
            </button>

            <button
              onClick={() => setActiveTab('wallgo')}
              className={`lg:hidden w-full flex items-center justify-between px-4 py-3 rounded-xl text-sm font-medium transition cursor-pointer ${activeTab === 'wallgo' ? 'bg-[var(--special-purple)] text-white shadow-sm' : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800'
                }`}
            >
              <span className="flex items-center gap-3"><Globe className="w-4 h-4" /> {t('common.brandName')}</span>
              <ChevronRight className="w-4 h-4 opacity-60" />
            </button>

            <button
              onClick={() => navigate('/analytics')}
              className={`w-full flex items-center justify-between px-4 py-3 rounded-xl text-sm font-medium transition cursor-pointer ${activeTab === 'analytics' ? 'bg-[var(--special-purple)] text-white shadow-sm' : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800'
                }`}
            >
              <span className="flex items-center gap-3"><ChartArea className="w-4 h-4" /> {t('common.analytics')}</span>
              <ChevronRight className="w-4 h-4 opacity-60" />
            </button>
          </div>

          <div className="md:col-span-3 bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 rounded-3xl p-6 shadow-sm">

            {activeTab === 'account' && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-lg font-bold text-gray-900 dark:text-gray-100">{t('settings.accountInformation')}</h2>
                  <p className="text-sm text-gray-500 dark:text-gray-400">{t('settings.accountInformationDescription')}</p>
                </div>
                <hr className="border-gray-100 dark:border-gray-800" />
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('common.language')}</label>
                    <select value={i18n.language} onChange={handleChangeLanguages} className="w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-gray-700 focus:border-[var(--special-purple)] outline-none text-sm bg-gray-50/50 dark:bg-gray-800/50">
                      <option value="en">{t('common.english')}</option>
                      <option value="ar">{t('common.arabic')}</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('settings.accountVisibility')}</label>
                    <select value={data?.visibility} name='visibility' onChange={handleChange} className="w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-gray-700 focus:border-[var(--special-purple)] outline-none text-sm bg-gray-50/50 dark:bg-gray-800/50">
                      <option value="public">{t('settings.publicAccount')}</option>
                      <option value="private">{t('settings.privateAccount')}</option>
                    </select>
                  </div>
                  <label className="flex items-center justify-between gap-4 p-3 bg-gray-50 dark:bg-gray-800 rounded-xl cursor-pointer">
                    <span>
                      <span className="block text-sm font-medium text-gray-700 dark:text-gray-300">{t('settings.showOnline')}</span>
                      <span className="block text-xs text-gray-500 dark:text-gray-400">{t('settings.showOnlineDescription')}</span>
                    </span>
                    <span className="relative inline-flex shrink-0 items-center">
                      <input
                        type="checkbox"
                        role="switch"
                        name="show_online"
                        checked={data.show_online}
                        onChange={handleChange}
                        className="peer sr-only"
                      />
                      <span className="h-6 w-11 rounded-full bg-gray-300 transition peer-checked:bg-[var(--special-purple)] peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[var(--special-purple)] dark:bg-gray-600" />
                      <span className="pointer-events-none absolute start-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform peer-checked:translate-x-5 rtl:peer-checked:-translate-x-5" />
                    </span>
                  </label>
                  <div>
                    <button onClick={handleLogOut} className="flex items-center gap-3 w-full px-4 py-3 rounded-xl font-semibold text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-all duration-200 cursor-pointer">
                      <LogOut className="w-5 h-5 flex-shrink-0" />
                      <span>{t('common.logout')}</span>
                    </button>
                    <button onClick={handleDeactivateAccount} className="flex items-center gap-3 w-full px-4 py-3 rounded-xl font-semibold text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-all duration-200 cursor-pointer">
                      <UserRoundMinus className="w-5 h-5 flex-shrink-0" />
                      <span>{t('common.deactiveAccount')}</span>
                    </button>
                    <button onClick={handleDeleteAccount} className="flex items-center gap-3 w-full px-4 py-3 rounded-xl font-semibold text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-all duration-200 cursor-pointer">
                      <UserX className="w-5 h-5 flex-shrink-0" />
                      <span>{t('common.deleteAccount')}</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'notifications' && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-lg font-bold text-gray-900 dark:text-gray-100">{t('settings.notificationPreferences')}</h2>
                  <p className="text-sm text-gray-500 dark:text-gray-400">{t('settings.notificationPreferencesDescription')}</p>
                </div>
                <hr className="border-gray-100 dark:border-gray-800" />
                <div className="space-y-4">
                  <label className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-800 rounded-xl cursor-pointer">
                    <span className="text-sm font-medium text-gray-700 dark:text-gray-300">{t('settings.emailLikesComments')}</span>
                    <input type="checkbox" name='emails_likes_notifications' checked={data?.emails_likes_notifications} onChange={handleChange} className="w-4 h-4 accent-[var(--special-purple)]" />
                  </label>
                  <label className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-800 rounded-xl cursor-pointer">
                    <span className="text-sm font-medium text-gray-700 dark:text-gray-300">{t('settings.newFollowerAlerts')}</span>
                    <input type="checkbox" name='new_follower_alerts' checked={data?.new_follower_alerts} onChange={handleChange} className="w-4 h-4 accent-[var(--special-purple)]" />
                  </label>
                </div>
              </div>
            )}

            {activeTab === 'security' && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-lg font-bold text-gray-900 dark:text-gray-100">{t('settings.securitySettings')}</h2>
                  <p className="text-sm text-gray-500 dark:text-gray-400">{t('settings.securitySettingsDescription')}</p>
                </div>
                <hr className="border-gray-100 dark:border-gray-800" />
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('settings.currentPassword')}</label>
                    <PasswordInput value={data.currentPassword} name='currentPassword' onChange={handleChange} autoComplete="current-password" placeholder="••••••••" className="w-full px-4 pr-12 py-3 rounded-xl border border-gray-200 dark:border-gray-700 outline-none text-sm bg-gray-50/50 dark:bg-gray-800/50" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('settings.newPassword')}</label>
                    <PasswordInput value={data.password} name='password' onChange={handleChange} autoComplete="new-password" placeholder="••••••••" className="w-full px-4 pr-12 py-3 rounded-xl border border-gray-200 dark:border-gray-700 outline-none text-sm bg-gray-50/50 dark:bg-gray-800/50" />
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'blockeds' && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-lg font-bold text-gray-900 dark:text-gray-100">{t('settings.blockedUsers')}</h2>
                  <p className="text-sm text-gray-500 dark:text-gray-400">{t('settings.blockedUsersDescription')}</p>
                </div>
                <hr className="border-gray-100 dark:border-gray-800" />
                {blockedUsersLoading ? (
                  <p role="status" className="py-6 text-center text-sm text-gray-500 dark:text-gray-400">{t('settings.loadingBlockedUsers')}</p>
                ) : blockedUsersError ? (
                  <div className="py-6 text-center">
                    <p role="alert" className="mb-3 text-sm text-red-600 dark:text-red-400">{t('settings.blockedUsersLoadFailed')}</p>
                    <button
                      type="button"
                      onClick={() => void refetchBlockedUsers()}
                      className="rounded-lg px-4 py-2 text-sm font-medium text-[var(--special-purple)] hover:bg-[var(--special-purple)]/10"
                    >
                      {t('settings.retry')}
                    </button>
                  </div>
                ) : blockedUsers.length === 0 ? (
                  <p className="py-6 text-center text-sm text-gray-500 dark:text-gray-400">{t('settings.noBlockedUsers')}</p>
                ) : (
                  <ul className="divide-y divide-gray-100 dark:divide-gray-800">
                    {blockedUsers.map((blockedUser) => (
                      <li key={blockedUser.id} className="flex items-center justify-between gap-4 py-3">
                        <div className="flex min-w-0 items-center gap-3">
                          <img
                            src={blockedUser.avatar_url || '/icons/avatar1.svg'}
                            alt=""
                            className="h-11 w-11 shrink-0 rounded-full object-cover"
                          />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-gray-900 dark:text-gray-100 cursor-pointer" onClick={() => navigate(`/profile/${blockedUser?.id}/${blockedUser?.username}`)}>{blockedUser.name}</p>
                            <p className="truncate text-xs text-gray-500 dark:text-gray-400">@{blockedUser.username}</p>
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={unblockingUserId !== null}
                          onClick={() => void handleUnblock(blockedUser.id)}
                          className="shrink-0 rounded-xl border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-gray-700 dark:text-gray-200 dark:hover:bg-gray-800 cursor-pointer"
                        >
                          {unblockingUserId === blockedUser.id ? t('settings.unblockingUser') : t('settings.unblockUser')}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {activeTab === 'appearance' && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-lg font-bold text-gray-900 dark:text-gray-100">{t('common.appearance')}</h2>
                  <p className="text-sm text-gray-500 dark:text-gray-400">{t('settings.appearanceDescription')}</p>
                </div>
                <hr className="border-gray-100 dark:border-gray-800" />
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('settings.themeMode')}</label>
                  <select value={theme} onChange={handleThemeChange} className="w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-gray-700 outline-none text-sm bg-gray-50/50 dark:bg-gray-800/50">
                    <option value="light">{t('settings.lightMode')}</option>
                    <option value="dark">{t('settings.darkMode')}</option>
                    <option value="system">{t('settings.systemDefault')}</option>
                  </select>
                </div>
              </div>
            )}

            {activeTab === 'wallgo' && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-lg font-bold text-gray-900 dark:text-gray-100">{t('common.brandName')}</h2>
                  <p className="text-sm text-gray-500 dark:text-gray-400">{t('common.allRightsReserved', { brandName: t('common.brandName') })}</p>
                </div>
                <hr className="border-gray-100 dark:border-gray-800" />
                <div className="grid gap-3 sm:grid-cols-2">
                  <Link to="/wallgo/about" className="rounded-xl border border-gray-200 px-4 py-3 text-sm font-medium text-gray-700 transition hover:border-[var(--special-purple)] hover:text-[var(--special-purple)] dark:border-gray-700 dark:text-gray-300">
                    {t('common.about')}
                  </Link>
                  <Link to="/wallgo/privacy" className="rounded-xl border border-gray-200 px-4 py-3 text-sm font-medium text-gray-700 transition hover:border-[var(--special-purple)] hover:text-[var(--special-purple)] dark:border-gray-700 dark:text-gray-300">
                    {t('common.privacy')}
                  </Link>
                  <Link to="/wallgo/terms" className="rounded-xl border border-gray-200 px-4 py-3 text-sm font-medium text-gray-700 transition hover:border-[var(--special-purple)] hover:text-[var(--special-purple)] dark:border-gray-700 dark:text-gray-300">
                    {t('common.terms')}
                  </Link>
                  <Link to="/wallgo/support" className="rounded-xl border border-gray-200 px-4 py-3 text-sm font-medium text-gray-700 transition hover:border-[var(--special-purple)] hover:text-[var(--special-purple)] dark:border-gray-700 dark:text-gray-300">
                    {t('common.support')}
                  </Link>
                </div>
              </div>
            )}

            {activeTab !== 'blockeds' && activeTab !== 'wallgo' && (
              <div className="mt-8 pt-4 border-t border-gray-100 dark:border-gray-800 flex justify-end">
                <LoadingButton loading={loading} className="px-6 py-2.5 bg-[var(--special-purple)] text-white text-sm font-medium rounded-xl hover:opacity-90 transition cursor-pointer" onClick={handleSubmit}>
                  {t('settings.saveChanges')}
                </LoadingButton>
              </div>
            )}

          </div>

        </div>
      </div>

    </MainLayout>
  )
}
