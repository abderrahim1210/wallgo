import { Edit3, Flag, Heart, Link, MessageCircle, MoreHorizontal, Trash2, X } from 'lucide-react';
import React from 'react';
import { useAuth } from '../hooks/AuthProvider';
import { DropdownMenu, type DropdownItem } from '../templates/DropdownMenu';
import { useNavigate } from 'react-router-dom';
import { crumblet } from 'crumblet';
import { useTranslation } from 'react-i18next';
import Gallery from '../templates/Gallery';
import useMoment from '../hooks/useMoment';
import { usePostEditWindow } from '../hooks/usePostEditWindow';

interface Post {
    id: number;
    user: {
        id: number;
        name: string;
        username: string;
        avatar_url: string
    } | null;
    is_owner?: boolean;
    is_anonymous?: boolean;
    content: string;
    media_url: string;
    schedule_time?: string;
    likes_count: number;
    comments_count: number;
    created_at: string;
}

interface SelectedPostsProps {
    post: Post;
    onClose: () => void;
    onDelete:(id:number) => void;
};

export const SelectedPosts: React.FC<SelectedPostsProps> = ({ post, onClose ,onDelete}) => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const { user } = useAuth()!;
    const isOwner = Boolean(post.is_owner) || user?.id === post?.user?.id;
    const canEditPost = usePostEditWindow(post.created_at, post.schedule_time);
    const postMenuItems: DropdownItem[] = [
        {
            label: t('postDetails.copyLink'),
            icon: <Link className="w-4 h-4 text-blue-500 dark:text-blue-400" />,
            onClick: () => crumblet.success(t('postDetails.linkCopied')),
        },

        ...(isOwner ? [
            ...(canEditPost ? [
            {
                label: t('postDetails.edit'),
                icon: <Edit3 className="w-4 h-4 text-emerald-500 dark:text-emerald-400" />,
                onClick: () => navigate(`/post/${post?.id}/edit`, { state: { postToEdit: { content: post?.content, media_url: post?.media_url, created_at: post?.created_at }, id: post?.id } }),
            },
            ] : []),
            {
                label: t('postDetails.delete'),
                icon: <Trash2 className="w-4 h-4 text-red-500 dark:text-red-400" />,
                danger: true,
                onClick: () => onDelete(post?.id),
            },
        ] : []),
        ...(!isOwner ? [
            {
                label: t('postDetails.report'),
                icon: <Flag className="w-4 h-4 text-red-500 dark:text-red-400" />,
                danger: true,
                onClick: () => console.log('Report clicked'),
            },
        ] : [])
    ];
    const m = useMoment();
    return (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white dark:bg-gray-900 w-full max-w-2xl rounded-2xl shadow-2xl relative flex flex-col md:flex-row animate-in zoom-in-95 duration-150">

                <button
                    onClick={onClose}
                    className="absolute top-3 right-3 z-10 p-1.5 bg-black/50 hover:bg-black/70 text-white rounded-full transition-colors cursor-pointer"
                >
                    <X className="w-5 h-5" />
                </button>
                <div className="absolute top-3 right-12 z-20">
                    <DropdownMenu
                        trigger={
                            <button className="p-1.5 bg-black/50 hover:bg-black/70 text-white rounded-full transition-colors cursor-pointer flex items-center justify-center">
                                <MoreHorizontal className="w-5 h-5" />
                            </button>
                        }
                        items={postMenuItems}
                    />
                </div>
                <div className="md:w-1/2 bg-black flex items-center justify-center rounded-2xl">
                    <Gallery items={[{ src: post.media_url, alt: t('postDetails.imageAlt') }]}>
                        {(openMedia) => (
                            <button type="button" onClick={() => openMedia(0)} className="flex w-full cursor-zoom-in items-center justify-center">
                                <img src={post.media_url} alt={t('postDetails.imageAlt')} className="max-h-[400px] w-full rounded-2xl object-contain" />
                            </button>
                        )}
                    </Gallery>
                </div>

                <div className="md:w-1/2 p-5 flex flex-col justify-between">
                    <div>
                        <div className="flex items-center justify-between mb-4 pb-3 border-b border-gray-100 dark:border-gray-800 pr-8">
                            <div className='flex items-center space-x-3'>
                                <img src={post?.user?.avatar_url || '/icons/avatar1.svg'} alt={t('common.avatar')} className="w-10 h-10 rounded-full object-cover" />
                                <div>
                                    <h4 className="font-semibold text-sm text-gray-900 dark:text-gray-100">{post.is_anonymous ? t('feed.anonymousMember') : post?.user?.name}</h4>
                                    {!post.is_anonymous && post?.user?.username && <p className="text-xs text-gray-500 dark:text-gray-400">@{post.user.username}</p>}
                                    <p className="text-xs text-gray-500 dark:text-gray-400">{m(post?.created_at).fromNow()}</p>
                                </div>
                            </div>
                        </div>

                        <p className="text-sm text-gray-800 dark:text-gray-200 leading-relaxed mb-4">{post?.content}</p>
                    </div>

                    <div className="flex items-center space-x-4 pt-3 border-t border-gray-100 dark:border-gray-800 text-xs text-gray-500 dark:text-gray-400 font-medium">
                        <span className="flex items-center gap-1 text-red-500 dark:text-red-400"><Heart className='w-4 h-4' /> {t('postDetails.likes', { count: post?.likes_count })}</span>
                        <span className="flex items-center gap-1 text-purple-500 dark:text-purple-400"><MessageCircle className='w-4 h-4' /> {t('postDetails.comments', { count: post?.comments_count })}</span>
                    </div>
                </div>
            </div>
        </div>
    )
}
