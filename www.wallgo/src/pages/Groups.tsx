import { useState } from 'react';
import { MainLayout } from '../layouts/MainLayout';
import { FaUsers } from 'react-icons/fa';
import { useQuery } from '@tanstack/react-query';

import { api } from '../services/api';
import { EmptyContent } from '../components/EmptyContent';
import { ArrowLeft, ChevronDown, ListFilter, PlusIcon, Users } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { GroupCard } from '../components/GroupCard';
import { Skeleton } from '../templates/Skeleton';
import { ErrorPage } from '../components/ErrorPage';
import { useTranslation } from 'react-i18next';
import type { Group } from '../types';

export const Groups = () => {
    const navigate = useNavigate();
    const { t } = useTranslation();
    const [filter, setFilter] = useState<'mine' | 'suggested'>('mine');
    const fetchGroups = async () => {
        try {
            const res = await api.get(`/groups`, { withCredentials: true, withXSRFToken: true });
            if (res.data.success) return res.data;
        } catch (err: any) {
            console.error(err?.response.data);
            throw err;
        }
    }

    const { data, isLoading, isError, error } = useQuery({
        queryKey: ['groups_and_suggested_groups'],
        queryFn: fetchGroups,
    });

    const groups = data?.my_groups || [];
    const suggestedGroups = data?.groups || [];

    return (
        <MainLayout>
            {
                isLoading ? (
                    <Skeleton type='pages_groups' />
                ) : isError ? (
                    <ErrorPage error={error} />
                ) : (
                    <div className='px-4 py-6'>
                            <button
                                onClick={() => navigate(-1)}
                                className="text-slate-400 transition-colors p-2 rounded-xl hover:bg-white/5 flex items-center space-x-1.5 font-medium group cursor-pointer"
                            >
                                <ArrowLeft className="w-4 h-4 group-hover:-translate-x-0.5 transition-transform" />
                                <span>{t('auth.back')}</span>
                            </button>
                            <div className='flex flex-wrap justify-between items-center gap-3'>
                                <h1 className='font-bold text-3xl flex items-center gap-2'><FaUsers className='w-8 h-8 text-[var(--special-purple)]' /> {t('common.groups')}</h1>
                                <div className='flex items-center gap-2'>
                                    <button onClick={() => navigate('/group/create')} className='text-[var(--special-white)] bg-[var(--special-purple)] font-bold px-4 py-2 hover:bg-indigo-100 dark:hover:bg-indigo-900/40 hover:text-[var(--special-purple)] rounded-full transition-all cursor-pointer flex items-center'>{t('groupsPages.new_group')} <PlusIcon className='w-4 h-4' /></button>
                                    <label className='relative inline-flex items-center gap-2 rounded-full border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 py-2 ps-3 pe-9 text-sm font-semibold text-gray-700 dark:text-gray-200'>
                                        <ListFilter className='w-4 h-4 text-[var(--special-purple)]' aria-hidden='true' />
                                        <select
                                            value={filter}
                                            onChange={(event) => setFilter(event.currentTarget.value as 'mine' | 'suggested')}
                                            aria-label={t('groupsPages.filter')}
                                            className='cursor-pointer appearance-none bg-transparent outline-none'
                                        >
                                            <option value='mine'>{t('groupsPages.mine')}</option>
                                            <option value='suggested'>{t('groupsPages.suggested')}</option>
                                        </select>
                                        <ChevronDown className='pointer-events-none absolute end-3 w-4 h-4 text-gray-400' aria-hidden='true' />
                                    </label>
                                </div>
                            </div>
                            <div className='mt-8 space-y-10'>
                                {filter !== 'suggested' && <section>
                                    <h2 className='mb-4 flex items-center gap-2 text-xl font-bold text-gray-800 dark:text-gray-200'>
                                        {t('groupsPages.your_groups')} <span className='text-[var(--special-purple)]'>({groups?.length ?? 0})</span>
                                    </h2>
                                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                        {groups?.length > 0 ? groups.map((group: Group, index: number) => (
                                            <GroupCard group={group} key={index} />
                                        )) : (
                                            <div className='col-span-full flex justify-center'>
                                                <EmptyContent text={t('groupsPages.no_groups')} icon={<Users />} />
                                            </div>
                                        )}
                                    </div>
                                </section>}
                                {filter !== 'mine' && <section>
                                    <h2 className='mb-4 flex items-center gap-2 text-xl font-bold text-gray-800 dark:text-gray-200'>
                                        {t('groupsPages.suggested_groups')} <span className='text-[var(--special-purple)]'>({suggestedGroups?.length ?? 0})</span>
                                    </h2>
                                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                        {suggestedGroups?.length > 0 ? suggestedGroups.map((group: Group, index: number) => (
                                            <GroupCard group={group} key={index} />
                                        )) : (
                                            <div className='col-span-full flex justify-center'>
                                                <EmptyContent text={t('groupsPages.no_suggested_groups')} icon={<Users />} />
                                            </div>
                                        )}
                                    </div>
                                </section>}
                            </div>
                        </div>
                )
            }
        </MainLayout>
    )
}
