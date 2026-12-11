import { Ban, Clapperboard, FileText, Flag, UserCheck, Users, type LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export interface AdminStatsPayload {
    totalUsers: number;
    activeUsers: number;
    bannedUsers: number;
    totalPosts: number;
    totalReels: number;
    pendingReports: number;
}

export interface AdminStatsProps {
    stats: AdminStatsPayload;
    isLoading: boolean;
}

interface StatCardProps {
    label: string;
    value: string;
    Icon: LucideIcon;
    iconClassName: string;
}

interface StatCardData extends Omit<StatCardProps, 'value'> {
    value: number;
}

const StatCard = ({ label, value, Icon, iconClassName }: StatCardProps) => (
    <article className="min-w-0 rounded-2xl border border-gray-200/80 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-gray-900">
        <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
                <h3 className="truncate text-sm font-medium text-gray-500 dark:text-gray-400">{label}</h3>
                <p className="mt-3 text-3xl font-semibold tracking-tight text-gray-900 dark:text-gray-100">{value}</p>
            </div>
            <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${iconClassName}`}>
                <Icon className="h-5 w-5" aria-hidden="true" />
            </span>
        </div>
    </article>
);

const StatCardSkeleton = () => (
    <div aria-hidden="true" className="rounded-2xl border border-gray-200/80 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-gray-900">
        <div className="flex animate-pulse items-start justify-between gap-4">
            <div className="flex-1 space-y-4">
                <div className="h-4 w-28 rounded bg-gray-200 dark:bg-gray-700" />
                <div className="h-8 w-20 rounded bg-gray-200 dark:bg-gray-700" />
            </div>
            <div className="h-12 w-12 shrink-0 rounded-xl bg-gray-100 dark:bg-gray-800" />
        </div>
    </div>
);

export const AdminStats = ({ stats, isLoading }: AdminStatsProps) => {
    const { t, i18n } = useTranslation();
    const numberFormatter = new Intl.NumberFormat(i18n.resolvedLanguage || i18n.language);
    const cards: StatCardData[] = [
        {
            label: t('adminStats.totalUsers'),
            value: stats.totalUsers,
            Icon: Users,
            iconClassName: 'bg-blue-50 text-blue-600 dark:bg-blue-950/40 dark:text-blue-300',
        },
        {
            label: t('adminStats.activeUsers'),
            value: stats.activeUsers,
            Icon: UserCheck,
            iconClassName: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-300',
        },
        {
            label: t('adminStats.bannedUsers'),
            value: stats.bannedUsers,
            Icon: Ban,
            iconClassName: 'bg-red-50 text-red-600 dark:bg-red-950/40 dark:text-red-300',
        },
        {
            label: t('adminStats.totalPosts'),
            value: stats.totalPosts,
            Icon: FileText,
            iconClassName: 'bg-violet-50 text-violet-600 dark:bg-violet-950/40 dark:text-violet-300',
        },
        {
            label: t('adminStats.totalReels'),
            value: stats.totalReels,
            Icon: Clapperboard,
            iconClassName: 'bg-amber-50 text-amber-600 dark:bg-amber-950/40 dark:text-amber-300',
        },
        {
            label: t('adminStats.pendingReports'),
            value: stats.pendingReports,
            Icon: Flag,
            iconClassName: 'bg-orange-50 text-orange-600 dark:bg-orange-950/40 dark:text-orange-300',
        },
    ];

    return (
        <section aria-label={t('adminStats.title')} aria-busy={isLoading}>
            {isLoading ? (
                <div role="status" aria-label={t('adminStats.loading')} className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                    {Array.from({ length: 6 }, (_, index) => <StatCardSkeleton key={index} />)}
                </div>
            ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                    {cards.map((card) => (
                        <StatCard
                            key={card.label}
                            label={card.label}
                            value={numberFormatter.format(card.value)}
                            Icon={card.Icon}
                            iconClassName={card.iconClassName}
                        />
                    ))}
                </div>
            )}
        </section>
    );
};
