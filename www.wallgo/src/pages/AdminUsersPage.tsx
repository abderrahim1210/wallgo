import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight, LoaderCircle, Search, Shield, ShieldOff } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AdminNavigation } from '../components/AdminNavigation';
import { MainLayout } from '../layouts/MainLayout';
import { api } from '../services/api';
import { useAuth } from '../hooks/AuthProvider';
import { goAlerts } from 'goalerts';

type AdminUserRole = 'user' | 'moderator' | 'admin';
type AdminUserStatus = 'active' | 'banned';

interface AdminUser {
    id: number;
    name: string | null;
    username: string | null;
    email: string | null;
    avatar_url: string | null;
    role: AdminUserRole;
    account_status: AdminUserStatus;
    created_at: string;
}

interface UsersPage {
    data: AdminUser[];
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
}

interface UsersResponse {
    success: boolean;
    message?: string;
    users: UsersPage;
}

interface UserMutationVariables {
    action: 'role' | 'toggle-ban';
    role?: AdminUserRole;
    reason?: string;
}

const UserAvatar = ({ user }: { user: AdminUser }) => {
    const { t } = useTranslation();
    const fallback = user.name?.trim().charAt(0).toUpperCase() || '?';

    return user.avatar_url ? (
        <img
            src={user.avatar_url}
            alt={t('adminUsers.avatarAlt', { name: user.name || t('adminUsers.noName') })}
            className="h-12 w-12 shrink-0 rounded-full object-cover ring-4 ring-blue-50 dark:ring-blue-950/40"
        />
    ) : (
        <span
            aria-label={t('adminUsers.avatarAlt', { name: user.name || t('adminUsers.noName') })}
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-blue-50 text-base font-semibold text-[var(--special-purple)] ring-4 ring-blue-50 dark:bg-blue-950/50 dark:text-blue-300 dark:ring-blue-950/40"
        >
            {fallback}
        </span>
    );
};

const getJoinedDate = (value: string, formatter: Intl.DateTimeFormat, fallback: string) => {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? fallback : formatter.format(date);
};

const UserSkeleton = () => (
    <div aria-hidden="true" className="animate-pulse rounded-2xl border border-white/80 bg-white/70 p-4 shadow-sm dark:border-white/10 dark:bg-gray-900/60 sm:flex sm:items-center sm:justify-between sm:px-5">
        <div className="flex items-center gap-4">
            <div className="h-12 w-12 rounded-full bg-gray-200 dark:bg-gray-700" />
            <div className="space-y-2">
                <div className="h-4 w-36 rounded-full bg-gray-200 dark:bg-gray-700" />
                <div className="h-3 w-48 rounded-full bg-gray-100 dark:bg-gray-800" />
            </div>
        </div>
        <div className="mt-4 flex gap-2 sm:mt-0">
            <div className="h-8 w-20 rounded-full bg-gray-100 dark:bg-gray-800" />
            <div className="h-8 w-20 rounded-full bg-gray-100 dark:bg-gray-800" />
            <div className="h-8 w-24 rounded-xl bg-gray-100 dark:bg-gray-800" />
        </div>
    </div>
);

interface AdminUserItemProps {
    user: AdminUser;
    currentUserId: number | string | undefined;
    canManageRoles: boolean;
    dateFormatter: Intl.DateTimeFormat;
}

const AdminUserItem = ({ user, currentUserId, canManageRoles, dateFormatter }: AdminUserItemProps) => {
    const { t } = useTranslation();
    const queryClient = useQueryClient();
    const isCurrentUser = currentUserId !== undefined && String(currentUserId) === String(user.id);
    const mutation = useMutation({
        mutationFn: async (variables: UserMutationVariables) => {
            const response = variables.action === 'role'
                ? await api.patch(`/admin/users/${user.id}/role`, { role: variables.role })
                : await api.post(`/admin/users/${user.id}/toggle-ban`, { reason: variables.reason });
            if (!response.data.success) {
                throw new Error(response.data.message || t('adminUsers.actionError'));
            }
        },
        onSuccess: async () => {
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: ['admin-users'] }),
                queryClient.invalidateQueries({ queryKey: ['admin-stats'] }),
            ]);
        },
    });

    const statusClassName = user.account_status === 'banned'
        ? 'border-red-200/80 bg-red-50/80 text-red-700 dark:border-red-400/15 dark:bg-red-950/35 dark:text-red-300'
        : 'border-emerald-200/80 bg-emerald-50/80 text-emerald-700 dark:border-emerald-400/15 dark:bg-emerald-950/35 dark:text-emerald-300';

    const renderRoleControl = () => canManageRoles ? (
        <span className="relative inline-flex items-center">
            <select
                aria-label={t('adminUsers.changeRoleFor', { name: user.name || user.username || user.id })}
                value={user.role}
                onChange={(event) => mutation.mutate({ action: 'role', role: event.currentTarget.value as AdminUserRole })}
                disabled={isCurrentUser || mutation.isPending}
                className="appearance-none rounded-full border border-blue-100 bg-blue-50/80 py-1.5 ps-3 pe-8 text-xs font-semibold text-blue-700 outline-none transition hover:border-blue-200 focus:border-[var(--special-purple)] focus:ring-4 focus:ring-[var(--special-purple)]/10 disabled:cursor-not-allowed disabled:opacity-60 dark:border-blue-300/10 dark:bg-blue-400/10 dark:text-blue-200 dark:hover:border-blue-300/20"
            >
                {(['user', 'moderator', 'admin'] as const).map((role) => (
                    <option key={role} value={role}>{t(`adminUsers.roles.${role}`)}</option>
                ))}
            </select>
            <ChevronDown className="pointer-events-none absolute end-2.5 h-3.5 w-3.5 text-blue-500 dark:text-blue-300" aria-hidden="true" />
        </span>
    ) : (
        <span className="inline-flex rounded-full border border-blue-100 bg-blue-50/80 px-3 py-1.5 text-xs font-semibold text-blue-700 dark:border-blue-300/10 dark:bg-blue-400/10 dark:text-blue-200">
            {t(`adminUsers.roles.${user.role}`)}
        </span>
    );

    const renderActions = () => (
        <button
            type="button"
            onClick={async () => {
                const isBanning = user.account_status !== 'banned';
                await goAlerts.fire({
                    title: t(isBanning ? 'adminModeration.accountBanTitle' : 'adminModeration.accountUnbanTitle'),
                    text: isBanning ? t('adminUsers.confirmBan', { name: user.name || user.username || user.email }) : undefined,
                    inputs: [{
                        name:'reason',
                        type: 'textarea',
                        label: t('adminModeration.reason'),
                        placeholder: t('adminModeration.reasonPlaceholder'),
                        attributes: { maxlength: '355' }
                    }],
                    showCancel: true,
                    confirmText: t(isBanning ? 'adminModeration.confirmBan' : 'adminModeration.confirmUnban'),
                    confirmColor: isBanning ? '#dc2626' : '#16a34a',
                    cancelText: t('common.cancel'),
                    preConfirm:async (result) => {
                        if (result.isConfirmed) {
                            const reason = result.value as string;
                            mutation.mutate({ action: 'toggle-ban', reason: reason.trim() });
                        }else{
                            return false;
                        }

                    }
                });
            }}
            disabled={user.role === 'admin' || isCurrentUser || mutation.isPending}
            className={`inline-flex items-center justify-center gap-2 rounded-xl border px-3.5 py-2 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${user.account_status === 'banned'
                    ? 'border-emerald-200/80 bg-emerald-50/70 text-emerald-700 hover:border-emerald-300 hover:bg-emerald-100/80 dark:border-emerald-400/15 dark:bg-emerald-950/25 dark:text-emerald-300 dark:hover:bg-emerald-950/50'
                    : 'border-gray-200 bg-white/70 text-gray-600 hover:border-red-200 hover:bg-red-50 hover:text-red-700 dark:border-white/10 dark:bg-white/[0.03] dark:text-gray-300 dark:hover:border-red-400/20 dark:hover:bg-red-950/30 dark:hover:text-red-300'
                }`}
        >
            {mutation.isPending
                ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
                : user.account_status === 'banned'
                    ? <ShieldOff className="h-4 w-4" aria-hidden="true" />
                    : <Shield className="h-4 w-4" aria-hidden="true" />}
            {user.account_status === 'banned' ? t('adminUsers.unban') : t('adminUsers.ban')}
        </button>
    );

    const userSummary = (
        <div className="flex min-w-0 items-center gap-4">
            <UserAvatar user={user} />
            <div className="min-w-0">
                <p className="truncate text-base font-semibold tracking-tight text-gray-900 dark:text-gray-100">
                    {user.name || t('adminUsers.noName')}
                    {isCurrentUser && <span className="ms-2 text-xs font-normal text-gray-500 dark:text-gray-400">{t('adminUsers.you')}</span>}
                </p>
                {user.username && <p className="mt-0.5 truncate text-sm text-gray-500 dark:text-gray-400">@{user.username}</p>}
                <p className="mt-1 truncate text-sm text-gray-600 dark:text-gray-300">{user.email || t('adminUsers.noEmail')}</p>
            </div>
        </div>
    );

    return (
        <article className="group flex flex-col gap-4 rounded-2xl border border-white/80 bg-white/75 p-4 shadow-sm shadow-gray-950/[0.025] backdrop-blur-md transition-colors hover:border-blue-200/80 dark:border-white/10 dark:bg-gray-900/60 dark:hover:border-blue-300/20 sm:flex-row sm:items-center sm:justify-between sm:px-5 sm:py-4">
            {userSummary}
            <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                {renderRoleControl()}
                <span className={`inline-flex items-center rounded-full border px-3 py-1.5 text-xs font-semibold ${statusClassName}`}>
                    {t(`adminUsers.status.${user.account_status}`)}
                </span>
                <span className="inline-flex items-center gap-1.5 px-1 text-xs text-gray-500 dark:text-gray-400">
                    <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
                    {getJoinedDate(user.created_at, dateFormatter, t('adminUsers.unknownDate'))}
                </span>
                {renderActions()}
                {mutation.isError && <p role="alert" className="basis-full text-sm text-red-700 dark:text-red-300">{t('adminUsers.actionError')}</p>}
            </div>
        </article>
    );
};

export const AdminUsersPage = () => {
    const { t, i18n } = useTranslation();
    const { user: currentUser } = useAuth()!;
    const [search, setSearch] = useState('');
    const [debouncedSearch, setDebouncedSearch] = useState('');
    const [role, setRole] = useState<'all' | AdminUserRole>('all');
    const [status, setStatus] = useState<'all' | AdminUserStatus>('all');
    const [page, setPage] = useState(1);
    const dateFormatter = new Intl.DateTimeFormat(i18n.resolvedLanguage || i18n.language, { dateStyle: 'medium' });

    useEffect(() => {
        const timeout = window.setTimeout(() => {
            setDebouncedSearch(search.trim());
            setPage(1);
        }, 350);
        return () => window.clearTimeout(timeout);
    }, [search]);

    const { data, isLoading, isError, refetch } = useQuery({
        queryKey: ['admin-users', debouncedSearch, role, status, page],
        queryFn: async (): Promise<UsersPage> => {
            const response = await api.get<UsersResponse>('/admin/users', {
                params: { search: debouncedSearch, role, status, page, per_page: 15 },
            });
            if (!response.data.success) {
                throw new Error(response.data.message || 'Failed to load users');
            }
            return response.data.users;
        },
    });

    const changeRoleFilter = (value: 'all' | AdminUserRole) => {
        setRole(value);
        setPage(1);
    };

    const changeStatusFilter = (value: 'all' | AdminUserStatus) => {
        setStatus(value);
        setPage(1);
    };

    return (
        <MainLayout>
            <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6">
                <AdminNavigation />
                <div className="mb-6">
                    <h1 className="text-3xl font-semibold tracking-tight text-gray-900 dark:text-gray-100">{t('adminUsers.title')}</h1>
                    <p className="mt-1.5 max-w-2xl text-sm text-gray-500 dark:text-gray-400">{t('adminUsers.description')}</p>
                </div>

                <div className="mb-5 grid gap-3 rounded-2xl border border-white/80 bg-white/70 p-4 shadow-sm shadow-gray-950/[0.025] backdrop-blur-md dark:border-white/10 dark:bg-gray-900/60 md:grid-cols-[minmax(0,1fr)_12rem_12rem] md:gap-4">
                    <label className="min-w-0 text-xs font-semibold text-gray-500 dark:text-gray-400">
                        <span>{t('adminUsers.searchLabel')}</span>
                        <span className="mt-2 flex items-center gap-2 rounded-xl border border-gray-200/80 bg-white/80 px-3 transition focus-within:border-[var(--special-purple)]/50 focus-within:ring-4 focus-within:ring-[var(--special-purple)]/10 dark:border-white/10 dark:bg-gray-950/30">
                            <Search className="h-4 w-4 shrink-0 text-gray-400" aria-hidden="true" />
                            <input
                                type="search"
                                value={search}
                                onChange={(event) => setSearch(event.currentTarget.value)}
                                placeholder={t('adminUsers.searchPlaceholder')}
                                className="min-w-0 flex-1 bg-transparent py-2.5 text-sm font-normal text-gray-900 outline-none placeholder:text-gray-400 dark:text-gray-100 dark:placeholder:text-gray-500"
                            />
                        </span>
                    </label>
                    <label className="text-xs font-semibold text-gray-500 dark:text-gray-400">
                        <span>{t('adminUsers.roleFilter')}</span>
                        <span className="relative mt-2 block">
                            <select
                                value={role}
                                onChange={(event) => changeRoleFilter(event.currentTarget.value as 'all' | AdminUserRole)}
                                className="w-full appearance-none rounded-xl border border-gray-200/80 bg-white/80 py-2.5 ps-3 pe-9 text-sm font-normal text-gray-800 outline-none transition focus:border-[var(--special-purple)]/50 focus:ring-4 focus:ring-[var(--special-purple)]/10 dark:border-white/10 dark:bg-gray-950/30 dark:text-gray-100"
                            >
                                {(['all', 'user', 'moderator', 'admin'] as const).map((value) => (
                                    <option key={value} value={value}>{t(`adminUsers.roles.${value}`)}</option>
                                ))}
                            </select>
                            <ChevronDown className="pointer-events-none absolute end-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" aria-hidden="true" />
                        </span>
                    </label>
                    <label className="text-xs font-semibold text-gray-500 dark:text-gray-400">
                        <span>{t('adminUsers.statusFilter')}</span>
                        <span className="relative mt-2 block">
                            <select
                                value={status}
                                onChange={(event) => changeStatusFilter(event.currentTarget.value as 'all' | AdminUserStatus)}
                                className="w-full appearance-none rounded-xl border border-gray-200/80 bg-white/80 py-2.5 ps-3 pe-9 text-sm font-normal text-gray-800 outline-none transition focus:border-[var(--special-purple)]/50 focus:ring-4 focus:ring-[var(--special-purple)]/10 dark:border-white/10 dark:bg-gray-950/30 dark:text-gray-100"
                            >
                                {(['all', 'active', 'banned'] as const).map((value) => (
                                    <option key={value} value={value}>{t(`adminUsers.status.${value}`)}</option>
                                ))}
                            </select>
                            <ChevronDown className="pointer-events-none absolute end-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" aria-hidden="true" />
                        </span>
                    </label>
                </div>

                {isLoading ? (
                    <div role="status" aria-label={t('adminUsers.loading')} className="space-y-3">
                        {Array.from({ length: 5 }, (_, index) => <UserSkeleton key={index} />)}
                    </div>
                ) : isError ? (
                    <div role="alert" className="rounded-2xl border border-red-200/80 bg-red-50/80 p-5 text-sm text-red-700 shadow-sm backdrop-blur-md dark:border-red-400/15 dark:bg-red-950/35 dark:text-red-300">
                        <p>{t('adminUsers.loadError')}</p>
                        <button type="button" onClick={() => void refetch()} className="mt-3 rounded-full px-3 py-1.5 font-semibold underline underline-offset-2 transition hover:bg-red-100/70 dark:hover:bg-red-900/30">
                            {t('errors.retry')}
                        </button>
                    </div>
                ) : data?.data.length ? (
                    <>
                        <div className="space-y-3">
                            {data.data.map((item) => (
                                <AdminUserItem
                                    key={item.id}
                                    user={item}
                                    currentUserId={currentUser?.id}
                                    canManageRoles={currentUser?.role === 'admin'}
                                    dateFormatter={dateFormatter}
                                />
                            ))}
                        </div>
                        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/80 bg-white/65 px-4 py-3 shadow-sm shadow-gray-950/[0.02] backdrop-blur-md dark:border-white/10 dark:bg-gray-900/50">
                            <p className="text-sm text-gray-500 dark:text-gray-400">
                                {t('adminUsers.pagination', {
                                    current: data.current_page,
                                    last: data.last_page,
                                    total: data.total,
                                })}
                            </p>
                            <div className="flex gap-2">
                                <button
                                    type="button"
                                    aria-label={t('adminUsers.previous')}
                                    onClick={() => setPage((current) => Math.max(1, current - 1))}
                                    disabled={data.current_page <= 1}
                                    className="inline-flex items-center gap-1 rounded-xl border border-gray-200/80 bg-white/75 px-3 py-2 text-sm font-medium text-gray-600 transition hover:border-blue-200 hover:text-[var(--special-purple)] disabled:cursor-not-allowed disabled:opacity-45 dark:border-white/10 dark:bg-white/[0.03] dark:text-gray-300 dark:hover:border-blue-300/20 dark:hover:text-blue-300"
                                >
                                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                                    {t('adminUsers.previous')}
                                </button>
                                <button
                                    type="button"
                                    aria-label={t('adminUsers.next')}
                                    onClick={() => setPage((current) => Math.min(data.last_page, current + 1))}
                                    disabled={data.current_page >= data.last_page}
                                    className="inline-flex items-center gap-1 rounded-xl border border-gray-200/80 bg-white/75 px-3 py-2 text-sm font-medium text-gray-600 transition hover:border-blue-200 hover:text-[var(--special-purple)] disabled:cursor-not-allowed disabled:opacity-45 dark:border-white/10 dark:bg-white/[0.03] dark:text-gray-300 dark:hover:border-blue-300/20 dark:hover:text-blue-300"
                                >
                                    {t('adminUsers.next')}
                                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                                </button>
                            </div>
                        </div>
                    </>
                ) : (
                    <div className="rounded-2xl border border-dashed border-gray-300/80 bg-white/60 px-6 py-14 text-center shadow-sm backdrop-blur-md dark:border-white/10 dark:bg-gray-900/50">
                        <h2 className="text-lg font-semibold tracking-tight text-gray-900 dark:text-gray-100">{t('adminUsers.emptyTitle')}</h2>
                        <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">{t('adminUsers.emptyDescription')}</p>
                    </div>
                )}
            </div>
        </MainLayout>
    );
};
