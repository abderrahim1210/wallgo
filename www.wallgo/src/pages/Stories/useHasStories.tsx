import { useQuery } from '@tanstack/react-query';
import { api } from '../../services/api';

interface UseHasStoriesProps {
  user_id?: number | string | null;
}

export const useHasStories = ({ user_id }: UseHasStoriesProps) => {
  const fetchStories = async () => {
    const res = await api.get(`/stories/has_story/${user_id}`, {
      withCredentials: true,
      withXSRFToken: true,
    });

    if (res.data?.success) {
      return res.data.has_stories ?? false;
    }

    throw new Error('Failed to fetch stories');
  };

  const { data:hasStories, isLoading, isError } = useQuery({
    queryKey: ['has-story', user_id],
    queryFn: fetchStories,
    enabled: Boolean(user_id),
    staleTime: 1000 * 60 * 5,
  });

  const isExist = hasStories;

  return {
    isExist,
    isLoading,
    isError,
  };
};

export default useHasStories;