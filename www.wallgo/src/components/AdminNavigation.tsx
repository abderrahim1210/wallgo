import { BarChart3, Flag, UsersRound, type LucideIcon } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

const adminLinks = [
    { to: '/admin/stats', label: 'adminNavigation.stats', Icon: BarChart3 },
    { to: '/admin/reports', label: 'adminNavigation.reports', Icon: Flag },
    { to: '/admin/users', label: 'adminNavigation.users', Icon: UsersRound },
];

export const AdminNavigation = () => {
    const { t } = useTranslation();

    return (
        <nav
            aria-label={t('adminNavigation.label')}
            className="mb-7 inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-full border border-white/80 bg-white/70 p-1.5 shadow-sm shadow-blue-950/[0.04] backdrop-blur-md dark:border-white/10 dark:bg-gray-900/65"
        >
            {adminLinks.map(({ to, label, Icon }: { to: string; label: string; Icon: LucideIcon }) => (
                <NavLink
                    key={to}
                    to={to}
                    className={({ isActive }) => `inline-flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
                        isActive
                            ? 'bg-[var(--special-purple)] text-white shadow-sm shadow-blue-500/25'
                            : 'text-gray-500 hover:bg-blue-50/80 hover:text-[] dark:text-gray-400 dark:hover:bg-white/[0.06] dark:hover:text-blue-300'
                    }`}
                >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                    {t(label)}
                </NavLink>
            ))}
        </nav>
    );
};
