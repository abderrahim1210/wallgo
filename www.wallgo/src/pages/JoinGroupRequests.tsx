import axios from 'axios';
import React, { useEffect, useRef } from 'react'
import { api_url } from '../services/api';
import { useInfiniteQuery } from '@tanstack/react-query';
import { MainLayout } from '../layouts/MainLayout';
import { Helmet } from 'react-helmet-async';
import Spinner from '../templates/Spinner';
import { ErrorPage } from '../components/ErrorPage';
import { RequestCard } from '../components/RequestCard';
import { UserCheck, UserCheck2 } from 'lucide-react';
import { EmptyContent } from '../components/EmptyContent';
import { useTranslation } from 'react-i18next';
import type { Request } from '../types';

const JoinGroupRequests = () => {
    const { t } = useTranslation();
    const fetchRequests = async ({ pageParam = 1 }) => {
        try {
            const res = await axios.get(`${api_url}/groups/requests?page=${pageParam}`, { withCredentials: true, withXSRFToken: true });
            if (res.data.success) return res.data.requests;
        } catch (err: any) {
            console.error(err?.response.data);
            throw err;
        }
    }

    const { data: rqs, isLoading, isError, error, hasNextPage, fetchNextPage, isFetchingNextPage } = useInfiniteQuery({
        queryKey: ['groups_requests'],
        queryFn: fetchRequests,
        getNextPageParam: (lastPage: any) => {
            if (lastPage.current_page < lastPage.last_page) {
                return lastPage.current_page + 1;
            }
            return undefined;
        },
        initialPageParam: 1
    });

    const requests: Request[] = rqs?.pages.flatMap((page: any) => page?.data || []) || [];

    const observerRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const currentRef = observerRef.current;
        if (!currentRef) return;

        const observer = new IntersectionObserver(
            (entries) => {
                if (entries[0].isIntersecting && hasNextPage && !isFetchingNextPage) {
                    fetchNextPage();
                }
            },
            { threshold: 1.0 }
        );

        observer.observe(currentRef);

        return () => {
            if (currentRef) observer.unobserve(currentRef);
        };
    }, [hasNextPage, isFetchingNextPage, fetchNextPage]);
    return (
        <MainLayout>
            <Helmet>
                <title>{t('requests.title')}</title>
            </Helmet>

            {
                isLoading ? (
                    <Spinner type='mini' text={t('requests.fetching')} />
                ) : isError ? (
                    <ErrorPage error={error} />
                ) : (
                    <div className='max-w-2xl mx-auto px-4 py-6'>
                        <div className='flex justify-start items-center mb-3'>
                            <h1 className='font-bold text-3xl flex items-center gap-2'><UserCheck className='w-8 h-8 text-[var(--special-purple)]' /> {t('requests.title')} <span className='text-[var(--special-purple)]'>({requests.length ?? 0})</span></h1>
                        </div>
                        {requests?.length > 0 ? requests?.map((request, index: number) => (
                            <RequestCard request={request} key={index} />
                        )) : (
                            <EmptyContent text={t('requests.empty')} icon={<UserCheck2 />} />
                        )}
                    </div>
                )
            }
            <div ref={observerRef} className="h-10"></div>
        </MainLayout>
    )
}

export default JoinGroupRequests