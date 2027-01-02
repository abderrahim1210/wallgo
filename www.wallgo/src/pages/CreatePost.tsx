import React, { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { MobileCellNavbar } from '../layouts/MobileCellNavbar';
import { Clock, EyeOff, Flag, Globe, Image, Lock, Send, Smile, Sparkles, User, Users, Video, X } from 'lucide-react';
import { Navbar } from '../layouts/Navbar';
import { Helmet } from 'react-helmet-async';
import { useAuth } from '../hooks/AuthProvider';

import { crumblet } from 'crumblet';
import { useQuery } from '@tanstack/react-query';
import LoadingButton from '../Icons/LoadingButton';
import { useTranslation } from 'react-i18next';
import { cloudName } from './CreateReel';
import { api } from '../services/api';
import { uploadToCloudinary } from '../services/cloudinary';

interface Post {
    content: string;
    post_type: 'regular' | 'time_capsule';
    schedule_time?: string;
    expires_at?: string;
    unlock_time?: string;
    capsule_status?: string;
    media_url?: string;
    postable_id?: number;
    postable_type?: string,
    visibility: string;
    media_type: string;

}

const toDateTimeLocal = (value?: string) => {
    if (!value) return '';

    const isoValue = value.replace(' ', 'T');
    const hasTimezone = /(?:Z|[+-]\d{2}:\d{2})$/i.test(isoValue);
    const date = new Date(hasTimezone ? isoValue : `${isoValue}Z`);
    if (Number.isNaN(date.getTime())) return '';

    return new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
        .toISOString()
        .slice(0, 16);
};

const isVideoMedia = (mediaType?: string | null, mediaUrl?: string | null) => {
    return mediaType?.toLowerCase().startsWith('video') === true
        || /\/video\/upload(?:\/|$)/i.test(mediaUrl ?? '')
        || /\.(mp4|webm|mov|m4v|ogg)(?:$|[?#])/i.test(mediaUrl ?? '');
};


const CreatePost = () => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const { id } = useParams();
    const location = useLocation();
    const groupId = location.state?.groupId;
    const pageId = location.state?.pageId;
    const groupName = location.state?.groupName;
    const pageName = location.state?.pageName;
    const contentGroup = location.state?.contentGroup;
    const isEditMode = Boolean(id);
    const [selectedImage, setSelectedImage] = useState<string | null>(null);
    const [imageFile, setImageFile] = useState<File | null>(null);
    const [videoVideoFile, setVideoFile] = useState<File | null>(null);
    const [videoPreview, setVideoPreview] = useState<string | null>(null);
    const [privacy, setPrivacy] = useState<'regular' | 'time_capsule'>('regular');
    const [showAttachmentsMenu, setShowAttachmentsMenu] = useState(false);
    const [notification, setNotification] = useState<string | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const videoInputRef = useRef<HTMLInputElement>(null);
    const { user } = useAuth()!;
    const [loading, setLoading] = useState(false);
    const [visibility, setVisibility] = useState<'private' | 'public'>('public');
    const [type, setType] = useState<'normal' | 'page' | 'group'>('normal');
    const [post, setPost] = useState<Post>({
        content: '',
        post_type: privacy,
        schedule_time: '',
        expires_at: '',
        unlock_time: '',
        capsule_status: '',
        media_url: '',
        postable_id: groupId ?? pageId,
        postable_type: groupId ? 'group' : pageId ? 'page' : undefined,
        visibility: visibility,
        media_type: '',
    });
    const [isAnonymous, setIsAnonymous] = useState(false);
    const isGroupPost = Boolean(groupId || (!pageId && type === 'group' && post.postable_id));
    const showNotify = (msg: string) => {
        setNotification(msg);
        setTimeout(() => setNotification(null), 2500);
    };

    const fetchMyPages = async () => {
        try {
            const res = await api.get(`/get_my_pages`, { withCredentials: true, withXSRFToken: true });
            if (res.data.success) return res.data.pages;
        } catch (err: any) {
            console.error(err?.response.data);
        }
    }

    const fetchMyGroups = async () => {
        try {
            const res = await api.get(`/get_my_groups`, { withCredentials: true, withXSRFToken: true });
            if (res.data.success) return res.data.groups;
        } catch (err: any) {
            console.error(err?.response.data);
        }
    }

    const { data: pages = [] } = useQuery({
        queryKey: ['my_pages'],
        queryFn: fetchMyPages,
        staleTime: 1000 * 60 * 5
    });

    const { data: groups = [] } = useQuery({
        queryKey: ['my_groups'],
        queryFn: fetchMyGroups,
        staleTime: 1000 * 60 * 5
    });

    const emojis = ['😊', '🚀', '🔥', '👍', '❤️', '💡', '😎', '💻', '✨', '⭐', '🎉', '👏'];
    const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            setImageFile(file);
            setVideoFile(null);
            setVideoPreview(null);
            const reader = new FileReader();
            reader.onloadend = () => {
                const base64String = reader.result as string;
                setSelectedImage(base64String);
                setPost(prev => ({ ...prev, media_url: base64String, media_type: 'image' }));
                showNotify(t('feed.imageAttached'));
            };
            reader.readAsDataURL(file);
            e.target.value = '';
        }
    };

    const fetchPostToEdit = async () => {
        try {
            if (id) {
                const res = await api.get(`/post/${id}`, { withCredentials: true, withXSRFToken: true });
                if (res.data.success) return res.data;
            } else {
                return null;
            }
        } catch (err: any) {
            console.log(err?.response?.data);
        }
    }

    const { data } = useQuery({
        queryKey: ['posts_edits', id],
        queryFn: fetchPostToEdit,
        enabled: isEditMode,
    });


    useEffect(() => {
        if (data?.post) {
            const mediaIsVideo = isVideoMedia(data.post.media_type, data.post.media_url);
            setPost({
                content: data.post.content || '',
                post_type: data.post.post_type || 'regular',
                schedule_time: toDateTimeLocal(data.post.schedule_time),
                expires_at: data.post.expires_at || '',
                unlock_time: toDateTimeLocal(data.post.unlock_time),
                capsule_status: data.post.capsule_status || '',
                media_url: data.post.media_url || '',
                visibility: data.post.visibility || 'public',
                media_type: mediaIsVideo ? 'video' : data.post.media_type || ''
            });
            setPrivacy(data.post.post_type || 'regular');
            setVisibility(data.post.visibility || 'public');
            setImageFile(null);
            setVideoFile(null);
            if (mediaIsVideo && data.post.media_url) {
                setSelectedImage(null);
                setVideoPreview(data.post.media_url);
            } else if (data.post.media_url) {
                setSelectedImage(data.post.media_url);
                setVideoPreview(null);
            } else {
                setSelectedImage(null);
                setVideoPreview(null);
            }
        }
    }, [data]);

    useEffect(() => {
        if (groupId && contentGroup) {
            setPost(prev => ({ ...prev, content: contentGroup }));
        }
    }, [groupId, contentGroup]);

    useEffect(() => {
        setPost(prev => ({ ...prev, visibility: visibility }));
    }, [visibility]);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
        setPost(prev => ({ ...prev, [e.target.name]: e.target.value }));
    }

    const addEmoji = (emoji: string) => {
        setPost(prev => ({ ...prev, content: prev.content + emoji }));
    };

    const handleVideoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            setVideoFile(file);
            setImageFile(null);
            setSelectedImage(null);
            const reader = new FileReader();
            reader.onloadend = () => {
                const f = reader.result as string;
                setVideoPreview(f);
                setPost(prev => ({ ...prev, media_url: f, media_type: 'video' }))
            };
            reader.readAsDataURL(file);
            e.target.value = '';
        }
    }

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!post.content.trim() && !selectedImage && !videoPreview && !imageFile && !videoVideoFile) {
            showNotify(t('feed.invalidPostContent'));
            return;
        }
        const postableType = groupId ? 'group' : pageId ? 'page' : type === 'normal' ? undefined : type;
        const postableId = groupId ?? pageId ?? post.postable_id;
        if (postableType && !postableId) {
            showNotify(postableType === 'group' ? t('feed.selectGroup') : t('feed.selectPage'));
            return;
        }
        setLoading(true);
        try {
            let fileUrl = post.media_url;
            if (videoVideoFile || imageFile) {
                const type = videoVideoFile ? 'video' : 'image';
                const file = type === 'video' ? videoVideoFile : imageFile;
                const presetFile = type === 'video' ? 'wallgo_posts_video' : 'wallgo_posts_image';
                const cloudinaryFormData = new FormData();
                cloudinaryFormData.append('file', file!);
                cloudinaryFormData.append('upload_preset', presetFile);
                cloudinaryFormData.append('resource_type', type);

                const resCloud = await uploadToCloudinary(
                    `https://api.cloudinary.com/v1_1/${cloudName}/${type}/upload`,
                    cloudinaryFormData
                );

                fileUrl = resCloud.data.secure_url;
            }

            const formData = new FormData();

            formData.append('content', post.content);
            formData.append('post_type', post.post_type);
            formData.append(
                'schedule_time',
                post.schedule_time ? new Date(post.schedule_time).toISOString() : ''
            );
            if (post.expires_at) {
                formData.append('expires_at', post.expires_at);
            }
            if (post.unlock_time) {
                formData.append('unlock_time', new Date(post.unlock_time).toISOString());
            }
            if (post.capsule_status) {
                formData.append('capsule_status', post.capsule_status);
            }
            formData.append('visibility', post.visibility);
            formData.append('media_url', fileUrl || '');
            formData.append('media_type', post.media_type);
            if (postableId && postableType) {
                formData.append('postable_id', String(postableId));
                formData.append('postable_type', postableType);
            }
            if (isAnonymous && isGroupPost) {
                formData.append('is_anonymous', '1');
            }

            const url = isEditMode ? `/posts/${id}/update` : `/posts/create`;
            const method = isEditMode ? 'put' : 'post';
            const res = await api[method](url, formData, { withCredentials: true, withXSRFToken: true });
            if (!res.data.success) {
                setLoading(false);
                crumblet.error(t('feed.postUploadFailed'));
                console.error(res.data.message);
                return;
            }

            setLoading(false);
            crumblet.success(t('feed.postUploaded'));
            setTimeout(() => navigate('/account/profile'), 1000);
        } catch (err: any) {
            setLoading(false);
            console.error(err?.response?.data);
            crumblet.error(t('feed.postUploadFailed'));
            return;
        }
    };

    const [showCapsuleOptions, setShowCapsuleOptions] = useState(false);

    useEffect(() => {
        if (!id && !groupId && !pageId) {
            setPost({
                content: '',
                post_type: 'regular',
                schedule_time: '',
                expires_at: '',
                unlock_time: '',
                capsule_status: '',
                media_url: '',
                visibility: 'public',
                media_type: ''
            });
        }
    }, [id]);
    return (
        <>
            <Helmet>
                <title>{t('common.createPost')}</title>
            </Helmet>
            <Navbar />

            <div className="min-h-[calc(100vh-95px)] bg-gray-50 dark:bg-gray-800 flex justify-center items-start p-4 pb-24 md:pb-8 relative">
                {notification && (
                    <div className="absolute top-6 z-50 bg-gray-900 dark:bg-gray-800 text-white text-xs px-4 py-2 rounded-xl shadow-lg transition-all animate-bounce">
                        {notification}
                    </div>
                )}

                <div className="w-full max-w-xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-2xl shadow-sm overflow-hidden mt-4">
                    <div className="p-4 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between">
                        <h2 className="text-gray-900 dark:text-gray-100 font-bold text-base flex items-center space-x-2">
                            <Sparkles className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                            <span>{groupId ? t('feed.createNewPostForGroup', { groupName }) : pageName ? t('feed.createNewPostForPage', { pageName }) : isEditMode ? t('feed.editPost') : t('feed.createNewPost')}</span>
                        </h2>
                        <button
                            onClick={() => navigate(-1)}
                            className="text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-400 transition-colors cursor-pointer"
                        >
                            <X className="w-5 h-5" />
                        </button>
                    </div>

                    <form onSubmit={handleSubmit}>
                        <div className="p-4 flex items-center space-x-3">
                            <img
                                src={user?.avatar_url || '/icons/avatar1.svg'}
                                alt={t('feed.userAvatar')}
                                className="w-11 h-11 rounded-full object-cover border border-gray-200 dark:border-gray-700"
                            />
                            <div>
                                <h4 className="text-sm font-semibold text-gray-900 dark:text-gray-100">{user?.username}</h4>
                                <div className="flex items-center space-x-1 mt-0.5">
                                    <button
                                        type="button"
                                        onClick={() => setVisibility(visibility === 'public' ? 'private' : 'public')}
                                        className="flex items-center space-x-1 bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-400 text-[10px] font-medium px-2.5 py-1 rounded-lg transition-colors cursor-pointer"
                                    >
                                        {visibility === 'public' ? (
                                            <>
                                                <Globe className="w-3 h-3 text-blue-600 dark:text-blue-400" />
                                                <span>{t('feed.public')}</span>
                                            </>
                                        ) : (
                                            <>
                                                <Lock className="w-3 h-3 text-gray-600 dark:text-gray-400" />
                                                <span>{t('feed.private')}</span>
                                            </>
                                        )}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            const nextPrivacy = privacy === 'regular' ? 'time_capsule' : 'regular';
                                            setPrivacy(nextPrivacy);
                                            setPost(prev => ({ ...prev, post_type: nextPrivacy }));
                                        }}
                                        className="flex items-center space-x-1 bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-400 text-[10px] font-medium px-2.5 py-1 rounded-lg transition-colors cursor-pointer"
                                    >
                                        {privacy === 'regular' ? (
                                            <>
                                                <Globe className="w-3 h-3 text-blue-600 dark:text-blue-400" />
                                                <span>{t('feed.regular')}</span>
                                            </>
                                        ) : (
                                            <>
                                                <Clock className="w-3 h-3 text-gray-600 dark:text-gray-400" />
                                                <span>{t('feed.timeCapsule')}</span>
                                            </>
                                        )}
                                    </button>
                                    {
                                        (!groupId && !pageId) && (
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    const nextType = type === 'normal' ? 'page' : type === 'page' ? 'group' : 'normal';
                                                    setType(nextType);
                                                    if (nextType !== 'group') setIsAnonymous(false);
                                                    setPost(prev => ({
                                                        ...prev,
                                                        postable_id: undefined,
                                                        postable_type: nextType === 'normal' ? undefined : nextType,
                                                    }));
                                                }}
                                                className="flex items-center space-x-1 bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-400 text-[10px] font-medium px-2.5 py-1 rounded-lg transition-colors cursor-pointer"
                                            >
                                                {type === 'normal' ? (
                                                    <>
                                                        <User className="w-3 h-3 text-blue-600 dark:text-blue-400" />
                                                        <span>{t('feed.normal')}</span>
                                                    </>
                                                ) : type === 'page' ? (
                                                    <>
                                                        <Flag className="w-3 h-3 text-gray-600 dark:text-gray-400" />
                                                        <span>{t('common.pages')}</span>
                                                    </>
                                                ) : (
                                                    <>
                                                        <Users className="w-3 h-3 text-gray-600 dark:text-gray-400" />
                                                        <span>{t('common.groups')}</span>
                                                    </>
                                                )}
                                            </button>
                                        )
                                    }
                                </div>
                            </div>
                        </div>

                        <div className="px-4 pb-2">
                            <textarea
                                value={post?.content}
                                onChange={handleChange}
                                name='content'
                                placeholder={t('feed.whatsOnYourMind', { username: user?.name ?? '' })}
                                rows={4}
                                className="w-full text-gray-900 dark:text-gray-100 text-xs md:text-sm placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none resize-none"
                            ></textarea>
                        </div>

                        {isGroupPost && !isEditMode && (
                            <label className="mx-4 mb-3 flex cursor-pointer items-start gap-3 rounded-xl border border-gray-200 p-3 dark:border-gray-700">
                                <input
                                    type="checkbox"
                                    checked={isAnonymous}
                                    onChange={(event) => setIsAnonymous(event.target.checked)}
                                    className="mt-0.5 h-4 w-4 accent-[var(--special-purple)]"
                                />
                                <span className="flex-1">
                                    <span className="flex items-center gap-2 text-sm font-medium text-gray-800 dark:text-gray-200">
                                        <EyeOff className="h-4 w-4" />
                                        {t('feed.postAnonymously')}
                                    </span>
                                    <span className="mt-1 block text-xs text-gray-500 dark:text-gray-400">
                                        {t('feed.anonymousPostDescription')}
                                    </span>
                                </span>
                            </label>
                        )}

                        {selectedImage && (
                            <div className="px-4 pb-3 relative">
                                <div className="relative rounded-xl overflow-hidden border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 max-h-72 flex justify-center">
                                    <img src={selectedImage} alt={t('feed.imagePreview')} className="w-full h-full object-cover max-h-72" />
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setSelectedImage(null);
                                            setImageFile(null);
                                            setPost(prev => ({ ...prev, media_url: '', media_type: '' }));
                                        }}
                                        className="absolute top-2 right-2 p-1.5 bg-gray-900/70 hover:bg-red-600 text-white rounded-full transition-colors cursor-pointer"
                                        title={t('feed.removeImage')}
                                    >
                                        <X className="w-4 h-4" />
                                    </button>
                                </div>
                            </div>
                        )}

                        {
                            videoPreview && (
                                <div className="px-4 pb-3 relative">
                                    <div className="relative rounded-xl overflow-hidden border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 max-h-72 flex justify-center">
                                        <video
                                            src={videoPreview}
                                            className="w-full max-h-72 object-contain"
                                            controls
                                            loop
                                            playsInline
                                            preload="metadata"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setVideoPreview(null);
                                                setVideoFile(null);
                                                setPost(prev => ({ ...prev, media_url: '', media_type: '' }));
                                            }}
                                            className="absolute top-2 right-2 p-1.5 bg-gray-900/70 hover:bg-red-600 text-white rounded-full transition-colors cursor-pointer"
                                            title={t('feed.removeImage')}
                                        >
                                            <X className="w-4 h-4" />
                                        </button>
                                    </div>
                                </div>
                            )
                        }

                        <div className="relative px-4">
                            {showAttachmentsMenu && (
                                <div className="absolute bottom-2 left-4 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 p-2.5 rounded-xl shadow-lg grid grid-cols-6 gap-2 z-20">
                                    {emojis.map((emoji, index) => (
                                        <button
                                            key={index}
                                            type="button"
                                            onClick={() => addEmoji(emoji)}
                                            className="text-lg hover:scale-125 transition-transform cursor-pointer"
                                        >
                                            {emoji}
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>

                        <div className="p-3 mx-4 mb-4 border border-gray-200 dark:border-gray-700 rounded-xl bg-gray-50 dark:bg-gray-800 flex items-center justify-between">
                            <span className="text-xs font-medium text-gray-500 dark:text-gray-400 pl-1">{t('feed.addToPost')}</span>
                            <div className="flex items-center space-x-2">
                                <input
                                    type="file"
                                    ref={fileInputRef}
                                    onChange={handleImageUpload}
                                    accept="image/*"
                                    className="hidden"
                                />
                                <input
                                    type="file"
                                    accept="video/*"
                                    className="hidden"
                                    ref={videoInputRef}
                                    onChange={handleVideoChange}
                                />
                                {
                                    !selectedImage && !videoPreview && (
                                        <>
                                            <button
                                                type="button"
                                                onClick={() => fileInputRef.current?.click()}
                                                className="p-2 text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 rounded-lg transition-colors cursor-pointer"
                                                title={t('feed.photoVideo')}
                                            >
                                                <Image className="w-5 h-5" />
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    videoInputRef.current?.click();
                                                }}
                                                className="p-2 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 rounded-lg transition-colors cursor-pointer"
                                                title={t('feed.video')}
                                            >
                                                <Video className="w-5 h-5" />
                                            </button>
                                        </>
                                    )
                                }
                                <button
                                    type="button"
                                    onClick={() => setShowAttachmentsMenu(!showAttachmentsMenu)}
                                    className="p-2 text-amber-500 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40 rounded-lg transition-colors cursor-pointer"
                                    title={t('feed.feelingActivity')}
                                >
                                    <Smile className="w-5 h-5" />
                                </button>
                            </div>
                        </div>

                        {
                            privacy === "time_capsule" && (
                                <button
                                    type="button"
                                    onClick={() => setShowCapsuleOptions(!showCapsuleOptions)}
                                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition ${showCapsuleOptions ? 'bg-purple-100 dark:bg-purple-900/40 text-[var(--special-purple)]' : 'hover:bg-gray-100 dark:hover:bg-gray-800'}`}
                                >
                                    <Clock className="w-4 h-4" /> {t('feed.timeCapsule')}
                                </button>
                            )
                        }



                        <div className="p-4 border-t border-gray-200 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-800/50 flex justify-end">
                            <LoadingButton loading={loading} type="submit">
                                <Send className="w-4 h-4" />
                                <span>{isEditMode ? t('feed.update') : t('feed.post')}</span>
                            </LoadingButton>
                        </div>

                        {
                            privacy === "time_capsule" && showCapsuleOptions && (
                                <div className="mt-3 p-3 bg-purple-50/50 dark:bg-purple-950/35 rounded-2xl border border-purple-100 dark:border-purple-900/60 space-y-3">
                                    <div className="grid grid-cols-2 gap-3">
                                        <div>
                                            <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">{t('feed.unlockTime')}</label>
                                            <input onChange={handleChange} value={post?.unlock_time} type="datetime-local" name="unlock_time" className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 text-xs bg-white dark:bg-gray-900 outline-none" />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">{t('feed.expiresAt')}</label>
                                            <input onChange={handleChange} value={post?.expires_at} type="datetime-local" name="expires_at" className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 text-xs bg-white dark:bg-gray-900 outline-none" />
                                        </div>
                                    </div>
                                </div>
                            )
                        }

                        <div className="mt-3 p-3 bg-purple-50/50 dark:bg-purple-950/35 rounded-2xl border border-purple-100 dark:border-purple-900/60 space-y-3">
                            <div>
                                <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">{t('feed.scheduleTimeOptional')}</label>
                                <input onChange={handleChange} value={post?.schedule_time} type="datetime-local" name="schedule_time" className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 text-xs bg-white dark:bg-gray-900 outline-none" />
                            </div>
                        </div>

                        {
                            type === 'page' && (
                                <div className="mb-3 px-4">
                                    <div className="relative">
                                        <select
                                            name='postable_id'
                                            onChange={handleChange}
                                            className="w-full appearance-none bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600 text-gray-700 dark:text-gray-300 text-xs rounded-xl px-3 py-2 pr-8 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 dark:focus:border-blue-400 transition-all cursor-pointer shadow-sm"
                                        >
                                            <option value="">{t('feed.selectPage')}</option>
                                            {pages.map((page: any) => (
                                                <option key={page.id} value={page.id}>
                                                    {page.name}
                                                </option>
                                            ))}
                                        </select>
                                        <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-gray-500 dark:text-gray-400">
                                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                                            </svg>
                                        </div>
                                    </div>
                                </div>
                            )
                        }

                        {
                            type === 'group' && (
                                <div className="mb-3 px-4">
                                    <div className="relative">
                                        <select
                                            name='postable_id'
                                            onChange={handleChange}
                                            className="w-full appearance-none bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600 text-gray-700 dark:text-gray-300 text-xs rounded-xl px-3 py-2 pr-8 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 dark:focus:border-blue-400 transition-all cursor-pointer shadow-sm"
                                        >
                                            <option value="">{t('feed.selectGroup')}</option>
                                            {groups.map((group: any) => (
                                                <option key={group} value={group.id}>
                                                    {group.name}
                                                </option>
                                            ))}
                                        </select>
                                        <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-gray-500 dark:text-gray-400">
                                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                                            </svg>
                                        </div>
                                    </div>
                                </div>
                            )
                        }
                    </form>
                </div>
            </div>

            <MobileCellNavbar />
        </>
    )
}

export default CreatePost