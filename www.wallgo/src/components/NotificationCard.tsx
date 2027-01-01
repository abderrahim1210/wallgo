import React from 'react';
import type { Notification } from '../types';
import { useNavigate } from 'react-router-dom';

import { api } from '../services/api';
import moment from 'moment';
import { Check, Heart, MessageSquare, UserCheck, UserPlus, X } from 'lucide-react';
import i18n from '../config/i18n';
import { formatNotificationMessage } from '../helpers/formatNotyf';
import { useTranslation } from 'react-i18next';
import { useQueryClient } from '@tanstack/react-query';

interface NotificationCardProps {
    notif: Notification
}

export const NotificationCard: React.FC<NotificationCardProps> = ({ notif }) => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const handleRead = async (id: string) => {
        if (!id || notif.read_at) return;
        try {
            const res = await api.post(`/notifications/is_read`, { notification_id: id }, { withCredentials: true, withXSRFToken: true });
            if (!res.data.success) throw new Error('Failed to mark notification as read');
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: ['notifications'] }),
                queryClient.invalidateQueries({ queryKey: ['notifications_all'] }),
                queryClient.invalidateQueries({ queryKey: ['notifications_navbar'] }),
            ]);
        } catch (err: unknown) {
            console.error(err);
        }
    }
    const currentLang = i18n.language?.toLowerCase().startsWith('ar') ? 'ar' : 'en';

    const m = (date?: string | Date | null) => moment.utc(date).local().locale(currentLang);

    return (
        <div
            key={notif.id}
            onClick={() => {
                navigate(notif.data.link);
                void handleRead(notif.id);
            }}
            className={`p-3.5 flex items-start gap-3 transition-colors hover:bg-gray-50 dark:hover:bg-gray-800 cursor-pointer ${!notif.read_at ? 'bg-purple-50/50 dark:bg-purple-950/35' : 'bg-white dark:bg-gray-900'
                }`}
        >
            <div className="relative shrink-0">
                <img
                    src={notif.data.user_avatar ?? '/icons/avatar1.svg'}
                    alt={notif.data.user_name}
                    className="w-10 h-10 rounded-full object-cover"
                />
                <span className={`absolute -bottom-1 -right-1 w-4 h-4 rounded-full flex items-center justify-center text-[10px] text-white ${notif.data.type === 'like' ? 'bg-[var(--special-red)]' :
                    notif.data.type === 'follow' ? 'bg-[var(--special-purple)]' : (notif?.data.type === 'status' && notif?.data?.message.includes('accepted')) ? 'bg-green-500' : (notif?.data.type === 'status' && notif?.data?.message.includes('rejected')) ? 'bg-red-500' : notif?.data?.message?.includes('deleted') ? 'bg-red-500' : 'bg-[var(--special-purple)]'
                    }`}>
                    {notif.data.type === 'like' && <Heart className="w-2.5 h-2.5" />}
                    {notif.data.type === 'follow' && <UserPlus className="w-2.5 h-2.5" />}
                    {notif.data.type === 'comment' && <MessageSquare className="w-2.5 h-2.5" />}
                    {notif.data.type === 'request' && <UserCheck className="w-2.5 h-2.5" />}
                    {(notif?.data.type === 'status' && notif?.data?.message.includes('accepted')) && <Check className="w-2.5 h-2.5" />}
                    {(notif?.data.type === 'status' && notif?.data?.message.includes('rejected')) && <X className="w-2.5 h-2.5" />}
                    {notif?.data?.message?.includes('deleted') && <X className='w-2.5 h-2.5' />}
                </span>
            </div>

            <div className="flex-1 min-w-0">
                <p className="text-xs sm:text-sm text-gray-800 dark:text-gray-200 leading-snug">
                    <span className="font-semibold">{notif.data.user_name}</span> {formatNotificationMessage(t, notif.data)} {notif?.data?.comment_content && `"${notif.data.comment_content}"`}
                </p>
                <span className="text-[11px] text-gray-400 dark:text-gray-500 mt-1 block">{m(notif.created_at).fromNow()}</span>
            </div>

            {!notif.read_at && (
                <span className="w-2 h-2 rounded-full bg-[var(--special-purple)] self-center shrink-0"></span>
            )}
        </div>
    )
}
