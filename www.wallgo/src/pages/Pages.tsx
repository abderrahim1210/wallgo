import { useState } from 'react';
import { MainLayout } from '../layouts/MainLayout';
import { FaNewspaper } from 'react-icons/fa';
import { useQuery } from '@tanstack/react-query';

import { api, isAxiosError } from '../services/api';
import type { Page } from '../types';
import { EmptyContent } from '../components/EmptyContent';
import { useNavigate } from 'react-router-dom';
import { PageCard } from '../components/PageCard';
import PagesIcon from '../Icons/PageIcon';
import { ArrowLeft, ChevronDown, ListFilter, PlusIcon } from 'lucide-react';
import { Skeleton } from '../templates/Skeleton';
import { ErrorPage } from '../components/ErrorPage';
import { useTranslation } from 'react-i18next';

export const Pages = () => {
  const { t } = useTranslation();
  const [filter, setFilter] = useState<'mine' | 'suggested'>('mine');

  const fetchPages = async () => {
    try {
      const res = await api.get(`/pages`, { withCredentials: true, withXSRFToken: true });
      if (res.data.success) return res.data;
    } catch (err: unknown) {
      console.error(isAxiosError(err) ? err.response?.data : err);
      throw err;
    }
  }

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['pages'],
    queryFn: fetchPages,
    staleTime: 1000 * 60 * 5
  });

  const my_pages = data?.my_pages || [];
  const pages = data?.pages || [];

  const navigate = useNavigate();
  return (
    <MainLayout>
      {
        isLoading ? (
          <Skeleton type='pages_groups' />
        ) : isError ? (
          <div className='mt-10'>
            <ErrorPage error={error} />
          </div>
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
              <h1 className='font-bold text-3xl flex items-center gap-2'><span className='text-[40px] text-indigo-600 dark:text-indigo-400'>
                <PagesIcon />
              </span> {t('common.pages')}</h1>
              <div className='flex items-center gap-2'>
                <button onClick={() => navigate('/page/create')} className='text-[var(--special-white)] bg-[var(--special-purple)] px-4 py-2 hover:bg-indigo-100 dark:hover:bg-indigo-900/40 hover:text-[var(--special-purple)] rounded-full transition-all cursor-pointer flex items-center'>{t('groupsPages.new_page')} <PlusIcon className='w-4 h-4' /></button>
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
            <div className="mt-8 space-y-10">
              {filter !== 'suggested' ? (
                <section>
                  <h2 className="text-lg font-semibold text-gray-800 dark:text-gray-200 mb-4 flex items-center gap-3">
                    {t('groupsPages.your_pages')}
                  </h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {my_pages?.length === 0 ? (
                      <div className='col-span-full flex justify-center'>
                        <EmptyContent text={t('groupsPages.no_pages')} icon={<FaNewspaper />} />
                      </div>
                    ) : my_pages.map((page: Page, index: number) => (
                      <PageCard page={page} key={index} />
                    ))}
                  </div>
                </section>
              ) : null}

              {filter !== 'mine' ? (
                <section>
                  <h2 className="text-lg font-semibold text-gray-800 dark:text-gray-200 mb-4 flex items-center gap-2">
                    {t('groupsPages.suggested_pages')}
                  </h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {pages?.length === 0 ? (
                      <div className='col-span-full flex justify-center'>
                        <EmptyContent text={t('groupsPages.no_suggested_pages')} icon={<FaNewspaper />} />
                      </div>
                    ) : pages.map((page: Page, index: number) => (
                      <PageCard page={page} key={index} />
                    ))}
                  </div>
                </section>
              ) : null}

            </div>
          </div>
        )
      }
    </MainLayout>
  )
}
