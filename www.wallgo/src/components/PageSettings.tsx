
import React from 'react';
import { api } from '../services/api';
import { crumblet } from 'crumblet';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { goAlerts } from 'goalerts';

interface PageSettingsProps {
    page_id?: number
    group_id?: number;
    type: 'Page' | 'Group';
}
export const PageSettings: React.FC<PageSettingsProps> = ({ page_id, group_id, type }) => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const entity = t(type === 'Page' ? 'common.page' : 'common.group');
    const handleDelete = async () => {
        if (!page_id && !group_id) return null;
        goAlerts.fire({
            title: t('pageSettings.deleteTitle', { entity }),
            text: t('pageSettings.deleteConfirmation', { entity }),
            icon: 'question',
            showCancel: true,
            confirmText: t('pageSettings.confirmDelete'),
            confirmColor: '#7371FC',
            cancelText: t('common.cancel'),
            preConfirm: async (result) => {
                if (result.isConfirmed) {
                    try {
                        const url = `/${type === 'Page' ? 'pages' : 'groups'}/${page_id ?? group_id}`
                        const res = await api.delete(url, { withCredentials: true, withXSRFToken: true });
                        if (res.data.success) {
                            crumblet.success(t('pageSettings.deleted', { entity }));
                            setTimeout(() => {
                                navigate('/pages');
                            }, 1000);
                        } else {
                            crumblet.error(t('pageSettings.deleteFailed', { entity }));
                            console.log(res.data.message);
                        }
                    } catch (err: any) {
                        console.error(err?.response.data);
                    }
                }
            },
        })
    }
    return (
        <div className="z-50 flex items-center justify-center p-4 animate-fadeIn">
            <div className="bg-white dark:bg-gray-900 rounded-3xl w-full overflow-hidden border border-gray-100 dark:border-gray-800 transform transition-all">

                <div className="flex items-center justify-between px-6 py-5 border-b border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900">
                    <div>
                        <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100">{t('pageSettings.title', { entity })}</h3>
                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{t('pageSettings.description', { entity })}</p>
                    </div>
                </div>


                <div className="p-6 space-y-6 max-h-[75vh] overflow-y-auto">
                    {type === 'Page' && page_id && (
                        <div className="bg-indigo-50/50 dark:bg-indigo-950/40 border border-indigo-100 dark:border-indigo-900/60 rounded-2xl p-4 flex items-center justify-between gap-4">
                            <div>
                                <h4 className="text-sm font-bold text-indigo-700 dark:text-indigo-300">{t('common.analytics')}</h4>
                                <p className="text-xs text-indigo-500 dark:text-indigo-400 mt-0.5">{t('pageSettings.analyticsText')}</p>
                            </div>
                            <button
                                type="button"
                                onClick={() => navigate(`/pages/${page_id}/analytics`)}
                                className="px-4 py-2.5 bg-[#7371FC] hover:bg-indigo-600 text-white font-semibold rounded-xl text-xs transition shadow-sm cursor-pointer whitespace-nowrap"
                            >
                                {t('pageSettings.viewAnalytics')}
                            </button>
                        </div>
                    )}

                    <div className="pt-4 border-t border-gray-100 dark:border-gray-800">
                        <div className="bg-red-50/50 dark:bg-red-950/40 border border-red-100 dark:border-red-900/60 rounded-2xl p-4 flex items-center justify-between gap-4">
                            <div>
                                <h4 className="text-sm font-bold text-red-700 dark:text-red-300">{t('pageSettings.deleteTitle', { entity })}</h4>
                                <p className="text-xs text-red-500 dark:text-red-400 mt-0.5">
                                    {t('pageSettings.cannotRecover', { entity })}
                                </p>
                            </div>
                            <button
                                onClick={handleDelete}
                                className="px-4 py-2.5 bg-red-600 hover:bg-red-700 text-white font-semibold rounded-xl text-xs transition shadow-sm cursor-pointer whitespace-nowrap"
                            >
                                {t('pageSettings.deleteTitle', { entity })}
                            </button>
                        </div>
                    </div>

                </div>
            </div>
        </div>
    )
}
