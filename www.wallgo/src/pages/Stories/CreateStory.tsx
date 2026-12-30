import React, { useEffect, useRef, useState } from 'react'
import { MainLayout } from '../../layouts/MainLayout'
import { Helmet } from 'react-helmet-async'
import { t } from 'i18next'
import type { StoryType, Track } from '../../types'
import { Camera, Clock, ImagePlus, Send, Sparkles, Type, Video, X } from 'lucide-react'
import { useAuth } from '../../hooks/AuthProvider'
import StoryIcon from '../../Icons/StoryIcon'
import { cloudName } from '../CreateReel'
import { api } from '../../services/api'
import { uploadToCloudinary } from '../../services/cloudinary'

import { useLocation, useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import StoryMusic from './StoryMusic'
import { crumblet } from 'crumblet'

interface CreateStoryPayload {
    type: StoryType;
    file: File | null;
    previewUrl?: string | null;
    textContent?: string;
    gradientClass?: string;
    caption: string;
}

interface CreateStoryPageProps {
    onCancel?: () => void;
}

const TEXT_GRADIENTS = [
    {
        id: 'wallgo-blue',
        label: 'WallGo Blue',
        className: 'bg-gradient-to-br from-[var(--special-purple)] via-blue-600 to-indigo-700',
    },
    {
        id: 'ocean-sky',
        label: 'Ocean Sky',
        className: 'bg-gradient-to-br from-sky-400 via-[var(--special-purple)] to-cyan-600',
    },
    {
        id: 'sunset-rose',
        label: 'Sunset',
        className: 'bg-gradient-to-br from-rose-500 via-pink-600 to-amber-500',
    },
    {
        id: 'emerald-night',
        label: 'Emerald',
        className: 'bg-gradient-to-br from-emerald-500 via-teal-600 to-slate-900',
    },
    {
        id: 'violet-dusk',
        label: 'Violet',
        className: 'bg-gradient-to-br from-violet-600 via-purple-700 to-slate-900',
    },
];

export const CreateStory: React.FC<CreateStoryPageProps> = ({
    onCancel,
}) => {
    const [storyType, setStoryType] = useState<StoryType>('image');
    const [file, setFile] = useState<File | null>(null);
    const [previewUrl, setPreviewUrl] = useState<string | null>(null);
    const [textContent, setTextContent] = useState<string>('');
    const [selectedGradient, setSelectedGradient] = useState<string>(
        TEXT_GRADIENTS[0].className
    );
    const [caption, setCaption] = useState<string>('');
    const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);
    const [music, setMusic] = useState<Track | null>(null);

    const fileInputRef = useRef<HTMLInputElement | null>(null);
    const navigate = useNavigate();
    const queryClient = useQueryClient();

    const location = useLocation();
    const pageId = location.state?.pageId ?? null;
    const pageName = location.state?.pageName ?? null;

    useEffect(() => {
        return () => {
            if (previewUrl && previewUrl.startsWith('blob:')) {
                URL.revokeObjectURL(previewUrl);
            }
        };
    }, [previewUrl]);

    const handleTypeChange = (nextType: StoryType) => {
        setStoryType(nextType);
        setErrorMsg(null);
        if (nextType === 'text') {
            if (previewUrl && previewUrl.startsWith('blob:')) {
                URL.revokeObjectURL(previewUrl);
            }
            setFile(null);
            setPreviewUrl(null);
        } else if (file) {
            const isVideoFile = file.type.startsWith('video/');
            if ((nextType === 'video' && !isVideoFile) || (nextType === 'image' && isVideoFile)) {
                if (previewUrl && previewUrl.startsWith('blob:')) {
                    URL.revokeObjectURL(previewUrl);
                }
                setFile(null);
                setPreviewUrl(null);
            }
        }
    };

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const selected = e.target.files?.[0];
        if (!selected) return;

        setErrorMsg(null);

        if (storyType === 'image' && !selected.type.startsWith('image/')) {
            setErrorMsg('Please select a valid image file.');
            return;
        }

        if (storyType === 'video' && !selected.type.startsWith('video/')) {
            setErrorMsg('Please select a valid video file.');
            return;
        }

        if (previewUrl && previewUrl.startsWith('blob:')) {
            URL.revokeObjectURL(previewUrl);
        }

        const objectUrl = URL.createObjectURL(selected);
        setFile(selected);
        setPreviewUrl(objectUrl);
    };

    const handleClearMedia = () => {
        if (previewUrl && previewUrl.startsWith('blob:')) {
            URL.revokeObjectURL(previewUrl);
        }
        setFile(null);
        setPreviewUrl(null);
        if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }
    };

    const canPublish =
        storyType === 'text'
            ? textContent.trim().length > 0
            : Boolean(file && previewUrl);

    const onPublish = async (payload: CreateStoryPayload) => {
        if (!payload) return;
        try {
            let fileUrl = null;
            let publicId = null;
            if (payload.file) {
                const preset = 'wallgo_stories';
                const type = storyType === 'video' ? 'video' : 'image';
                const cloudinary = new FormData();
                cloudinary.append('file', payload.file);
                cloudinary.append('upload_preset', preset);
                cloudinary.append('resource_type', payload.type);

                const resCloud = await uploadToCloudinary(
                    `https://api.cloudinary.com/v1_1/${cloudName}/${type}/upload`,
                    cloudinary
                );

                fileUrl = resCloud.data.secure_url;
                publicId = resCloud.data.public_id;
            }

            const formData = new FormData();
            formData.append('type', String(payload.type));
            formData.append('text_content', String(payload.textContent));
            formData.append('caption', String(payload.caption));
            formData.append('gradient_class', String(payload.gradientClass));
            if (fileUrl && publicId) {
                formData.append('media_url', fileUrl);
                formData.append('public_id', publicId);
            }
            if (pageId) formData.append('page_id', pageId);

            if (music && storyType !== 'image') {
                (['name', 'artist_name', 'audio', 'shareurl'] as const).forEach((key) =>
                    formData.append(`music[${key}]`, music[key])
                );
            }

            const res = await api.post('/stories/create', formData, { withCredentials: true, withXSRFToken: true });
            if (res.data.success) {
                void queryClient.invalidateQueries({ queryKey: ['has-story'] });
                crumblet.success('Story Created Successfully');
                setTimeout(() => {
                    return navigate('/');
                }, 1000);
            } else {
                crumblet.error('Failed to create story');
                console.log(res.data);
                setErrorMsg(res.data.message);
            }
        } catch (error) {
            console.error(error);
        }
    }
    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!canPublish || isSubmitting) {
            setErrorMsg(
                storyType === 'text'
                    ? 'Write something before publishing your story.'
                    : `Choose a ${storyType} before publishing your story.`
            );
            return;
        }

        try {
            setIsSubmitting(true);
            setErrorMsg(null);
            await onPublish?.({
                type: storyType,
                file,
                previewUrl,
                textContent: textContent.trim(),
                gradientClass: selectedGradient,
                caption: caption.trim(),
            });
        } catch {
            setErrorMsg('Failed to publish story. Please try again.');
        } finally {
            setIsSubmitting(false);
        }
    };
    const { user } = useAuth()!;

    const userInitials = user.name
        .split(' ')
        .map((part: any) => part[0])
        .join('')
        .slice(0, 2)
        .toUpperCase();
    return (
        <MainLayout>
            <Helmet>
                <title>{`WallGo : ${t('common.createStory')}`}</title>
            </Helmet>

            <div className="min-h-screen bg-slate-100/90 px-4 py-6 text-slate-900 dark:bg-[#0b0f17] dark:text-slate-100">
                <div className="mx-auto max-w-5xl">
                    <div className="mb-6 flex items-center justify-between rounded-2xl border border-slate-200/80 bg-[#f6f8fb] px-5 py-4 shadow-sm dark:border-slate-800 dark:bg-[#131822]">
                        <div className="flex items-center gap-3">
                            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--special-purple)]/12 text-[var(--special-purple)]">
                                <StoryIcon className='h-5 w-5' />
                            </span>
                            <div>
                                <h1 className="text-lg font-bold tracking-tight">{t('common.createStory')} {pageName ? t('common.toPage', { name: pageName }) : ''}</h1>
                                <p className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                                    <Clock className="h-3.5 w-3.5" />
                                    {t('story.visible')}
                                </p>
                            </div>
                        </div>

                        <button
                            type="button"
                            onClick={onCancel ?? (() => navigate(-1))}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                        >
                            <X className="h-4 w-4" />
                            {t('story.cancel')}
                        </button>
                    </div>

                    <form
                        onSubmit={handleSubmit}
                        className="grid grid-cols-1 gap-6 lg:grid-cols-12"
                    >
                        <div className="space-y-5 rounded-2xl border border-slate-200/80 bg-[#f6f8fb] p-5 shadow-sm dark:border-slate-800 dark:bg-[#131822] lg:col-span-7">
                            <div>
                                <label className="mb-2.5 block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                    {t('story.storyType')}
                                </label>
                                <div className="grid grid-cols-3 gap-2.5">
                                    <button
                                        type="button"
                                        onClick={() => handleTypeChange('image')}
                                        className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-semibold transition ${storyType === 'image'
                                            ? 'border-[var(--special-purple)] bg-[var(--special-purple)] text-white shadow-md shadow-[var(--special-purple)]/25'
                                            : 'border-slate-200 bg-white text-slate-700 hover:border-[var(--special-purple)]/40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                                            }`}
                                    >
                                        <Camera className="h-4 w-4" />
                                        {t('story.photo')}
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() => handleTypeChange('video')}
                                        className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-semibold transition ${storyType === 'video'
                                            ? 'border-[var(--special-purple)] bg-[var(--special-purple)] text-white shadow-md shadow-[var(--special-purple)]/25'
                                            : 'border-slate-200 bg-white text-slate-700 hover:border-[var(--special-purple)]/40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                                            }`}
                                    >
                                        <Video className="h-4 w-4" />
                                        {t('story.video')}
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() => handleTypeChange('text')}
                                        className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-semibold transition ${storyType === 'text'
                                            ? 'border-[var(--special-purple)] bg-[var(--special-purple)] text-white shadow-md shadow-[var(--special-purple)]/25'
                                            : 'border-slate-200 bg-white text-slate-700 hover:border-[var(--special-purple)]/40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                                            }`}
                                    >
                                        <Type className="h-4 w-4" />
                                        {t('story.text')}
                                    </button>
                                </div>
                            </div>

                            {storyType === 'text' ? (
                                <div className="space-y-4">
                                    <div>
                                        <label
                                            htmlFor="story-text-input"
                                            className="mb-2 block text-xs font-semibold text-slate-600 dark:text-slate-300"
                                        >
                                            {t('story.yourMessage')}
                                        </label>
                                        <textarea
                                            id="story-text-input"
                                            rows={4}
                                            maxLength={240}
                                            value={textContent}
                                            onChange={(e) => setTextContent(e.target.value)}
                                            placeholder={t('story.shareMoment')}
                                            className="w-full resize-none rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[var(--special-purple)] focus:outline-none focus:ring-2 focus:ring-[var(--special-purple)]/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                                        />
                                        <div className="mt-1 text-right text-[11px] text-slate-400">
                                            {textContent.length}/240
                                        </div>
                                    </div>

                                    <div>
                                        <span className="mb-2 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                                            {t('story.backgroundTheme')}
                                        </span>
                                        <div className="flex flex-wrap gap-2.5">
                                            {TEXT_GRADIENTS.map((grad) => {
                                                const active = selectedGradient === grad.className;
                                                return (
                                                    <button
                                                        key={grad.id}
                                                        type="button"
                                                        onClick={() => setSelectedGradient(grad.className)}
                                                        aria-label={grad.label}
                                                        className={`h-9 w-9 rounded-full transition ${grad.className
                                                            } ${active
                                                                ? 'scale-110 ring-2 ring-[var(--special-purple)] ring-offset-2 ring-offset-[#f6f8fb] dark:ring-offset-[#131822]'
                                                                : 'opacity-80 hover:opacity-100'
                                                            }`}
                                                    />
                                                );
                                            })}
                                        </div>
                                    </div>
                                </div>
                            ) : (
                                <div>
                                    <input
                                        ref={fileInputRef}
                                        type="file"
                                        accept={storyType === 'image' ? 'image/*' : 'video/*'}
                                        onChange={handleFileChange}
                                        className="hidden"
                                    />

                                    {!file ? (
                                        <button
                                            type="button"
                                            onClick={() => fileInputRef.current?.click()}
                                            className="flex w-full flex-col items-center justify-center gap-2.5 rounded-2xl border-2 border-dashed border-slate-300 bg-white px-4 py-10 text-center transition hover:border-[var(--special-purple)] hover:bg-[var(--special-purple)]/5 dark:border-slate-700 dark:bg-slate-900 dark:hover:border-[var(--special-purple)]"
                                        >
                                            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--special-purple)]/12 text-[var(--special-purple)]">
                                                <ImagePlus className="h-6 w-6" />
                                            </span>
                                            <div>
                                                <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                                                    {t('story.selectFromDevice', { type: storyType })}
                                                </p>
                                                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                                                    {storyType === 'image'
                                                        ? t('story.imageExtensions')
                                                        : t('story.videoExtensions')}
                                                </p>
                                            </div>
                                        </button>
                                    ) : (
                                        <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-700 dark:bg-slate-900">
                                            <div className="min-w-0 pr-3">
                                                <p className="truncate text-sm font-semibold text-slate-800 dark:text-slate-100">
                                                    {file.name}
                                                </p>
                                                <p className="text-xs text-slate-500 dark:text-slate-400">
                                                    {(file.size / (1024 * 1024)).toFixed(2)} MB
                                                </p>
                                            </div>
                                            <div className="flex items-center gap-2">
                                                <button
                                                    type="button"
                                                    onClick={() => fileInputRef.current?.click()}
                                                    className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                                                >
                                                    {t('story.replace')}
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={handleClearMedia}
                                                    aria-label="Remove file"
                                                    className="rounded-lg bg-rose-500/10 p-1.5 text-rose-600 hover:bg-rose-500/20 dark:text-rose-400"
                                                >
                                                    <X className="h-4 w-4" />
                                                </button>
                                            </div>
                                        </div>
                                    )}

                                    <div className="mt-4">
                                        <label
                                            htmlFor="story-caption"
                                            className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300"
                                        >
                                            {t('story.caption')}
                                        </label>
                                        <input
                                            id="story-caption"
                                            type="text"
                                            maxLength={140}
                                            value={caption}
                                            onChange={(e) => setCaption(e.target.value)}
                                            placeholder={t('story.addShortCaption')}
                                            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[var(--special-purple)] focus:outline-none focus:ring-2 focus:ring-[var(--special-purple)]/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                                        />
                                    </div>
                                </div>
                            )}

                            <StoryMusic value={music} onChange={setMusic} />

                            {errorMsg && (
                                <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs font-medium text-rose-600 dark:text-rose-400">
                                    {errorMsg}
                                </div>
                            )}

                            <div className="flex items-center justify-end gap-3 pt-2">
                                <button
                                    type="submit"
                                    disabled={!canPublish || isSubmitting}
                                    className="inline-flex items-center gap-2 rounded-xl bg-[var(--special-purple)] px-5 py-2.5 text-sm font-semibold text-white shadow-md shadow-[var(--special-purple)]/25 transition hover:bg-[#0066db] disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                    <Send className="h-4 w-4" />
                                    {isSubmitting ? t('story.publishing') : t('story.publish')}
                                </button>
                            </div>
                        </div>

                        <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200/80 bg-[#f6f8fb] p-6 shadow-sm dark:border-slate-800 dark:bg-[#131822] lg:col-span-5">
                            <span className="mb-4 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                {t('story.livePreview')}
                            </span>

                            <div className="relative flex h-[430px] w-[250px] flex-col justify-between overflow-hidden rounded-3xl border border-slate-200/80 bg-slate-900 text-white shadow-2xl dark:border-slate-700">
                                {storyType === 'text' ? (
                                    <div
                                        className={`flex h-full w-full items-center justify-center p-5 text-center ${selectedGradient}`}
                                    >
                                        <p className="break-words text-base font-bold leading-relaxed drop-shadow">
                                            {textContent.trim() || t('story.textStory')}
                                        </p>
                                    </div>
                                ) : storyType === 'video' && previewUrl ? (
                                    <video
                                        src={previewUrl}
                                        controls
                                        playsInline
                                        muted={!!music}
                                        className="h-full w-full object-cover"
                                    />
                                ) : storyType === 'image' && previewUrl ? (
                                    <img
                                        src={previewUrl}
                                        alt="Story preview"
                                        className="h-full w-full object-cover"
                                    />
                                ) : (
                                    <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-b from-slate-800 to-slate-950 p-5 text-center text-slate-400">
                                        <Sparkles className="h-7 w-7 text-[var(--special-purple)]" />
                                        <p className="text-xs font-medium">
                                            {t('story.previewSelect')} {storyType}
                                        </p>
                                    </div>
                                )}

                                <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-center gap-2.5 bg-gradient-to-b from-black/65 to-transparent p-3.5">
                                    <div className="rounded-full bg-gradient-to-tr from-[var(--special-purple)] to-sky-300 p-[2px]">
                                        {user.avatar_url ? (
                                            <img
                                                src={user.avatar_url}
                                                alt={user.name}
                                                className="h-8 w-8 rounded-full object-cover"
                                            />
                                        ) : (
                                            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-800 text-xs font-bold text-white">
                                                {userInitials}
                                            </div>
                                        )}
                                    </div>
                                    <div className="min-w-0">
                                        <p className="truncate text-xs font-semibold">
                                            {user.name}
                                        </p>
                                        <p className="text-[10px] text-white/75">{t('story.justNow')}</p>
                                    </div>
                                </div>

                                {storyType !== 'text' && caption.trim() && (
                                    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-black/75 via-black/40 to-transparent px-4 py-3.5 text-center">
                                        <p className="line-clamp-2 text-xs font-medium text-white">
                                            {caption.trim()}
                                        </p>
                                    </div>
                                )}
                            </div>
                        </div>
                    </form>
                </div>
            </div>
        </MainLayout>
    )
}
