import { MainLayout } from '../layouts/MainLayout'
import { Helmet } from 'react-helmet-async'
import { ArrowLeft } from 'lucide-react'
import { useNavigate, useParams } from 'react-router-dom'
import axios from 'axios'
import { api_url } from '../services/api'
import { useQuery } from '@tanstack/react-query'
import { PostCard } from './Post/PostCard'
import { ErrorPage } from '../components/ErrorPage'
import Spinner from '../templates/Spinner'
import { CommentSection } from '../components/CommentSection'
import { useTranslation } from 'react-i18next'
import type { Post } from '../types'

export const PostPreview = () => {
    const { t } = useTranslation();
    const { id } = useParams();
    const fetchInfos = async () => {
        try {
            const res = await axios.get<{ success: boolean; post: Post }>(`${api_url}/post_preview/${id}`, { withCredentials: true, withXSRFToken: true });
            if (res.data.success) return res.data;
        } catch (err: unknown) {
            console.error(axios.isAxiosError(err) ? err.response?.data : err);
            throw err;
        }
    }

    const { data, isLoading, isError, error } = useQuery({
        queryKey: ['post_preview', id],
        queryFn: fetchInfos,
        staleTime: 1000 * 60 * 5
    });

    const post = data?.post;

    const navigate = useNavigate();
    return (
        <MainLayout>
            <Helmet>
                <title>{t('pageTitles.post')}</title>
            </Helmet>

            {
                isLoading ? (
                    <Spinner text={t('feed.fetchingPost')} type='large' />
                ) : isError ? (
                    <div className='mt-10'>
                        <ErrorPage error={error} />
                    </div>
                ) : (
                    <div className='max-w-xl mx-auto px-4 py-6'>
                        <button
                            onClick={() => navigate(-1)}
                            className="text-slate-400 transition-colors p-2 rounded-xl hover:bg-white/5 flex items-center space-x-1.5 font-medium group cursor-pointer"
                        >
                            <ArrowLeft className="w-4 h-4 group-hover:-translate-x-0.5 transition-transform" />
                            <span>{t('auth.back')}</span>
                        </button>

                        <PostCard post={post!} />
                        <CommentSection type='post' postId={post!.id} setOpenModal={() => {}} />
                    </div>
                )
            }
        </MainLayout>
    )
}
