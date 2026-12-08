import { useQuery } from '@tanstack/react-query';
import { api } from '../../services/api';

interface UseHasStoriesProps {
    user_id?: number | string | null;
    page_id?: number | string | null;
}

export const useHasStories = ({ user_id, page_id }: UseHasStoriesProps) => {
    const fetchStories = async () => {
        const url = page_id
            ? `/stories/has_page_story/${page_id}`
            : `/stories/has_story/${user_id}`;
        const res = await api.get(url, {
            withCredentials: true,
            withXSRFToken: true,
        });

        if (res.data?.success) {
            return res.data ?? false;
        }

        throw new Error('Failed to fetch stories');
    };

    const { data, isLoading, isError } = useQuery({
        queryKey: ['has-story', page_id ? `page-${page_id}` : `user-${user_id}`],
        queryFn: fetchStories,
        enabled: Boolean(page_id || user_id),
        staleTime: 1000 * 60 * 5,
    });

    const hasStories = data?.has_stories ?? false;
    const hasUnseen = data?.has_unseen ?? false;
    const isExist = hasStories;
    return {
        isExist,
        isLoading,
        isError,
        hasUnseen: hasUnseen
    };
};

export default useHasStories;