import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { AdminStats, type AdminStatsPayload } from '../components/AdminStats';
import { AdminNavigation } from '../components/AdminNavigation';
import { MainLayout } from '../layouts/MainLayout';
import { api } from '../services/api';

const emptyStats: AdminStatsPayload = {
    totalUsers: 0,
    activeUsers: 0,
    bannedUsers: 0,
    totalPosts: 0,
    totalReels: 0,
    pendingReports: 0,
};

export const AdminStatsPage = () => {
    const { t } = useTranslation();
    const { data, isLoading, isError, refetch } = useQuery({
        queryKey: ['admin-stats'],
        queryFn: async (): Promise<AdminStatsPayload> => {
            const response = await api.get('/admin/stats');
            if (!response.data.success) {
                throw new Error(response.data.message || 'Failed to load admin statistics');
            }
            return response.data.stats;
        },
    });

    return (
        <MainLayout>
            <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
                <AdminNavigation />
                <h1 className="mb-6 text-2xl font-bold text-gray-900 dark:text-gray-100">
                    {t('adminStats.title')}
                </h1>
                {isError ? (
                    <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">
                        <p>{t('errors.unexpectedMessage')}</p>
                        <button
                            type="button"
                            onClick={() => void refetch()}
                            className="mt-3 font-semibold underline"
                        >
                            {t('errors.retry')}
                        </button>
                    </div>
                ) : (
                    <AdminStats stats={data ?? emptyStats} isLoading={isLoading} />
                )}
            </div>
        </MainLayout>
    );
};
