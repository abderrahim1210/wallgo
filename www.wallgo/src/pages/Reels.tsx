import { Navbar } from '../layouts/Navbar';
import { Helmet } from 'react-helmet-async';

import { api } from '../services/api';
import { useInfiniteQuery } from '@tanstack/react-query';
import type { Reel } from '../types';
import Spinner from '../templates/Spinner';
import { ErrorPage } from '../components/ErrorPage';
import { ReelGrid } from '../templates/ReelGrid';
import { Toaster } from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { MobileCellNavbar } from '../layouts/MobileCellNavbar';

export const Reels = () => {
    const { t } = useTranslation();
    const fetchReels = async ({pageParam=1}) => {
        try {
            const res = await api.get(`/reels?page=${pageParam}`, { withCredentials: true, withXSRFToken: true });
            if (res.data.success) return res.data.reels || [];
        } catch (err: any) {
            console.error(err?.response.data);
            throw err;
        }
    }

    const { data: rl, isLoading, isError, error, fetchNextPage, hasNextPage, isFetchingNextPage } = useInfiniteQuery({
        queryKey: ['reels'],
        queryFn: fetchReels,
        getNextPageParam: (lastPage: any) => {
            if (lastPage.current_page < lastPage.last_page) {
                return lastPage.current_page + 1;
            }
            return undefined;
        },
        initialPageParam: 1
    });

    const reels: Reel[] = rl?.pages.flatMap((page: any) => page?.data || []) || [];

    return (
        <>
            <Helmet>
                <title>{t('pageTitles.reels')}</title>
            </Helmet>
            <div className='hidden md:contents'>
                <Navbar />
            </div>
            <Toaster position='top-right' />
            {
                isLoading ? (
                    <Spinner type='large' text={t('reelGrid.fetching')} />
                ) : isError ? (
                    <ErrorPage error={error} />
                ) : (
                    <ReelGrid reels={reels} fetchNextPage={fetchNextPage} hasNextPage={hasNextPage} isLoading={isLoading} isFetchingNextPage={isFetchingNextPage} />
                )
            }
            <div className='md:hidden'>
                <MobileCellNavbar />
            </div>
        </>
    )
}
