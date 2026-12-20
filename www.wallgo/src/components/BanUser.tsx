import { Ban } from 'lucide-react';
import React, { useState, type ChangeEvent } from 'react';
import { useTranslation } from 'react-i18next';
import LoadingButton from '../Icons/LoadingButton';
import { api } from '../services/api';
import toast from 'react-hot-toast';

interface BanUserProps {
    user_id: number;
    closeModal: () => void;
}

const BanUser: React.FC<BanUserProps> = ({ user_id, closeModal }) => {
    const { t } = useTranslation();
    const [loading, setLoading] = useState<boolean>(false);
    const [data, setData] = useState({
        blocked_id: user_id,
        reason: '',
    });

    const send = async (e: ChangeEvent<HTMLFormElement>) => {
        e.preventDefault();
        if (!user_id) return;
        setLoading(true);
        try {
            const res = await api.post('/ban', data, { withCredentials: true, withXSRFToken: true });
            if (res.data.success) {
                setLoading(false);
                toast.success(res.data.message || 'User banned successfully');
                closeModal();
                setTimeout(() => {
                    window.location.reload();
                }, 1000);
            } else {
                toast.error(res.data.message || 'Failed to block user');
                setLoading(false);
            }
        } catch (error) {
            setLoading(false);
            console.error(error);
        }
    }

    const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
        const { name, value } = e.target;
        setData(prev => ({ ...prev, [name]: value }));
    }

    return (
        <div className="backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200">
            <div className="bg-white dark:bg-gray-900 w-full rounded-2xl overflow-hidden relative flex flex-col animate-in zoom-in-95 duration-150">

                <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 dark:border-gray-800">
                    <h3 className="font-bold text-gray-900 dark:text-gray-100 text-lg flex items-center gap-2">
                        <Ban className="w-5 h-5 text-red-500 dark:text-red-400" /> {t('ban.title')}
                    </h3>
                </div>

                <form className="p-6 space-y-4" onSubmit={send}>
                    <div>
                        <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-2">
                            {t('ban.reason')}
                        </label>
                        <textarea
                            name='reason'
                            rows={3}
                            value={data.reason}
                            onChange={handleChange}
                            placeholder={t('ban.reasonPlaceHolder')}
                            className="w-full px-3 py-2.5 text-sm bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-[var(--special-purple)] focus:bg-white dark:focus:bg-gray-900 transition-all text-gray-800 dark:text-gray-200 resize-none"
                        ></textarea>
                    </div>

                    <div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-100 dark:border-gray-800">
                        <LoadingButton loading={loading} type='submit' className="px-5 py-2 text-sm font-semibold text-white bg-red-500 hover:bg-red-600 rounded-xl shadow-md transition-colors cursor-pointer disabled:opacity-50">
                            {t('ban.submit')}
                        </LoadingButton>
                    </div>

                </form>
            </div>
        </div>
    )
}

export default BanUser