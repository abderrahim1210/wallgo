import axios from 'axios';
import { Check, Edit3, Flag, Heart, Link, MoreHorizontal, Trash2, X } from 'lucide-react';
import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom';
import { api_url } from '../services/api';
import { FiSend } from 'react-icons/fi';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../hooks/AuthProvider';
import { DropdownMenu, type DropdownItem } from '../templates/DropdownMenu';
import { useModal } from '../hooks/ModalProvider';
import ModalTemplate from '../templates/ModalTemplate';
import { Report } from './Report';
import toast from 'react-hot-toast';
import Swal from 'sweetalert2';
import { useTranslation } from 'react-i18next';
import useMoment from '../hooks/useMoment';
import WallPulseIcon from '../Icons/WallPulseIcon';
import useHasStories from '../pages/Stories/useHasStories';
import { requestModeratedContentDeletion } from '../helpers/moderateContent';

export interface Comment {
    id: number;
    user_id: number;
    content: string;
    post_id: number;
    created_at: string;
    updated_at: string;
    is_liked: boolean;
    reply_to?: number;
    likes_count: number;
    user: {
        id: number;
        name: string;
        username: string;
        avatar_url: string;
    };
    is_page_author: boolean;
    is_page_owner: boolean;
    can_delete: boolean;
    page_info: {
        id: number;
        name: string;
        logo_url: string;
        owner_id: number;
    };
    replies?: Comment[],
    fetchNextPage: () => void;
    hasNextPage: boolean;
    isFetchingNextPage: boolean;
    page_id?: number;
}

interface CommentItemProps {
    comment: Comment;
    postId?: number;
    type: 'post' | 'reel';
    openReport: (isopen: boolean) => void;
    setCommentId?: (id: number) => void;
}

export const CommentItem: React.FC<CommentItemProps> = ({ comment, type, postId, setCommentId, openReport }) => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const [addReplay, setAddReplay] = useState(false);
    const [replyContent, setReplyContent] = useState('');
    const [liked, setLiked] = useState<boolean>(Boolean(comment?.is_liked));
    const { user } = useAuth()!;
    const [edit, setEdit] = useState(false);
    const [newContent, setNewContent] = useState(comment?.content);
    const { closeModal } = useModal()!;
    const m = useMoment();
    useEffect(() => {
        setLiked(Boolean(comment?.is_liked));
    }, [comment?.is_liked]);

    useEffect(() => {
        setNewContent(comment?.content);
    }, [edit]);

    const queryClient = useQueryClient();
    const handleLike = async () => {
        try {
            const res = await axios.post(`${api_url}/add_like`, { type: 'comment', comment_id: comment?.id, owner_id: comment?.user.id }, { withCredentials: true, withXSRFToken: true });
            if (res.data.success) {
                setLiked(prev => !prev);
                queryClient.invalidateQueries({ queryKey: ['comments'] });
            }
        } catch (err: any) {
            console.error(err?.response.data);
        }
    }

    const handleAddComment = async (e: React.ChangeEvent<HTMLFormElement>) => {
        e.preventDefault();
        if (!replyContent) return null;
        try {
            const cmnt_id = comment?.reply_to ? comment.reply_to : comment?.id;
            const res = await axios.post(`${api_url}/comments/create`, { type: type, content: `@${comment.user.username} ${replyContent}`, id: postId, reply_to: cmnt_id }, { withCredentials: true, withXSRFToken: true });
            if (res.data.success) {
                setAddReplay(false);
                queryClient.invalidateQueries({ queryKey: ['comments'] });
                setReplyContent('');
            } else {
                console.log(res.data.message);
            }
        } catch (err: any) {
            console.error(err?.response.data);
        }
    }

    const editComment = async () => {
        if (!newContent) return null;
        try {
            const res = await axios.post(`${api_url}/comments/create`, { type: type, content: newContent, id: postId, comment_id: comment?.id }, { withCredentials: true, withXSRFToken: true });
            if (res.data.success) {
                setEdit(false);
                setNewContent('');
                queryClient.invalidateQueries({ queryKey: ['comments'] });
            }
        } catch (err: any) {
            console.error(err?.response.data);
        }
    }

    const isOwner = Number(user?.id) === Number(comment?.user?.id);
    const canModerate = user?.role === 'admin' || user?.role === 'moderator';
    const handleDelete = async () => {
        if (canModerate && !isOwner) {
            const deleted = await requestModeratedContentDeletion('comment', comment.id, t);
            if (deleted) queryClient.invalidateQueries({ queryKey: ['comments'] });
            return;
        }
        Swal.fire({
            title: t('feed.deleteComment'),
            text: t('feed.confirmDeleteComment'),
            icon: 'question',
            showCancelButton: true,
            confirmButtonText: t('feed.yesDelete'),
            confirmButtonColor: '#7371FC',
            cancelButtonText: t('feed.cancel')
        }).then(async (result) => {
            if (result.isConfirmed) {
                try {
                    const url = comment?.is_page_owner && comment?.page_id
                        ? `${api_url}/pages/delete_comment/${comment.page_id}/${comment.id}`
                        : `${api_url}/comments/${comment?.id}`;
                    const res = await axios.delete(url, { withCredentials: true, withXSRFToken: true });
                    if (res.data.success) {
                        toast.success(res.data.message || t('feed.commentDeleted'));
                        queryClient.invalidateQueries({ queryKey: ['comments'] });
                    } else {
                        toast.error(res.data.message || t('feed.commentDeleteFailed'));
                        console.log(res.data.message);
                    }
                } catch (err: any) {
                    console.error(err?.response.data);
                }
            }
        })
    }
    const commentMenuItems: DropdownItem[] = [
        {
            label: t('feed.copyComment'),
            icon: <Link className="w-4 h-4 text-blue-500 dark:text-blue-400" />,
            onClick: () => {
                navigator.clipboard.writeText(comment?.content);
                toast.success(t('feed.commentCopied'));
            },
        },

        ...(isOwner ? [
            {
                label: edit ? t('feed.cancelEdit') : t('feed.editComment'),
                icon: <Edit3 className="w-4 h-4 text-emerald-500 dark:text-emerald-400" />,
                onClick: () => { setEdit(prev => !prev) },
            },
        ] : []),
        ...(comment?.can_delete || canModerate ? [
            {
                label: t('feed.deleteCommentAction'),
                icon: <Trash2 className="w-4 h-4 text-red-500 dark:text-red-400" />,
                danger: true,
                onClick: handleDelete,
            },
        ] : []),
        ...(!isOwner ? [
            {
                label: t('feed.reportComment'),
                icon: <Flag className="w-4 h-4 text-red-500 dark:text-red-400" />,
                danger: true,
                onClick: () => {
                    closeModal?.();
                    if (setCommentId) setCommentId(comment?.id);
                    setTimeout(() => {
                        openReport(true);
                    }, 50);
                },
            },
        ] : [])
    ];

    const { isExist } = useHasStories({ user_id: comment?.user_id });

    return (
        <div key={comment?.id} className="pt-3 first:pt-0 flex items-start gap-3">
            <button onClick={() => isExist ? navigate(`/story/${comment.user?.id}`) : {}} className={`rounded-full ${isExist ? 'bg-gradient-to-tr from-[var(--special-purple)] via-[var(--special-purple)] to-pink-500 p-[2px] shadow-md' : 'shadow-md'}`}>
                <img
                    src={comment?.page_info?.logo_url ?? comment?.user.avatar_url ?? "/icons/avatar1.svg"}
                    alt={comment?.user.name}
                    onContextMenu={(event) => event.preventDefault()}
                    className="w-9 h-9 rounded-full object-cover shrink-0"
                />
            </button>
            <div className="flex-1 min-w-0">
                <div className="bg-gray-200 dark:bg-gray-700 rounded-2xl px-4 py-2.5 border border-gray-100 dark:border-gray-800">
                    <div className="flex items-center justify-between mb-1">
                        <span className="font-semibold text-xs sm:text-sm text-gray-900 dark:text-gray-100 cursor-pointer" onClick={() => navigate(comment?.page_info?.id ? `/pages/${comment?.page_info?.id}` : `/profile/${comment?.user.id}/${comment?.user.username}`)}>{comment?.page_info?.name ?? comment?.user?.name}</span>
                        <span className="text-[12px] text-gray-400 dark:text-gray-500">{m(comment?.created_at).fromNow()}</span>
                    </div>
                    {
                        edit ? (
                            <div className='flex justify-center items-center gap-2'>
                                <input type="text"
                                    value={newContent}
                                    onChange={(e) => setNewContent(e.target.value)}
                                    className="flex-1 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl px-3 py-2 text-xs text-gray-800 dark:text-gray-200 focus:outline-none focus:border-[var(--special-purple)] transition shadow-sm"
                                />
                                <button className='cursor-pointer' onClick={editComment}>
                                    <Check className='text-[var(--special-purple)]' />
                                </button>
                                <button className='cursor-pointer' onClick={() => {
                                    setEdit(false);
                                    setNewContent(comment?.content);
                                }}>
                                    <X className='text-red-600 dark:text-red-400' />
                                </button>
                            </div>
                        ) : (
                            <p className="text-gray-700 dark:text-gray-300 text-xs sm:text-sm leading-relaxed">
                                {comment?.content}
                            </p>
                        )
                    }
                </div>

                <div className="flex items-center gap-4 mt-1.5 ml-3 text-xs text-gray-500 dark:text-gray-400 font-medium">
                    <button onClick={handleLike} className="hover:text-[var(--special-red)] cursor-pointer transition flex items-center justify-center gap-1">
                        <WallPulseIcon
                            active={liked}
                            className={`w-6 h-6 active:scale-125 ${liked ? 'text-red-500 dark:text-red-400' : 'group-hover:scale-110'
                                }`}
                        /> {comment?.likes_count}
                    </button>
                    <button onClick={() => setAddReplay(prev => !prev)} className="hover:text-[var(--special-purple)] cursor-pointer transition">{addReplay ? t('feed.cancel') : `${t('feed.reply')} ${comment?.replies ? `(${comment?.replies?.length})` : ''}`}</button>
                    <DropdownMenu
                        trigger={
                            <button className="p-2 text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-400 hover:text-[var(--special-purple)] rounded-full transition-colors cursor-pointer">
                                <MoreHorizontal className="w-5 h-5" />
                            </button>
                        }
                        items={commentMenuItems}
                    />
                </div>
                {addReplay && (
                    <>
                        <form onSubmit={handleAddComment} className="mt-3 flex items-center gap-2 animate-fadeIn">
                            <input
                                type="text"
                                value={replyContent}
                                onChange={(e) => setReplyContent(e.target.value)}
                                placeholder={t('feed.replyToUser', { username: comment?.user.username })}
                                className="flex-1 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl px-3 py-2 text-xs text-gray-800 dark:text-gray-200 focus:outline-none focus:border-[var(--special-purple)] transition shadow-sm"
                                autoFocus
                            />
                            <button
                                type="submit"
                                className="bg-[var(--special-purple)] text-white p-2 rounded-xl hover:opacity-90 transition shadow-sm shrink-0 flex items-center justify-center cursor-pointer"
                            >
                                <FiSend className="w-3.5 h-3.5" />
                            </button>
                        </form>
                        {comment?.replies && comment?.replies.length > 0 && (
                            <div className="pl-4 mt-3 border-l-2 border-gray-100 dark:border-gray-800 space-y-3">
                                {comment.replies.map((reply: Comment) => (
                                    <CommentItem key={reply.id} comment={reply} type={type} postId={postId} setCommentId={setCommentId} openReport={openReport} />
                                ))}
                            </div>
                        )}
                    </>
                )}
            </div>

        </div>
    )
}
