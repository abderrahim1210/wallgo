
import React from 'react';
import { FiCheck } from 'react-icons/fi';
import { api } from '../services/api';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { NotificationCard } from './NotificationCard';
import { useTranslation } from 'react-i18next';
import type { Notification } from '../types';
import { useAuth } from '../hooks/AuthProvider';

interface NotificationsProps {
    isOpen: boolean;
    onClose: () => void;
}

export const Notifications: React.FC<NotificationsProps> = ({ isOpen, onClose }) => {
    const { t } = useTranslation();
    const { user } = useAuth()!;
    const fetchNotifications = async (): Promise<Notification[]> => {
        const res = await api.get<{ success: boolean; notifications: Notification[] }>(
            `/notifications`,
            { withCredentials: true, withXSRFToken: true }
        );
        if (!res.data.success) throw new Error('Failed to fetch notifications');
        return res.data.notifications;
    }

    const { data: notifications = [], isError } = useQuery<Notification[]>({
        queryKey: ['notifications', user?.id],
        queryFn: fetchNotifications,
        enabled: isOpen && Boolean(user?.id)
    });

    const queryClient = useQueryClient();
    const handleReadAll = async () => {
        try {
            const res = await api.post(`/notifications/is_read/all`, {}, { withCredentials: true, withXSRFToken: true });
            if (!res.data.success) throw new Error('Failed to mark notifications as read');
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: ['notifications'] }),
                queryClient.invalidateQueries({ queryKey: ['notifications_all'] }),
                queryClient.invalidateQueries({ queryKey: ['notifications_navbar'] }),
            ]);
        } catch (err: unknown) {
            console.error(err);
        }
    }
    const navigate = useNavigate();
    if (!isOpen) return null;
    return (
        <>
            <div className="fixed inset-0 z-40" onClick={(e) => {
                e.stopPropagation();
                onClose();
            }} />

            <div className="absolute ltr:right-0 rtl:left-0 top-0 mt-5 w-80 sm:w-96 bg-white dark:bg-gray-900 rounded-2xl shadow-2xl border border-gray-100 dark:border-gray-800 z-50 overflow-hidden transform transition-all animate-in fade-in slide-in-from-top-2">

                <div className="px-4 py-3 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between bg-white dark:bg-gray-900">
                    <h3 className="font-bold text-base text-gray-800 dark:text-gray-200">{t('notifications.title')}</h3>
                    <button onClick={handleReadAll} className="text-xs text-[var(--special-purple)] hover:underline font-medium flex items-center gap-1">
                        <FiCheck className="w-3.5 h-3.5" /> {t('notifications.markAllRead')}
                    </button>
                </div>

                <div className="max-h-[380px] overflow-y-auto divide-y divide-gray-50 dark:divide-gray-800">
                    {isError ? (
                        <div role="alert" className="py-8 text-center text-sm text-red-500">
                            {t('notifications.loadFailed')}
                        </div>
                    ) : notifications.length > 0 ? (
                        notifications.map((notif) => (
                            <NotificationCard notif={notif} key={notif.id} />
                        ))
                    ) : (
                        <div className="py-8 text-center text-gray-400 dark:text-gray-500 text-sm">
                            {t('notifications.empty')}
                        </div>
                    )}
                </div>

                <div className="p-2.5 border-t border-gray-100 dark:border-gray-800 text-center bg-gray-50 dark:bg-gray-800">
                    <button onClick={() => navigate('/notifications/all')} className="cursor-pointer text-xs font-semibold text-gray-600 dark:text-gray-400 hover:text-[var(--special-purple)] transition-colors">
                        {t('notifications.viewAll')}
                    </button>
                </div>

            </div>
        </>
    )
}
