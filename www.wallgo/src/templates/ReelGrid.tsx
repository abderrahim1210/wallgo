import React, { useEffect, useRef } from 'react'
import type { Reel } from '../types'
import { EmptyContent } from '../components/EmptyContent';
import { Video } from 'lucide-react';
import { Skeleton } from './Skeleton';
import { ReelCard } from '../components/ReelCard';
import { useTranslation } from 'react-i18next';

interface ReelGridProps {
    reels: Reel[],
    isLoading: boolean;
    fetchNextPage: () => void;
    hasNextPage: boolean;
    isFetchingNextPage: boolean;
}
export const ReelGrid: React.FC<ReelGridProps> = ({ reels, isLoading, fetchNextPage, hasNextPage, isFetchingNextPage }) => {
    const { t } = useTranslation();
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
    if (reels?.length === 0) {
        return <EmptyContent text={t('feed.noPostsFound')} icon={<Video />} />;
    }

    return (
        <div className='h-[calc(100vh-53px)] supports-[height:100dvh]:h-[calc(100dvh-53px)] md:h-[calc(100vh-57px)] md:supports-[height:100dvh]:h-[calc(100dvh-57px)] min-h-0 w-full overflow-y-scroll snap-y snap-mandatory scrollbar-none flex flex-col items-center'>
            {
                isLoading ? Array(4).fill(0).map((_, i) => <Skeleton type='reels' key={i} />) :
                    reels.map((reel, index: number) => (
                        <ReelCard reel={reel} key={index} />
                    ))
            }
            <div ref={observerRef} className="h-4 w-full" />
        </div>
    )
}