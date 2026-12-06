import { Calendar, Check, CheckCheck, Flag, Pencil, Phone, PhoneCall, PhoneMissed, Reply, Trash2, Video, X } from 'lucide-react';
import { DropdownMenu, type DropdownItem } from '../../templates/DropdownMenu';
import { t } from 'i18next';
import { useEffect, useRef, useState } from 'react';
import Swal from 'sweetalert2';
import axios from 'axios';
import { api_url } from '../../services/api';
import toast from 'react-hot-toast';
import { useQueryClient } from '@tanstack/react-query';
import { useModal } from '../../hooks/ModalProvider';
import ModalTemplate from '../../templates/ModalTemplate';
import { Report } from '../../components/Report';
import { Tooltip } from '../../templates/Tooltip';
import useMoment from '../../hooks/useMoment';
import { MessageImageGallery, type MessageAttachment } from './MessageImageGallery';
import { DocumentMessage } from './DocumentMessage';
import { VoiceMessage } from './VoiceMessage';
import type { Call, CallType, DocumentAttachment, Story } from '../../types';
import { useNavigate } from 'react-router-dom';

function isDocumentAttachment(attachment: MessageAttachment): boolean {
    return attachment.type === 'document'
        || attachment.media_url.includes('/raw/upload/')
        || /\.(pdf|docx?|xlsx?|pptx?|odt|ods|rtf|txt|csv|zip|rar|7z|json|xml|md|sql|epub)(?:[?#]|$)/i.test(attachment.media_url);
}

function getDocumentFileName(url: string): string {
    const encodedName = url.split(/[?#]/, 1)[0].split('/').pop() || 'document';
    try {
        return decodeURIComponent(encodedName);
    } catch {
        return encodedName;
    }
}

type RepliedMessagePreview = {
    id: number;
    sender_id: number | string;
    sender?: 'me' | 'them';
    content?: string | null;
    time?: string;
    attachments?: MessageAttachment[];
    call: Call;
}

export type ChatMessage = {
    id: number;
    sender_id: number | string;
    sender: 'me' | 'them';
    content: string;
    time: string;
    attachments?: MessageAttachment[];
    conversation_id: number;
    edited: boolean;
    can_edit: boolean;
    message_to_reply: RepliedMessagePreview | null;
    created_at: string;
    updated_at: string;
    call: Call | null;
    is_read: boolean;
    story_id: number;
    story?: Story;
};

function formatCallDuration(duration: number | string | null): string | null {
    if (duration === null || duration === '') return null;
    const seconds = Number(duration);
    if (!Number.isFinite(seconds) || seconds < 0) return null;

    const totalSeconds = Math.floor(seconds);
    const minutes = Math.floor(totalSeconds / 60).toString().padStart(2, '0');
    const remainingSeconds = (totalSeconds % 60).toString().padStart(2, '0');
    return `${minutes}:${remainingSeconds}`;
}

type MessageBubbleProps = {
    message: ChatMessage;
    attachmentAlt: string;
    onReply?: (message: ChatMessage) => void;
    onStart: (type: CallType) => void;
    onJumpToMessage: (messageId: number) => void;
};

export const MessageBubble = ({ message, attachmentAlt, onReply, onJumpToMessage, onStart }: MessageBubbleProps) => {
    const [dropdownMenu, setDropDownMenu] = useState<{ message: ChatMessage, x: number, y: number } | null>(null);
    const { show, openModal, closeModal } = useModal()!;
    const [newContent, setNewContent] = useState('');
    const attachments = message.attachments ?? [];
    const imageAttachments = attachments.filter((attachment) =>
        attachment.type !== 'audio' && !isDocumentAttachment(attachment)
    );
    const documentAttachments: DocumentAttachment[] = attachments
        .filter(isDocumentAttachment)
        .map((attachment) => ({
            file_url: attachment.media_url,
            file_name: attachment.file_name || getDocumentFileName(attachment.media_url),
            file_size: attachment.file_size,
            mime_type: attachment.mime_type,
        }));
    const [messageToEdit, setMessageToEdit] = useState(false);
    const navigate = useNavigate();

    const quickReplyButton = onReply && !messageToEdit ? (
        <Tooltip label={t('messenger.reply')}>
            <button
                type="button"
                onClick={(e) => {
                    e.stopPropagation();
                    onReply(message);
                }}
                className="cursor-pointer rounded-full p-1.5 text-gray-400 opacity-0 transition hover:bg-gray-200/70 hover:text-gray-700 group-hover:opacity-100 dark:hover:bg-gray-700/70 dark:hover:text-gray-200"
            >
                <Reply className="h-4 w-4 rtl:scale-x-[-1]" />
            </button>
        </Tooltip>
    ) : null;

    useEffect(() => {
        if (!dropdownMenu) return;

        const handleClose = () => setDropDownMenu(null);
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setDropDownMenu(null);
        };

        window.addEventListener('click', handleClose);
        window.addEventListener('keydown', handleKeyDown);

        return () => {
            window.removeEventListener('click', handleClose);
            window.removeEventListener('keydown', handleKeyDown);
        };
    }, [dropdownMenu]);


    const isOwner: boolean = message?.sender === 'me';

    const m = useMoment()!;

    const messageMenu: DropdownItem[] = [
        {
            label: `${m(message?.created_at).calendar()}`,
            icon: <Calendar className="w-4 h-4 text-[var(--special-purple)]" />,
            danger: false,
            onClick: () => { },
        },
        ...((message?.edited) ? [
            {
                label: t('messenger.editedAt', { time: m(message?.updated_at).calendar() }),
                danger: false,
                onClick: () => { },
            },
        ] : []),
        ...((!isOwner) ? [
            {
                label: t('messenger.reportMessage'),
                icon: <Flag className="w-4 h-4 text-red-500 dark:text-red-400" />,
                danger: true,
                onClick: () => { openModal(`report-message-${message?.id}`) },
            },
        ] : []),
        ...((isOwner && message?.can_edit) ? [
            {
                label: t('messenger.editMessage'),
                icon: <Pencil className="w-4 h-4 text-[var(--special-purple)]" />,
                danger: false,
                onClick: () => {
                    setNewContent(message?.content);
                    setMessageToEdit(true);
                },
            },
        ] : []),
        ...((isOwner) ? [
            {
                label: t('messenger.deleteMessage'),
                icon: <Trash2 className="w-4 h-4 text-red-500 dark:text-red-400" />,
                danger: true,
                onClick: () => handleDeleteMessage(message?.id),
            },
        ] : [])
    ];
    const handleOpenMessageMenu = (e: React.MouseEvent<HTMLElement>, message: ChatMessage) => {
        e.preventDefault();
        e.stopPropagation();

        const rect = e.currentTarget.getBoundingClientRect();
        const x = message.sender === 'me' ? rect.left - 192 - 8 : rect.right + 8;
        const y = rect.top;

        setDropDownMenu({ message, x, y });
    }

    const queryClient = useQueryClient();

    const handleDeleteMessage = async (id: number) => {
        if (!id) return;
        Swal.fire({
            title: t('messenger.deleteMessage'),
            text: t('messenger.confirmDeleteMessage'),
            icon: 'question',
            showCancelButton: true,
            confirmButtonText: t('feed.yesDelete'),
            confirmButtonColor: '#7371FC',
            cancelButtonText: t('feed.cancel')
        }).then(async (result) => {
            if (result.isConfirmed) {
                try {
                    const res = await axios.delete(`${api_url}/messages/${id}`, { withCredentials: true, withXSRFToken: true });
                    if (res.data.success) {
                        toast.success(res.data.message || t('messenger.messageDeleted'));
                        queryClient.setQueryData<ChatMessage[]>(
                            [`messages-${message.conversation_id}`],
                            (currentMessages = []) => currentMessages.filter((m) => m.id !== id)
                        );
                        void queryClient.invalidateQueries({ queryKey: ['conversations'] });
                    } else {
                        toast.error(res.data.message || t('messenger.messageDeleteFailed'));
                    }
                } catch (err) {
                    console.error(err);
                }
            }
        })
    }

    const handleEdit = async () => {
        if (!message.id || !newContent.trim()) return null;
        try {
            const res = await axios.put(`${api_url}/messages/edit`, { message_id: message?.id, content: newContent }, { withCredentials: true, withXSRFToken: true });
            if (res.data.success) {
                setMessageToEdit(false);
                toast.success(res.data.message);
                queryClient.invalidateQueries({ queryKey: [`messages-${message?.conversation_id}`] });
            } else {
                toast.error(res.data.message || t('messenger.messageEditFailed'));
            }
        } catch (err) {
            console.error(err);
        }
    }

    const repliedId = Number(message?.message_to_reply?.id);

    const audio = attachments.find((attachment) => attachment.type === 'audio') ?? null;
    const call = message?.call ?? null;
    const isMine = message?.sender === 'me' ? true : false;

    const storyUserId = message.story?.user_id ?? message.story?.user?.id;
    const isStoryAvailable = Boolean(message.story);

    const handleOpenStoryContext = () => {
        if (!isStoryAvailable) {
            toast(t('story.notFoundOrExpired'));
            return;
        }
        if (storyUserId) {
            navigate(`/stories/${storyUserId}`);
        }
    };
    const [storyImgError, setStoryImgError] = useState(false);

    const hasStoryMedia =
        isStoryAvailable &&
        message.story?.type !== 'text' &&
        typeof message.story?.media_url === 'string' &&
        message.story.media_url.trim().length > 0 &&
        !storyImgError;
    return (
        <div className='relative' data-message-id={message?.id}>
            {
                show === `report-message-${message?.id}` && (
                    <ModalTemplate show={show} closeModal={closeModal}>
                        <Report id={message?.id} type='message' />
                    </ModalTemplate>
                )
            }
            <div className={`flex min-w-0 ${message.sender === 'me' ? 'justify-end' : 'justify-start'}`}>
                {message.sender === 'me' && quickReplyButton}
                <div
                    onContextMenu={(e) => handleOpenMessageMenu(e, message)}
                    className={`min-w-0 max-w-[85%] overflow-hidden rounded-2xl text-sm leading-relaxed shadow-sm md:max-w-md ${message.sender === 'me'
                        ? 'rounded-ee-md bg-[var(--special-purple)] text-white shadow-[var(--special-purple)]/15'
                        : 'rounded-es-md border border-gray-200/80 bg-white/85 text-gray-800 dark:border-white/10 dark:bg-gray-800/80 dark:text-gray-100'
                        }`}
                >
                    {
                        imageAttachments.length > 0 && (
                            <MessageImageGallery attachments={imageAttachments} attachmentAlt={attachmentAlt} />
                        )
                    }
                    {documentAttachments.length > 0 && (
                        <div className="space-y-2 p-2.5">
                            {documentAttachments.map((attachment) => (
                                <DocumentMessage
                                    key={attachment.file_url}
                                    fileUrl={attachment.file_url}
                                    fileName={attachment.file_name}
                                    fileSize={attachment.file_size}
                                    mimeType={attachment.mime_type}
                                    isOwn={isMine}
                                />
                            ))}
                        </div>
                    )}

                    {message.message_to_reply ? (
                        <button
                            type='button'
                            onClick={() => onJumpToMessage(repliedId)}
                            className={`mx-2 mt-2 block w-[calc(100%-1rem)] cursor-pointer rounded-xl border-s-4 px-3 py-1.5 text-xs ${message.sender === 'me'
                                ? 'border-white/80 bg-black/15 text-white/95'
                                : 'border-[var(--special-purple)] bg-gray-100/90 text-gray-700 dark:border-[var(--special-purple)] dark:bg-gray-900/75 dark:text-gray-200'
                                }`}
                        >
                            <div className="flex items-center gap-1 text-[10px] font-semibold opacity-85">
                                <Reply className="h-3 w-3 shrink-0 rtl:scale-x-[-1]" />
                                <span>
                                    {message.message_to_reply.sender === 'me'
                                        ? t('messenger.you')
                                        : t('messenger.repliedMessage')}
                                </span>
                            </div>
                            <p className="mt-0.5 line-clamp-2 break-words opacity-90 [overflow-wrap:anywhere]">
                                {message.message_to_reply.content && message.message_to_reply.call ? t('messenger.replyToCall') :
                                    (message.message_to_reply.attachments?.length
                                        ? t('messenger.repliedAttachment', { count: message.message_to_reply.attachments.length })
                                        : '')}
                            </p>
                        </button>
                    ) : message.story_id || message.story ? (
                        <button
                            type="button"
                            onClick={handleOpenStoryContext}
                            className={`mx-2 mt-2 flex w-[calc(100%-1rem)] items-center justify-between gap-2 rounded-xl border-s-4 px-3 py-2 text-start text-xs transition ${message.sender === 'me'
                                ? 'border-white/80 bg-black/15 text-white/95 hover:bg-black/20'
                                : 'border-[var(--special-purple)] bg-gray-100/90 text-gray-700 hover:bg-gray-200/80 dark:border-[var(--special-purple)] dark:bg-gray-900/75 dark:text-gray-200'
                                }`}
                        >
                            <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1 text-[10px] font-semibold opacity-85">
                                    <Reply className="h-3 w-3 shrink-0 rtl:scale-x-[-1]" />
                                    <span>{t('messenger.repliedToStory')}</span>
                                </div>
                                <p className="mt-0.5 line-clamp-1 break-words opacity-90 [overflow-wrap:anywhere]">
                                    {!isStoryAvailable
                                        ? t('story.notFoundOrExpired')
                                        : message.story?.type === 'text'
                                            ? message.story?.text_content
                                            : message.story?.caption ||
                                            (message.story?.type === 'video' ? t('story.video') : t('story.photo'))}
                                </p>
                            </div>

                            {hasStoryMedia && (
                                <img
                                    src={message.story!.media_url}
                                    alt="Story preview"
                                    onError={() => setStoryImgError(true)}
                                    className="h-9 w-9 shrink-0 rounded-lg object-cover"
                                />
                            )}
                        </button>
                    ) : null}
                    {messageToEdit ?
                        <>
                            <div className='flex'>
                                <input value={newContent} onChange={(e) => setNewContent(e.target.value)} type='text' className='m-1 bg-indigo-300 dark:bg-gray-900 rounded-xl px-3 py-2 text-xs text-gray-700 dark:text-gray-200 focus:outline-none focus:border-[var(--special-purple)] transition' />
                                <Tooltip label={t('common.valideChanges')}>
                                    <button className='cursor-pointer text-green-400 m-1' onClick={handleEdit}>
                                        <Check />
                                    </button>
                                </Tooltip>
                                <Tooltip label={t('common.discardChanges')}>
                                    <button className='cursor-pointer text-red-400 m-1' onClick={() => setMessageToEdit(false)}>
                                        <X />
                                    </button>
                                </Tooltip>
                            </div>
                        </> : call ? (
                            <div className="flex max-w-[300px] min-w-[220px] items-center justify-between gap-3 rounded-2xl border border-slate-200/90 bg-slate-50/95 px-3.5 py-2.5 text-slate-900 shadow-sm backdrop-blur-sm dark:border-white/10 dark:bg-slate-900/80 dark:text-slate-100">
                                <div className="flex min-w-0 items-center gap-3">
                                    <div
                                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${['rejected', 'missed', 'cancelled'].includes(call.status)
                                            ? 'bg-rose-500/10 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400'
                                            : 'bg-indigo-500/10 text-[var(--special-purple)] dark:bg-indigo-500/15 dark:text-[var(--special-purple)]'
                                            }`}
                                    >
                                        {call.type === 'video' ? (
                                            <Video className="h-5 w-5" />
                                        ) : ['rejected', 'missed', 'cancelled'].includes(call.status) ? (
                                            <PhoneMissed className="h-5 w-5" />
                                        ) : (
                                            <PhoneCall className="h-5 w-5" />
                                        )}
                                    </div>

                                    <div className="min-w-0">
                                        <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                                            {call.type === 'video'
                                                ? t('calls.videoCall', 'Video call')
                                                : t('calls.audioCall', 'Voice call')}
                                        </p>

                                        <div className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                                            <span
                                                className={
                                                    ['rejected', 'missed', 'cancelled'].includes(call.status)
                                                        ? 'text-rose-600 dark:text-rose-400'
                                                        : 'text-slate-500 dark:text-slate-400'
                                                }
                                            >
                                                {call.status === 'completed' &&
                                                    (formatCallDuration(call.duration) ?? t('calls.completed', 'Completed'))}
                                                {call.status === 'rejected' && t('calls.rejected', 'Declined')}
                                                {call.status === 'missed' && t('calls.missed', 'Missed')}
                                                {call.status === 'cancelled' && t('calls.cancelled', 'Cancelled')}
                                                {call.status === 'ringing' && t('calls.ringing', 'Calling...')}
                                            </span>
                                        </div>
                                    </div>
                                </div>

                                <button
                                    type="button"
                                    onClick={() => onStart('audio')}
                                    title={t('calls.callBack', 'Call back')}
                                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-200/80 text-slate-700 transition hover:bg-indigo-500/15 hover:text-indigo-600 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-indigo-500/20 dark:hover:text-indigo-300"
                                >
                                    {call.type === 'video' ? (
                                        <Video className="h-4 w-4" />
                                    ) : (
                                        <Phone className="h-4 w-4" />
                                    )}
                                </button>
                            </div>
                        ) : audio ? (
                            <VoiceMessage src={audio?.media_url} duration={audio?.duration} isMine={isMine} />
                        ) : (!attachments.length) ? <p className="break-words whitespace-pre-wrap px-4 py-2.5 [overflow-wrap:anywhere]">{message.content}</p> :
                            <div>
                                {message.content && (
                                    <p className="break-words whitespace-pre-wrap px-2.5 py-2 [overflow-wrap:anywhere]">
                                        {message.content}
                                    </p>
                                )}
                            </div>
                    }
                    <div className={`flex items-center justify-end gap-1.5 px-3 pb-2 text-[10px] ${message.sender === 'me' ? 'text-white/75' : 'text-gray-400 dark:text-gray-500'}`}>
                        {
                            message?.edited && (
                                <span>{t('messenger.edited')}</span>
                            )
                        }
                        <span>{m(message?.created_at).format('H:m')}</span>
                        {(message.sender === 'me') && (message?.is_read ? <CheckCheck className="h-3 w-3 text-[var(--special-white)]/60" /> : <Check className='h-3 w-3' />)}
                    </div>
                </div>
                {message.sender !== 'me' && quickReplyButton}

            </div>
            {dropdownMenu && (
                <div className='absolute'>
                    <DropdownMenu
                        items={messageMenu}
                        open={true}
                        onOpenChange={(open) => {
                            if (!open) setDropDownMenu(null);
                        }}
                        position={{ x: dropdownMenu.x, y: dropdownMenu.y }}
                    />
                </div>
            )}
        </div>
    )
};