import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ChevronDown, FileIcon, Image, Info, MessageCircle, Mic, Phone, Reply, Search, Send, ShieldOff, Square, Trash2, Video, X } from 'lucide-react';
import { Helmet } from 'react-helmet-async';
import { Navbar } from '../../layouts/Navbar';
import { MobileCellNavbar } from '../../layouts/MobileCellNavbar';

import { api } from '../../services/api';
import { uploadToCloudinary } from '../../services/cloudinary';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { MessageBubble, type ChatMessage } from './MessageBubble';
import type { Conversation } from './../../types';
import ConversationItem from './ConversationItem';
import { EmptyContent } from '../../components/EmptyContent';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import Spinner from '../../templates/Spinner';
import { ErrorPage } from '../../components/ErrorPage';
import moment from 'moment';
import { cloudName } from '../CreateReel';
import useMoment from '../../hooks/useMoment';
import { t } from 'i18next';
import i18n from '../../config/i18n';
import useDarkMode from '../../hooks/useDarkMode';
import { crumblet } from 'crumblet';
import type { SelectedMediaItem } from './ImageComposerPopover';
import ImageComposerPopover from './ImageComposerPopover';
import DocumentComposerPopover, { type SelectedDocumentItem } from './DocumentComposerPopover';
import { usePresence } from '../../hooks/usePresence';
import { useConversationTyping } from '../../hooks/useConversationTyping';
import { useAuth } from '../../hooks/AuthProvider';
import { useVoiceRecorder } from '../../hooks/useVoiceRecorder';
import { useWebRTC } from '../../hooks/useWebRTC';
import type { Call, CallPeer, CallType, SignalMessage } from '../../types';
import { IncomingCallModal } from './IncomingCallModal';
import { ActiveCallModal } from './ActiveCallModal';
import useRingtone from '../../hooks/useRingtone';
import useHasStories from '../Stories/useHasStories';
import { goAlerts } from 'goalerts';

export type StateParams = {
    conversation: Conversation,
    x: number;
    y: number;
}

const uploadDocumentToCloudinary = async (file: File): Promise<{ media_url: string; public_id: string }> => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('upload_preset', 'wallgo_messages_document');

    const upload = await uploadToCloudinary(
        `https://api.cloudinary.com/v1_1/${cloudName}/auto/upload`,
        formData
    );
    const mediaUrl = upload.data.secure_url;
    const publicId = upload.data.public_id;
    if (typeof mediaUrl !== 'string' || typeof publicId !== 'string') {
        throw new Error('Document upload returned an invalid response');
    }

    return { media_url: mediaUrl, public_id: publicId };
};

export const Messenger = () => {
    const location = useLocation();
    const { userId } = useParams();
    const id = userId ?? location.state?.id;
    const m = useMoment();
    const { user } = useAuth()!;
    const { getPresenceInfo } = usePresence(user?.id ?? null);

    const [conversationActivities, setConversationActivities] = useState<Map<number, 'typing' | 'recording'>>(() => new Map());
    const typingTimeoutsRef = useRef<Map<number, ReturnType<typeof setTimeout>>>(new Map());
    const [showAttachmentsMenu, setShowAttachmentsMenu] = useState(false);
    const [showChatInfo, setShowChatInfo] = useState(false);
    const [notification, setNotification] = useState<string | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const documentInputRef = useRef<HTMLInputElement>(null);
    const [selectedMedia, setSelectedMedia] = useState<SelectedMediaItem[]>([]);
    const selectedMediaRef = useRef<SelectedMediaItem[]>([]);
    const [selectedDocuments, setSelectedDocuments] = useState<SelectedDocumentItem[]>([]);
    const selectedDocumentsRef = useRef<SelectedDocumentItem[]>([]);
    const [messageToReply, setMessageToReply] = useState<ChatMessage | null>(null);
    const queryClient = useQueryClient();

    const appendMessage = useCallback((conversationId: number | string, msg: ChatMessage) => {
        queryClient.setQueryData<ChatMessage[]>(
            [`messages-${conversationId}`],
            (current = []) => current.some((m) => m.id === msg.id) ? current : [...current, msg]
        );
    }, [queryClient]);

    useEffect(() => {
        selectedMediaRef.current = selectedMedia;
    }, [selectedMedia]);

    useEffect(() => {
        selectedDocumentsRef.current = selectedDocuments;
    }, [selectedDocuments]);

    useEffect(() => () => {
        selectedMediaRef.current.forEach((item) => URL.revokeObjectURL(item.previewUrl));
        selectedDocumentsRef.current.forEach((item) => URL.revokeObjectURL(item.previewUrl));
    }, []);

    const handleAddMediaFiles = (filesList: FileList) => {
        const validFiles = Array.from(filesList).filter((f) => f.type.startsWith('image/'));
        if (validFiles.length !== filesList.length) {
            showNotify(t('messenger.invalidImage'));
        }
        if (!validFiles.length) return;

        const newItems: SelectedMediaItem[] = validFiles.map((file) => ({
            id: `${file.name}-${file.lastModified}-${Math.random().toString(36).slice(2, 7)}`,
            file,
            previewUrl: URL.createObjectURL(file),
            rotation: 0,
        }));

        setSelectedMedia((prev) => [...prev, ...newItems]);
    };

    const handleRemoveMediaItem = (id: string) => {
        const target = selectedMedia.find((item) => item.id === id);
        if (target) URL.revokeObjectURL(target.previewUrl);
        setSelectedMedia((prev) => {
            return prev.filter((item) => item.id !== id);
        });
    };

    const handleRotateMediaItem = (id: string) => {
        setSelectedMedia((prev) =>
            prev.map((item) =>
                item.id === id ? { ...item, rotation: (item.rotation + 90) % 360 } : item
            )
        );
    };

    const clearSelectedMedia = () => {
        selectedMedia.forEach((item) => URL.revokeObjectURL(item.previewUrl));
        setSelectedMedia([]);
    };

    const handleAddDocumentFiles = (filesList: FileList | File[]) => {
        const supportedExtensions = /\.(pdf|docx?|xlsx?|pptx?|odt|ods|rtf|txt|csv|zip|rar|7z|json|xml|md|sql|epub)$/i;
        const files = Array.from(filesList);
        const validFiles = files.filter((file) => supportedExtensions.test(file.name));
        if (validFiles.length !== files.length) {
            showNotify(t('messenger.invalidDocument'));
        }
        if (!validFiles.length) return;

        const newItems: SelectedDocumentItem[] = validFiles.map((file) => ({
            id: `${file.name}-${file.lastModified}-${Math.random().toString(36).slice(2, 7)}`,
            file,
            previewUrl: URL.createObjectURL(file),
        }));
        setSelectedDocuments((previous) => [...previous, ...newItems]);
    };

    const handleRemoveDocumentItem = (id: string) => {
        const target = selectedDocumentsRef.current.find((item) => item.id === id);
        if (target) URL.revokeObjectURL(target.previewUrl);
        setSelectedDocuments((previous) => previous.filter((item) => item.id !== id));
    };

    const clearSelectedDocuments = () => {
        selectedDocumentsRef.current.forEach((item) => URL.revokeObjectURL(item.previewUrl));
        selectedDocumentsRef.current = [];
        setSelectedDocuments([]);
    };

    const handleSendFromPopover = async (
        caption: string,
        finalFiles: File[],
        itemIds: string[]
    ): Promise<number> => {
        if (!activeChat || isBlocked || isSending || isUploadingImage) return 0;
        if (finalFiles.length === 0) return 0;

        try {
            setIsSending(true);
            setIsUploadingImage(true);

            const uploadedMedias = await Promise.all(
                finalFiles.map(async (file, index) => {
                    const formData = new FormData();
                    formData.append('file', file);
                    formData.append('upload_preset', 'wallgo_messages_image');

                    const upload = await uploadToCloudinary(
                        `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
                        formData
                    );

                    const mediaUrl = upload.data.secure_url;
                    const publicId = upload.data.public_id;
                    if (typeof mediaUrl !== 'string' || typeof publicId !== 'string') {
                        throw new Error('Image upload returned an invalid response');
                    }

                    return {
                        media_url: mediaUrl,
                        public_id: publicId,
                        position: index
                    };
                })
            )

            const res = await api.post(
                `/messages/send`,
                {
                    content: caption.trim() || null,
                    attachments: uploadedMedias,
                    conversation_id: activeChat.id,
                },
                { withCredentials: true, withXSRFToken: true }
            );

            if (!res.data.success || !res.data.message) {
                throw new Error('Failed to send image');
            }

            appendMessage(activeChat?.id, res.data.message);
            setMessageInput('');
            setShowAttachmentsMenu(false);

            const sentSet = new Set(itemIds);
            setSelectedMedia((prev) => {
                prev.forEach((item) => {
                    if (sentSet.has(item.id)) URL.revokeObjectURL(item.previewUrl);
                });
                return prev.filter((item) => !sentSet.has(item.id));
            });

            return uploadedMedias.length;
        } catch (err) {
            console.error(err);
            showNotify(t('messenger.sendFailed'));
            return 0;
        } finally {
            setIsUploadingImage(false);
            setIsSending(false);
            await queryClient.invalidateQueries({ queryKey: ['conversations'] });
            await queryClient.invalidateQueries({ queryKey: [`messages-${activeChat.id}`] });
        }
    };

    const fetchConversations = async () => {
        const res = await api.get(`/messenger`, { withCredentials: true, withXSRFToken: true });
        if (!res.data.success) throw new Error('Failed to fetch conversations');
        return res.data;
    };

    const { data, isLoading, isError: conversationsError } = useQuery({
        queryKey: ['conversations'],
        queryFn: fetchConversations
    });

    const conversations: Conversation[] = data?.conversations || [];

    const [chatSelection, setChatSelection] = useState<{
        locationKey: string;
        conversation: Conversation;
        showOnMobile: boolean;
    } | null>(null);
    const [messageInput, setMessageInput] = useState('');
    const [term, setTerm] = useState('');
    const [showBlockedConversations, setShowBlockedConversations] = useState(false);
    const [isSending, setIsSending] = useState(false);
    const [isUploadingImage, setIsUploadingImage] = useState(false);

    const fetchConversation = async () => {
        const res = await api.get(`/messenger/${id}`, { withCredentials: true, withXSRFToken: true });
        if (!res.data.success) throw new Error('Failed to fetch conversation');
        return res.data.conversation;
    };

    const { data: conv, isLoading: convLoading, isError: convError, error: conversationQueryError } = useQuery({
        queryKey: [`conversation-${id}`, id],
        queryFn: fetchConversation,
        enabled: Boolean(id),
    });

    const linkedConversation: Conversation | null = conv ? {
        id: conv.id,
        name: conv.name,
        avatar_url: conv.avatar_url ?? '',
        latest_message: conv.latest_message ?? null,
        time: conv.time ?? '',
        online: conv.online ?? false,
        user: conv.user,
        unread: conv.unread ?? 0,
        theme: conv.theme
    } : null;
    const currentSelection = chatSelection?.locationKey === location.key ? chatSelection : null;
    const activeChat = currentSelection?.conversation ?? linkedConversation;
    const showMobileChat = currentSelection?.showOnMobile ?? Boolean(id);
    const activeChatId = activeChat?.id;
    const isBlocked = Boolean(activeChat?.user?.is_blocked);
    const activeChatPresence = activeChat
        ? getPresenceInfo(activeChat?.user?.id, activeChat?.user?.last_seen_at, activeChat?.user?.show_online)
        : null;

    const navigate = useNavigate();

    const fetchMessages = async () => {
        const res = await api.get(`/messages/conversation`, { params: { conversation_id: activeChatId }, withCredentials: true, withXSRFToken: true });
        if (!res.data.success) throw new Error('Failed to fetch messages');
        return res.data.messages as ChatMessage[];
    };

    const { data: messages = [], isLoading: messagesLoading, isError: messagesError } = useQuery({
        queryKey: [`messages-${activeChatId}`],
        queryFn: fetchMessages,
        enabled: Boolean(activeChatId),
    })

    useEffect(() => {
        if (activeChatId && !messagesLoading && !messagesError) {
            void queryClient.invalidateQueries({ queryKey: ['conversations'] });
        }
    }, [activeChatId, messagesError, messagesLoading, queryClient]);

    const showNotify = (msg: string) => {
        setNotification(msg);
        setTimeout(() => setNotification(null), 2500);
    };

    const handleSendMessage = async (e: React.FormEvent) => {
        e.preventDefault();
        const text = messageInput.trim();
        if (!text || !activeChat || isBlocked || isSending || isUploadingImage) return;

        try {
            setIsSending(true);
            const formData = new FormData();
            formData.append('content', text);
            formData.append('conversation_id', String(activeChat.id));
            if (messageToReply) {
                formData.append('reply_to', String(messageToReply.id));
            }
            const res = await api.post(`/messages/send`, formData, { withCredentials: true, withXSRFToken: true });
            if (!res.data.success || !res.data.message) throw new Error('Failed to send message');
            appendMessage(activeChat?.id, res.data.message);
            setMessageInput('');
            setShowAttachmentsMenu(false);
            setMessageToReply(null);
            await queryClient.invalidateQueries({ queryKey: ['conversations'] });
        } catch (err) {
            console.error(err);
            showNotify(t('messenger.sendFailed'));
        } finally {
            setIsSending(false);
        }
    };

    const handleSelectChat = (conversation: Conversation) => {
        clearSelectedMedia();
        clearSelectedDocuments();
        if (isRecording) cancelRecording();
        else clearPreview();
        setChatSelection({ locationKey: location.key, conversation, showOnMobile: true });
        setMessageInput('');
        setMessageToReply(null);
        setShowChatInfo(false);
        setShowAttachmentsMenu(false);
    };

    const handleBackToConversations = () => {
        if (activeChat) {
            setChatSelection({ locationKey: location.key, conversation: activeChat, showOnMobile: false });
        }
    };

    const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files) handleAddMediaFiles(e.target.files);
        e.target.value = '';
    };

    const handleDocumentSelection = (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = Array.from(e.target.files ?? []);
        e.target.value = '';
        if (!files.length) return;
        handleAddDocumentFiles(files);
        setShowAttachmentsMenu(false);
    };

    const handleSendDocuments = async (caption: string, items: SelectedDocumentItem[]): Promise<boolean> => {
        if (!items.length || !activeChat || isBlocked || isSending || isUploadingImage) return false;
        const conversationId = activeChat.id;
        const replyTo = messageToReply?.id;
        try {
            setIsSending(true);
            setIsUploadingImage(true);

            const uploadedDocuments = await Promise.all(items.map(async (item, index) => ({
                ...(await uploadDocumentToCloudinary(item.file)),
                position: index,
            })));

            const res = await api.post(
                `/messages/send`,
                {
                    content: caption || null,
                    conversation_id: conversationId,
                    attachments: uploadedDocuments,
                    ...(replyTo ? { reply_to: replyTo } : {}),
                },
                { withCredentials: true, withXSRFToken: true }
            );
            if (!res.data.success || !res.data.message) {
                throw new Error('Failed to send documents');
            }

            appendMessage(conversationId, res.data.message);
            if (activeChat?.id === conversationId) {
                setMessageToReply(null);
                setShowAttachmentsMenu(false);
            }
            const sentIds = new Set(items.map((item) => item.id));
            setSelectedDocuments((previous) => {
                previous.forEach((item) => {
                    if (sentIds.has(item.id)) URL.revokeObjectURL(item.previewUrl);
                });
                return previous.filter((item) => !sentIds.has(item.id));
            });
            return true;
        } catch (err) {
            console.error(err);
            showNotify(t('messenger.sendFailed'));
            return false;
        } finally {
            setIsUploadingImage(false);
            setIsSending(false);
            await queryClient.invalidateQueries({ queryKey: ['conversations'] });
            await queryClient.invalidateQueries({ queryKey: [`messages-${conversationId}`] });
        }
    };

    const filteredConversations = conversations.filter((chat) =>
        chat?.name?.toLowerCase().includes(term.toLowerCase())
        || chat?.latest_message?.content?.toLowerCase().includes(term.toLowerCase())
    );
    const activeConversations = filteredConversations.filter((chat) => !chat.user?.is_blocked);
    const blockedConversations = filteredConversations.filter((chat) => chat.user?.is_blocked);

    const handleUnblockChat = async () => {
        if (!activeChat?.user.is_blocked) return;

        try {
            const res = await api.delete(`/unblock`, {
                data: { blocked_id: activeChat.user.id },
                withCredentials: true,
                withXSRFToken: true,
            });
            if (!res.data.success) throw new Error('Failed to unblock user');

            const conversationId = activeChat.id;
            const otherUserId = activeChat.user.id;
            setChatSelection((previous) => previous?.conversation.id === conversationId
                ? {
                    ...previous,
                    conversation: {
                        ...previous.conversation,
                        user: { ...previous.conversation.user, is_blocked: false },
                    },
                }
                : previous);
            queryClient.setQueryData<{ conversations: Conversation[] }>(['conversations'], (current) => current
                ? {
                    ...current,
                    conversations: current.conversations.map((conversation) => conversation.id === conversationId
                        ? { ...conversation, user: { ...conversation.user, is_blocked: false } }
                        : conversation),
                }
                : current);
            queryClient.setQueryData<Conversation>([`conversation-${otherUserId}`, otherUserId], (current) => current
                ? { ...current, user: { ...current.user, is_blocked: false } }
                : current);
            await queryClient.invalidateQueries({ queryKey: ['conversations'] });
            await queryClient.invalidateQueries({ queryKey: [`conversation-${otherUserId}`, otherUserId] });
            crumblet.success(t('messenger.unblocked'));
        } catch (err) {
            console.error(err);
            crumblet.error(t('messenger.unblockFailed'));
        }
    };

    const handleDeleteBlockedConversation = async () => {
        if (!activeChat) return;

        const result = await goAlerts.fire({
            title: t('messenger.deleteConversation'),
            text: t('messenger.confirmDeleteConversation'),
            icon: 'question',
            showCancel: true,
            input: 'checkbox',
            placeholder: t('messenger.deleteForEveryone'),
            confirmText: t('feed.yesDelete'),
            confirmColor: '#7371FC',
            cancelText: t('feed.cancel'),
            preConfirm: async () => {
                if (!result.isConfirmed) return;
            }
        });

        try {
            const type = result.value ? 'everyone' : 'to_me';
            const res = await api.delete(`/conversations/${activeChat.id}/${type}`, {
                withCredentials: true,
                withXSRFToken: true,
            });
            if (!res.data.success) throw new Error('Failed to delete conversation');

            crumblet.success(t('messenger.deletedConversation'));
            setChatSelection(null);
            await queryClient.invalidateQueries({ queryKey: ['conversations'] });
            await queryClient.invalidateQueries({ queryKey: [`conversation-${activeChat.user.id}`, activeChat.user.id] });
            navigate('/messenger', { replace: true });
        } catch (err) {
            console.error(err);
            crumblet.error(t('messenger.conversationDeleteFailed'));
        }
    };

    useEffect(() => {
        if (!activeChat?.id) return;

        let cancelled = false;

        const markAsRead = async () => {
            try {
                await api.put(
                    `/messenger/read_conversation`,
                    { conversation_id: activeChat.id },
                    { withCredentials: true, withXSRFToken: true }
                );

                if (!cancelled) {
                    queryClient.setQueryData<number>(['messages_count'], (old = 0) => Math.max(0, old - 1));
                    await queryClient.invalidateQueries({ queryKey: ['conversations'] });
                }
            } catch (err) {
                console.error(err);
                crumblet.error(t('messenger.themeUpdateFailed'));
            }
        };

        markAsRead();

        return () => {
            cancelled = true;
        };
    }, [activeChat?.id, queryClient]);
    useEffect(() => {
        if (!activeChatId || !user?.id || !window.Echo) return;

        const channelName = `conversation.${activeChatId}`;
        const channel = window.Echo.private(channelName);

        const handleMessageSent = (e: { message: ChatMessage }) => {
            if (!e?.message) return;
            const currentUserId = String(user.id);
            const message = {
                ...e.message,
                sender: String(e.message.sender_id) === currentUserId ? 'me' : 'them',
                message_to_reply: e.message.message_to_reply
                    ? {
                        ...e.message.message_to_reply,
                        sender: String(e.message.message_to_reply.sender_id) === currentUserId ? 'me' : 'them',
                    }
                    : null,
            } satisfies ChatMessage;
            appendMessage(activeChatId, message);
            void queryClient.invalidateQueries({ queryKey: ['conversations'] });
        };

        const handleCallStatusUpdated = (event: {
            call?: Pick<Call, 'id' | 'message_id' | 'status' | 'duration' | 'ended_at'>;
        }) => {
            if (!event?.call) return;
            const updatedCall = event.call;
            queryClient.setQueryData<ChatMessage[]>(
                [`messages-${activeChatId}`],
                (current) => current?.map((message) => {
                    if (
                        !message.call ||
                        (String(message.call.id) !== String(updatedCall.id) &&
                            String(message.id) !== String(updatedCall.message_id))
                    ) {
                        return message;
                    }

                    return {
                        ...message,
                        call: {
                            ...message.call,
                            status: updatedCall.status,
                            duration: updatedCall.duration,
                            ended_at: updatedCall.ended_at,
                        },
                    };
                })
            );
            void queryClient.invalidateQueries({ queryKey: ['conversations'] });
        };

        const handleMessagesRead = (event: { message_ids?: Array<number | string> }) => {
            if (!Array.isArray(event?.message_ids)) return;

            const readMessageIds = new Set(event.message_ids.map(String));
            queryClient.setQueryData<ChatMessage[]>(
                [`messages-${activeChatId}`],
                (current) => current?.map((message) => (
                    readMessageIds.has(String(message.id))
                        ? { ...message, is_read: true }
                        : message
                ))
            );
        };

        channel.listen('.message.sent', handleMessageSent);
        channel.listen('.call.status.updated', handleCallStatusUpdated);
        channel.listen('.messages.read', handleMessagesRead);

        return () => {
            channel.stopListening('.message.sent', handleMessageSent);
            channel.stopListening('.call.status.updated', handleCallStatusUpdated);
            channel.stopListening('.messages.read', handleMessagesRead);
            window.Echo.leave(channelName);
        };
    }, [activeChatId, appendMessage, queryClient, user?.id]);

    const messagesContainerRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const el = messagesContainerRef.current;
        if (!el) return;

        requestAnimationFrame(() => {
            el.scrollTop = el.scrollHeight;
        });
    }, [messages.length, activeChatId]);

    const currentLang = i18n.language?.toLowerCase().startsWith('ar') ? 'ar' : 'en';

    const getDateLabel = (rawDate?: string | Date | null) => {
        if (!rawDate) return null;
        const target = moment.utc(rawDate).local();
        if (!target.isValid()) return null;

        const now = moment();

        if (target.isSame(now, 'day')) {
            return t('messenger.today');
        }

        if (target.isSame(now.clone().subtract(1, 'day'), 'day')) {
            return t('messenger.yesterday');
        }

        return target.locale(currentLang).format('DD MMM YYYY');
    }

    const handleOpenConversationMenu = (e: React.MouseEvent<HTMLElement>, conversation: Conversation, fn: ({ conversation, x, y }: StateParams) => void) => {
        e.preventDefault();
        e.stopPropagation();

        const menuWidth = 180;
        const menuHeight = 130;
        const x = Math.min(e.clientX, window.innerWidth - menuWidth - 8);
        const y = Math.min(e.clientY, window.innerHeight - menuHeight - 8);

        fn({ conversation, x, y });
    }

    type WallpaperItem = {
        id: number;
        file: string;
        src: string;
        mode: 'light' | 'dark'
    };

    const baseUrl = '/backgrounds/messenger_wallpapers';

    const createWallpaper = (id: number, file: string, mode: 'light' | 'dark'): WallpaperItem => ({
        id,
        file,
        src: `${baseUrl}/${file}`,
        mode,
    });

    const wallpapers: WallpaperItem[] = [
        createWallpaper(1, 'chat-bg-classic-full.webp', 'light'),
        createWallpaper(2, 'chat-bg-classic-tile.webp', 'light'),
        createWallpaper(3, 'chat-bg-lavender-full.webp', 'light'),
        createWallpaper(4, 'chat-bg-mint-full.webp', 'light'),
        createWallpaper(5, 'chat-bg-rose-full.webp', 'light'),
        createWallpaper(6, 'chat-bg-sand-full.webp', 'light'),
        createWallpaper(7, 'chat-bg-sky-full.webp', 'light'),
        createWallpaper(1, 'chat-bg-dark-full.webp', 'dark'),
        createWallpaper(2, 'chat-bg-dark-purple-full.webp', 'dark'),
        createWallpaper(3, 'chat-bg-dark-teal-full.webp', 'dark'),
    ];
    const { isDarkMode } = useDarkMode();
    const currentMode: 'light' | 'dark' = isDarkMode ? 'dark' : 'light';
    const visibleWallpapers = wallpapers.filter((item) => item.mode === currentMode);
    const activeWallpaperFile = wallpapers.find(
        (item) => item.mode === currentMode && item.file === activeChat?.theme
    )?.file ?? visibleWallpapers[0]?.file ?? null;
    const activeWallpaperSrc = activeWallpaperFile ? `${baseUrl}/${activeWallpaperFile}` : null;

    const handleChangeTheme = async (file: string) => {
        if (!activeChat?.id || !file) return;
        try {
            await api.put(`/messenger/change_theme`, { conversation_id: activeChat?.id, theme: file }, { withCredentials: true, withXSRFToken: true }).then(res => {
                if (res.data.success) {

                    crumblet.success(t('messenger.themeUpdated'));

                    if (currentSelection) {
                        setChatSelection({
                            ...currentSelection,
                            conversation: {
                                ...currentSelection.conversation,
                                theme: file,
                            },
                        });
                    }
                    queryClient.setQueryData<{ conversations: Conversation[] }>(['conversations'], (current) => current
                        ? {
                            ...current,
                            conversations: current.conversations.map((conversation) => conversation.id === activeChat.id
                                ? { ...conversation, theme: file }
                                : conversation),
                        }
                        : current);
                    if (id) {
                        queryClient.setQueryData<Conversation>([`conversation-${id}`, id], (conversation) => conversation
                            ? { ...conversation, theme: file }
                            : conversation);
                    }
                } else {
                    crumblet.error(t('messenger.themeUpdateFailed'));
                }
            });
        } catch (err) {
            console.error(err);
        }
    }

    const onReply = (message: ChatMessage) => {
        if (!message) return;
        setMessageToReply(message);
    }

    const highlightTimeoutRef = useRef<number | null>(null);

    const handleJumpToMessage = (targetId: number) => {
        const container = messagesContainerRef.current;
        if (!container) return;

        const targetEl = container.querySelector<HTMLElement>(
            `[data-message-id="${targetId}"]`
        );

        if (!targetEl) {
            crumblet.error(t('messenger.messageNotLoaded'));
            return;
        }

        targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });

        if (highlightTimeoutRef.current) {
            window.clearTimeout(highlightTimeoutRef.current);
        }

        container
            .querySelectorAll<HTMLElement>('[data-highlighted="true"]')
            .forEach((el) => {
                el.removeAttribute('data-highlighted');
                el.classList.remove('ring-2', 'ring-[var(--special-purple)]', 'bg-[var(--special-purple)]/10');
            });

        targetEl.setAttribute('data-highlighted', 'true');
        targetEl.classList.add('ring-2', 'ring-[var(--special-purple)]', 'bg-[var(--special-purple)]/10');

        highlightTimeoutRef.current = window.setTimeout(() => {
            targetEl.removeAttribute('data-highlighted');
            targetEl.classList.remove('ring-2', 'ring-[var(--special-purple)]', 'bg-[var(--special-purple)]/10');
        }, 1200);
    };

    const {
        isRecording,
        duration,
        audioPreview,
        error: audioError,
        startRecording,
        stopRecording,
        cancelRecording,
        clearPreview,
    } = useVoiceRecorder();
    const voiceComposerRef = useRef<HTMLFormElement>(null);
    const holdToRecordRef = useRef(false);
    const suppressVoiceClickRef = useRef(false);
    const holdStartTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const startHoldToRecord = () => {
        holdToRecordRef.current = true;
        suppressVoiceClickRef.current = true;
        holdStartTimerRef.current = setTimeout(() => {
            holdStartTimerRef.current = null;
            if (!holdToRecordRef.current) return;
            void startRecording().then(() => {
                if (!holdToRecordRef.current) stopRecording();
            });
        }, 350);
    };

    const finishHoldToRecord = () => {
        if (!holdToRecordRef.current) return;
        holdToRecordRef.current = false;
        if (holdStartTimerRef.current) {
            clearTimeout(holdStartTimerRef.current);
            holdStartTimerRef.current = null;
        }
        stopRecording();
    };

    useEffect(() => () => {
        if (holdStartTimerRef.current) clearTimeout(holdStartTimerRef.current);
    }, []);

    useEffect(() => {
        if (!isBlocked) return;
        if (isRecording) cancelRecording();
        else if (audioPreview) clearPreview();
    }, [audioPreview, cancelRecording, clearPreview, isBlocked, isRecording]);

    const { isPerringTyping, isPeerRecording } = useConversationTyping({
        echo: window.Echo,
        conversationId: activeChat?.id ? Number(activeChat.id) : null,
        currentUserId: user?.id,
        messageInput,
        isSending,
        isRecording,
    });

    const onSendAudio = async () => {
        const conversationId = activeChat?.id;
        if (!audioPreview || !conversationId || isBlocked) return;
        if (audioError) {
            crumblet.error(audioError);
            return;
        }

        try {
            const extension = audioPreview.mimeType.includes('ogg')
                ? 'ogg'
                : audioPreview.mimeType.includes('mp4')
                    ? 'm4a'
                    : 'webm';

            const audioFile = new File(
                [audioPreview.blob],
                `voice-${Date.now()}.${extension}`,
                { type: audioPreview.blob.type || audioPreview.mimeType || 'audio/webm' }
            );
            const cloudinaryFormData = new FormData();
            const presetFile = 'wallgo_audio_messages';
            cloudinaryFormData.append('file', audioFile);
            cloudinaryFormData.append('upload_preset', presetFile);

            const resCloud = await uploadToCloudinary(
                `https://api.cloudinary.com/v1_1/${cloudName}/auto/upload`,
                cloudinaryFormData
            );

            const mediaUrl = resCloud.data.secure_url;
            const publicId = resCloud.data.public_id;

            const formData = new FormData();
            formData.append('media_url', mediaUrl);
            formData.append('public_id', publicId);
            formData.append('duration', String(audioPreview.duration));
            formData.append('conversation_id', String(conversationId));
            const response = await api.post('/messages/send_audio', formData, { withCredentials: true, withXSRFToken: true });

            if (!response.data.success || !response.data.message) {
                throw new Error('Failed to send audio message');
            }

            appendMessage(conversationId, response.data.message);
            clearPreview();
            await queryClient.invalidateQueries({ queryKey: ['conversations'] });
        } catch (err) {
            console.error(err);
            showNotify(t('messenger.sendFailed'));
        }
    }

    const currentCallPeer: CallPeer | null = user
        ? {
            id: user.id,
            name: user.name,
            avatar: user.avatar_url,
        }
        : null;

    const handleSendCallSignal = useCallback(
        async (targetUserId: number | string, payload: SignalMessage) => {
            try {
                const socketId = window.Echo?.socketId();
                await api.post(
                    '/calls/signal',
                    {
                        to_user_id: targetUserId,
                        signal: payload,
                    },
                    {
                        withCredentials: true,
                        withXSRFToken: true,
                        ...(socketId ? { headers: { 'X-Socket-ID': socketId } } : {}),
                    }
                );
            } catch (err) {
                console.error('Call signaling error:', err);
                throw err;
            }
        },
        []
    );

    const {
        callState,
        callType,
        activePeer,
        isMuted,
        isCameraOff,
        callDuration,
        error: callError,
        mediaWarning,
        localVideoRef,
        remoteVideoRef,
        remoteAudioRef,
        startCall,
        acceptCall,
        rejectCall,
        endCall,
        toggleMute,
        toggleCamera,
        handleIncomingSignal,
    } = useWebRTC({
        currentUser: currentCallPeer ?? { id: 0, name: 'User' },
        onSendSignal: handleSendCallSignal,
    });

    useRingtone({
        active: callState === 'calling',
        src: '/sounds/ringback.mp3',
        volume: 0.7,
    });

    useRingtone({
        active: callState === 'ringing',
        src: '/sounds/ringtone.mp3',
        volume: 0.7
    });

    const incomingSignalRef = useRef(handleIncomingSignal);
    useEffect(() => {
        incomingSignalRef.current = handleIncomingSignal;
    }, [handleIncomingSignal]);

    useEffect(() => {
        if (callError && callState === 'idle') {
            crumblet.error(callError);
        }
    }, [callError, callState]);

    useEffect(() => {
        const echo = window.Echo;
        if (!user?.id || !echo) return;

        const typingTimeouts = typingTimeoutsRef.current;
        const channelName = `user.${user.id}`;
        const channel = echo.private(channelName);

        const onSignal = (event: { senderId: number | string; signal: SignalMessage }) => {
            if (!event?.signal) return;
            if (String(event.senderId) === String(user.id)) return;
            void incomingSignalRef.current(event.senderId, event.signal).catch((err: unknown) => {
                console.error('Failed to process call signal:', err);
            });
        };

        const onConversationTyping = (event: {
            conversation_id?: number | string;
            user_id?: number | string;
            is_typing: boolean;
            is_recording: boolean;
        }) => {
            if (
                !event?.conversation_id ||
                String(event.user_id) === String(user.id) ||
                typeof event.is_typing !== 'boolean' ||
                typeof event.is_recording !== 'boolean'
            ) {
                return;
            }

            const conversationId = Number(event.conversation_id);
            if (!Number.isFinite(conversationId)) return;

            const existingTimeout = typingTimeouts.get(conversationId);
            if (existingTimeout) {
                clearTimeout(existingTimeout);
                typingTimeouts.delete(conversationId);
            }

            const activity = event.is_recording ? 'recording' : event.is_typing ? 'typing' : null;
            setConversationActivities((current) => {
                const next = new Map(current);
                if (activity) {
                    next.set(conversationId, activity);
                } else {
                    next.delete(conversationId);
                }
                return next;
            });

            if (activity) {
                const timeout = setTimeout(() => {
                    typingTimeouts.delete(conversationId);
                    setConversationActivities((current) => {
                        const next = new Map(current);
                        next.delete(conversationId);
                        return next;
                    });
                }, 2500);
                typingTimeouts.set(conversationId, timeout);
            }
        };

        channel.listen('.call.signal', onSignal);
        channel.listen('.user.typing', onConversationTyping);

        return () => {
            channel.stopListening('.call.signal', onSignal);
            channel.stopListening('.user.typing', onConversationTyping);
            typingTimeouts.forEach(clearTimeout);
            typingTimeouts.clear();
            echo.leave(channelName);
        };
    }, [user?.id]);

    const handleTriggerCall = (type: CallType) => {
        if (!activeChat?.user || isBlocked || !currentCallPeer || callState !== 'idle') return;

        void startCall(
            {
                id: activeChat.user.id,
                name: activeChat.user.name,
                avatar: activeChat.user.avatar_url,
            },
            type,
        );
    };

    const { isExist, hasUnseen } = useHasStories({ user_id: activeChat?.user?.id });
    const isInsideChat = showMobileChat && Boolean(activeChat);

    return (
        <>
            {callState === 'ringing' && activePeer && (
                <IncomingCallModal
                    peer={activePeer}
                    callType={callType}
                    onAccept={() => void acceptCall()}
                    onReject={rejectCall}
                />
            )}

            {(callState === 'calling' || callState === 'connecting' || callState === 'connected') && activePeer && (
                <ActiveCallModal
                    peer={activePeer}
                    callType={callType}
                    callState={callState}
                    duration={callDuration}
                    isMuted={isMuted}
                    isCameraOff={isCameraOff}
                    error={callError}
                    warning={mediaWarning}
                    localVideoRef={localVideoRef}
                    remoteVideoRef={remoteVideoRef}
                    onToggleMute={toggleMute}
                    onToggleCamera={toggleCamera}
                    onEndCall={endCall}
                />
            )}
            <audio ref={remoteAudioRef} autoPlay playsInline />
            <div className='hidden md:contents'>
                <Navbar />
            </div>
            <main className="flex justify-center md:mt-2">
                <Helmet>
                    <title>{`WallGo : ${t('messenger.title')}`}</title>
                </Helmet>

                {notification && (
                    <div role="status" className="absolute top-5 z-50 rounded-full border border-white/20 bg-gray-900/90 px-5 py-2.5 text-xs font-medium text-white shadow-xl backdrop-blur-xl dark:bg-gray-800/90">
                        {notification}
                    </div>
                )}

                <section
                    dir={i18n.dir()}
                    aria-label={t('messenger.title')}
                    className={`relative flex ${isInsideChat ? 'h-dvh' : 'h-[calc(100dvh-60px)]'} min-h-[380px] w-full overflow-hidden border-y border-gray-200/70 bg-white shadow-[0_24px_80px_-32px_rgba(52,52,74,0.24)] dark:border-white/10 dark:bg-gray-900 md:h-[min(82vh,820px)] md:min-h-[560px] md:max-w-7xl md:rounded-3xl md:border`}
                >
                    <aside className={`h-full min-h-0 w-full shrink-0 flex-col overflow-hidden border-e border-gray-200/70 bg-white dark:border-white/10 dark:bg-gray-950/30 md:flex md:w-[360px] ${showMobileChat ? 'hidden' : 'flex'}`}>
                        <div className="shrink-0 border-b border-gray-100 px-5 py-5 dark:border-white/10">
                            <div className="flex items-center gap-3">
                                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--special-purple)] text-white shadow-md shadow-[var(--special-purple)]/20">
                                    <MessageCircle className="h-5 w-5" />
                                </span>
                                <h1 className="text-lg font-bold tracking-tight text-gray-900 dark:text-white">{t('messenger.title')}</h1>
                            </div>
                        </div>

                        <div className="shrink-0 p-4 pb-3">
                            <label className="relative block">
                                <Search className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400 dark:text-gray-500" />
                                <input
                                    type="search"
                                    value={term}
                                    onChange={(e) => setTerm(e.target.value)}
                                    placeholder={t('messenger.searchPlaceholder')}
                                    aria-label={t('messenger.searchPlaceholder')}
                                    className="w-full rounded-2xl border border-gray-200/80 bg-gray-50/80 py-3 pe-4 ps-10 text-sm text-gray-900 outline-none transition placeholder:text-gray-400 focus:border-[var(--special-purple)] focus:bg-white focus:ring-4 focus:ring-[var(--special-purple)]/10 dark:border-white/10 dark:bg-gray-800/70 dark:text-gray-100 dark:placeholder:text-gray-500 dark:focus:bg-gray-800"
                                />
                            </label>
                        </div>

                        <nav aria-label={t('messenger.title')} className="min-h-0 flex-1 space-y-1 overflow-y-auto overscroll-contain px-2 pb-3">
                            {isLoading ? (
                                <Spinner type="mini" text={t('messenger.loadingConversations')} />
                            ) : conversationsError ? (
                                <p role="alert" className="p-4 text-sm text-red-600 dark:text-red-400">{t('messenger.conversationsLoadFailed')}</p>
                            ) : filteredConversations.length === 0 ? (
                                <p className="p-4 text-center text-sm text-gray-500">{conversations.length ? t('messenger.noSearchResults') : t('messenger.noConversations')}</p>
                            ) : (
                                <>
                                    {activeConversations.map((conversation) => (
                                        <ConversationItem
                                            key={conversation.id}
                                            conversation={conversation}
                                            activity={conversationActivities.get(conversation.id) ?? null}
                                            active={activeChat?.id === conversation?.id}
                                            yesterdayLabel={t('messenger.yesterday')}
                                            startConversationLabel={t('messenger.startConversation')}
                                            imageMessageLabel={t('messenger.attachments', { count: conversation?.latest_message?.medias_count ?? '' })}
                                            onSelect={handleSelectChat}
                                            m={m}
                                            handleOpenConversationMenu={handleOpenConversationMenu}
                                        />
                                    ))}
                                    {blockedConversations.length > 0 && (
                                        <div className="pt-2">
                                            <button
                                                type="button"
                                                onClick={() => setShowBlockedConversations((visible) => !visible)}
                                                aria-expanded={showBlockedConversations}
                                                className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-start text-xs font-semibold text-gray-500 transition hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-white/5"
                                            >
                                                <span>{t('messenger.blockedChats')} ({blockedConversations.length})</span>
                                                <ChevronDown className={`h-4 w-4 transition-transform ${showBlockedConversations ? 'rotate-180' : ''}`} />
                                            </button>
                                            {showBlockedConversations && (
                                                <div className="mt-1 space-y-1">
                                                    {blockedConversations.map((conversation) => (
                                                        <ConversationItem
                                                            key={conversation.id}
                                                            conversation={conversation}
                                                            activity={conversationActivities.get(conversation.id) ?? null}
                                                            active={activeChat?.id === conversation?.id}
                                                            yesterdayLabel={t('messenger.yesterday')}
                                                            startConversationLabel={t('messenger.startConversation')}
                                                            imageMessageLabel={t('messenger.attachments', { count: conversation?.latest_message?.medias_count ?? '' })}
                                                            onSelect={handleSelectChat}
                                                            m={m}
                                                            handleOpenConversationMenu={handleOpenConversationMenu}
                                                        />
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </>
                            )}
                        </nav>
                    </aside>

                    {
                        convLoading ? (
                            <Spinner type='mini' text={t('messenger.fetchingConversation')} />
                        ) : convError ? (
                            <ErrorPage error={conversationQueryError} />
                        ) : activeChat ? (
                            <div className={`h-full min-h-0 min-w-0 flex-1 flex flex-col overflow-hidden bg-[#fafaff] dark:bg-gray-900/50 ${showMobileChat ? 'flex' : 'hidden md:flex'} custom-scrollbar`}>
                                <header className="relative flex shrink-0 items-center justify-between border-b border-gray-200/70 bg-white px-4 py-3 dark:border-white/10 dark:bg-gray-900 sm:px-6">
                                    <div className="flex min-w-0 items-center gap-3">
                                        <button
                                            type="button"
                                            onClick={handleBackToConversations}
                                            className="rounded-xl p-2 text-gray-500 cursor-pointer transition hover:bg-gray-100 hover:text-gray-900 dark:text-gray-400 dark:hover:bg-white/5 dark:hover:text-white md:hidden"
                                            aria-label={t('auth.back')}
                                        >
                                            <ArrowLeft className="h-5 w-5 rtl:rotate-180" />
                                        </button>
                                        <span className="relative shrink-0">
                                            <img src={activeChat?.user?.avatar_url ?? '/icons/avatar1.svg'} alt="" className={`h-11 w-11 rounded-full object-cover ring-2 ring-white dark:ring-gray-800 ${isExist
                                                ? hasUnseen
                                                    ? 'cursor-pointer bg-gradient-to-tr from-[var(--special-purple)] via-[var(--special-purple)] to-pink-500 p-[3.5px] shadow-md'
                                                    : 'cursor-pointer bg-gray-300 p-[3px] shadow-md dark:bg-gray-700'
                                                : 'cursor-zoom-in shadow-md'
                                                }`} />
                                            {activeChatPresence?.isOnline && <span className="absolute bottom-0 end-0 h-3 w-3 rounded-full border-2 border-white bg-emerald-500 dark:border-gray-900" />}
                                        </span>
                                        <div className="min-w-0">
                                            <h2 className="truncate text-sm font-bold text-gray-900 dark:text-white cursor-pointer" onClick={() => navigate(`/profile/${activeChat.user.id}/${activeChat.user.username}`)}>{activeChat?.user?.name || `@${activeChat?.user?.username}`}</h2>
                                            {activeChatPresence && (
                                                <p className={`mt-0.5 flex items-center gap-1.5 text-[11px] font-medium ${activeChatPresence.isOnline ? 'text-emerald-600 dark:text-emerald-400' : 'text-gray-500 dark:text-gray-400'}`}>
                                                    {activeChatPresence.isOnline && <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />}
                                                    {activeChatPresence.statusLabel}
                                                </p>
                                            )}
                                        </div>
                                    </div>

                                    <div className="relative flex shrink-0 items-center gap-1 text-gray-500 dark:text-gray-400 sm:gap-2">
                                        {!isBlocked && (
                                            <>
                                                <button
                                                    type="button"
                                                    disabled={callState !== 'idle'}
                                                    onClick={() => handleTriggerCall('audio')}
                                                    className="rounded-xl p-2.5 transition cursor-pointer hover:bg-[var(--special-purple)]/10 hover:text-[var(--special-purple)]"
                                                    title={t('messenger.voiceCall')}
                                                    aria-label={t('messenger.voiceCall')}
                                                >
                                                    <Phone className="h-4.5 w-4.5" />
                                                </button>

                                                <button
                                                    type="button"
                                                    disabled={callState !== 'idle'}
                                                    onClick={() => handleTriggerCall('video')}
                                                    className="rounded-xl p-2.5 transition cursor-pointer hover:bg-[var(--special-purple)]/10 hover:text-[var(--special-purple)]"
                                                    title={t('messenger.videoCall')}
                                                    aria-label={t('messenger.videoCall')}
                                                >
                                                    <Video className="h-4.5 w-4.5" />
                                                </button>
                                            </>
                                        )}

                                        <button
                                            type="button"
                                            onClick={() => setShowChatInfo(!showChatInfo)}
                                            className="rounded-xl p-2.5 transition cursor-pointer hover:bg-gray-100 hover:text-gray-900 dark:hover:bg-white/5 dark:hover:text-white"
                                            title={t('messenger.chatInfo')}
                                            aria-label={t('messenger.chatInfo')}
                                            aria-expanded={showChatInfo}
                                            aria-haspopup="dialog"
                                        >
                                            <Info className="h-4.5 w-4.5" />
                                        </button>

                                        {showChatInfo && (
                                            <div role="dialog" aria-label={t('messenger.chatInfo')} className="absolute end-0 top-12 z-20 w-64 rounded-2xl border border-gray-200/80 bg-white/95 p-4 shadow-xl shadow-gray-950/10 backdrop-blur-xl dark:border-white/10 dark:bg-gray-900/95">
                                                <div className="flex items-center gap-3">
                                                    <span className="relative shrink-0">
                                                        <img src={activeChat?.user?.avatar_url ?? '/icons/avatar1.svg'} alt="" className="h-12 w-12 rounded-full object-cover ring-2 ring-white dark:ring-gray-800" />
                                                        {activeChatPresence?.isOnline && <span className="absolute bottom-0 end-0 h-3 w-3 rounded-full border-2 border-white bg-emerald-500 dark:border-gray-900" />}
                                                    </span>
                                                    <div className="min-w-0">
                                                        <h3 className="truncate text-sm font-semibold text-gray-900 dark:text-white">{activeChat?.name}</h3>
                                                        <p className={`mt-0.5 text-xs ${activeChatPresence?.isOnline ? 'text-emerald-600 dark:text-emerald-400' : 'text-gray-500 dark:text-gray-400'}`}>
                                                            {activeChatPresence?.statusLabel}
                                                        </p>
                                                    </div>

                                                </div>
                                                <div className='mt-2'>
                                                    <span className='text-[15px]'>{t('messenger.chooseTheme')}</span>
                                                    <div className='grid grid-cols-4 gap-2'>
                                                        {
                                                            visibleWallpapers.map((item) => {
                                                                const isSelected = activeWallpaperFile === item.file;
                                                                return (
                                                                    (
                                                                        <button
                                                                            key={`${item.mode}-${item.id}`}
                                                                            type="button"
                                                                            onClick={() => handleChangeTheme(item.file)}
                                                                            className={`overflow-hidden rounded-xl border max-h-10 cursor-pointer ${isSelected
                                                                                ? 'border-[var(--special-purple)] border-2'
                                                                                : 'border-gray-300 dark:border-white/10'
                                                                                }`}
                                                                        >
                                                                            <img src={item.src} alt={item.file} className="h-full w-full object-cover" />
                                                                        </button>
                                                                    )
                                                                )
                                                            })
                                                        }
                                                    </div>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                </header>

                                <div ref={messagesContainerRef} style={
                                    activeWallpaperSrc
                                        ? { backgroundImage: `url("${activeWallpaperSrc}")` }
                                        : undefined
                                } className={`min-h-0 flex-1 flex flex-col overflow-y-auto overscroll-contain p-4 sm:p-6`}>
                                    <div className="mt-auto flex flex-col gap-4">
                                        {
                                            messagesLoading ? (
                                                <Spinner text={t('messenger.fetchingMessages')} type='mini' />
                                            ) : messagesError ? (
                                                <p role="alert" className="text-center text-sm text-red-600 dark:text-red-400">{t('messenger.messagesLoadFailed')}</p>
                                            ) : messages?.length > 0 ? (
                                                (() => {
                                                    let lastDateKey: string | null = null;

                                                    return messages.map((message) => {
                                                        const rawDate = (message as ChatMessage & { created_at?: string }).created_at;
                                                        const dateKey = rawDate ? moment.utc(rawDate).local().format('YYYY-MM-DD') : null;
                                                        const showDivider = Boolean(dateKey && dateKey !== lastDateKey);

                                                        if (dateKey) {
                                                            lastDateKey = dateKey;
                                                        }

                                                        return (
                                                            <React.Fragment key={message.id}>
                                                                {showDivider && (
                                                                    <div className="my-1 flex items-center justify-center">
                                                                        <span className="rounded-full border border-white/10 bg-gray-800/80 px-3.5 py-1 text-[11px] font-medium text-gray-300 shadow-sm backdrop-blur-md dark:bg-gray-800/90 dark:text-gray-300">
                                                                            {getDateLabel(rawDate)}
                                                                        </span>
                                                                    </div>
                                                                )}
                                                                <MessageBubble
                                                                    message={message}
                                                                    attachmentAlt={t('messenger.uploadedAttachmentAlt')}
                                                                    onReply={onReply}
                                                                    onJumpToMessage={handleJumpToMessage}
                                                                    onStart={handleTriggerCall}
                                                                />
                                                            </React.Fragment>
                                                        );
                                                    });
                                                })()
                                            ) : (
                                                <span className='text-sm text-center text-gray-500'>
                                                    {t('messenger.noMessages')}
                                                </span>
                                            )}
                                    </div>
                                    {(isPerringTyping || isPeerRecording) && (
                                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-500 dark:text-indigo-400">
                                            <span>{t(isPeerRecording ? 'messenger.recording' : 'messenger.typing')}</span>
                                            {isPeerRecording ? (
                                                <Mic className="h-3.5 w-3.5" />
                                            ) : (
                                                <span className="inline-flex items-center gap-0.5">
                                                    <span className="h-1 w-1 animate-bounce rounded-full bg-current [animation-delay:-0.2s]" />
                                                    <span className="h-1 w-1 animate-bounce rounded-full bg-current [animation-delay:-0.1s]" />
                                                    <span className="h-1 w-1 animate-bounce rounded-full bg-current" />
                                                </span>
                                            )}
                                        </span>
                                    )}
                                </div>

                                <div className="relative shrink-0 border-t border-gray-200/70 bg-white dark:border-white/10 dark:bg-gray-900">
                                    {isBlocked ? (
                                        <div className="flex flex-col items-center gap-3 p-4 sm:flex-row sm:justify-center">
                                            <p className="text-center text-sm text-gray-500 dark:text-gray-400">{t('messenger.blockedChatNotice')}</p>
                                            <div className="flex w-full gap-2 sm:w-auto">
                                                <button
                                                    type="button"
                                                    onClick={() => void handleUnblockChat()}
                                                    className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[var(--special-purple)] px-4 py-2.5 text-sm font-semibold text-white transition hover:opacity-90 sm:flex-none"
                                                >
                                                    <ShieldOff className="h-4 w-4" />
                                                    {t('messenger.unblock')}
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => void handleDeleteBlockedConversation()}
                                                    className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-red-200 px-4 py-2.5 text-sm font-semibold text-red-600 transition hover:bg-red-50 dark:border-red-900/60 dark:text-red-400 dark:hover:bg-red-950/30 sm:flex-none"
                                                >
                                                    <Trash2 className="h-4 w-4" />
                                                    {t('messenger.deleteConversation')}
                                                </button>
                                            </div>
                                        </div>
                                    ) : (
                                        <>
                                            {showAttachmentsMenu && (
                                                <div className="absolute bottom-full start-3 z-20 mb-2 flex max-w-[calc(100%-1.5rem)] flex-wrap gap-1.5 rounded-2xl border border-gray-200/80 bg-white/95 p-2.5 shadow-xl backdrop-blur-xl dark:border-white/10 dark:bg-gray-900/95">
                                                    <button
                                                        type="button"
                                                        onClick={() => fileInputRef.current?.click()}
                                                        disabled={isUploadingImage || isSending}
                                                        className="shrink-0 rounded-xl p-2.5 text-gray-400 transition hover:bg-green-500/10 hover:text-green-600 disabled:cursor-not-allowed disabled:opacity-50 dark:text-gray-500"
                                                        title={t('messenger.sendImage')}
                                                        aria-label={t('messenger.sendImage')}
                                                    >
                                                        <Image className="h-5 w-5" />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => documentInputRef.current?.click()}
                                                        disabled={isUploadingImage || isSending}
                                                        className="shrink-0 rounded-xl p-2.5 text-gray-400 transition hover:bg-amber-500/10 hover:text-amber-600 disabled:cursor-not-allowed disabled:opacity-50 dark:text-gray-500"
                                                        title={t('messenger.sendDocument')}
                                                        aria-label={t('messenger.sendDocument')}
                                                    >
                                                        <FileIcon className="h-5 w-5" />
                                                    </button>
                                                </div>
                                            )}

                                            {selectedMedia.length > 0 && (
                                                <ImageComposerPopover
                                                    items={selectedMedia}
                                                    onAddMore={handleAddMediaFiles}
                                                    onRemoveItem={handleRemoveMediaItem}
                                                    onRotationItem={handleRotateMediaItem}
                                                    onClose={clearSelectedMedia}
                                                    onSend={handleSendFromPopover}
                                                    onError={() => showNotify(t('messenger.sendFailed'))}
                                                    isSending={isSending || isUploadingImage}
                                                />
                                            )}
                                            {selectedDocuments.length > 0 && (
                                                <DocumentComposerPopover
                                                    items={selectedDocuments}
                                                    onAddMore={handleAddDocumentFiles}
                                                    onRemoveItem={handleRemoveDocumentItem}
                                                    onClose={clearSelectedDocuments}
                                                    onSend={handleSendDocuments}
                                                    onError={() => showNotify(t('messenger.sendFailed'))}
                                                    isSending={isSending || isUploadingImage}
                                                />
                                            )}

                                            {
                                                messageToReply && (
                                                    <div className="border-b border-gray-200/80 bg-[#f8f9fc]/90 px-3 pt-2.5 pb-1.5 backdrop-blur-md dark:border-white/10 dark:bg-gray-900/80">
                                                        <div className="flex items-start justify-between gap-3 rounded-xl bg-white/85 px-3 py-2 shadow-xs dark:bg-gray-800/85">
                                                            <div className="min-w-0 flex-1">
                                                                <div className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--special-purple)]">
                                                                    <Reply className="h-3.5 w-3.5 shrink-0 rtl:scale-x-[-1]" />
                                                                    <span>
                                                                        {messageToReply.sender === 'me'
                                                                            ? t('messenger.replyingToSelf')
                                                                            : t('messenger.replyingTo')}
                                                                    </span>
                                                                </div>
                                                                <p className="mt-0.5 truncate text-xs text-gray-600 dark:text-gray-300">
                                                                    {messageToReply.content ||
                                                                        (messageToReply.attachments?.length
                                                                            ? t('messenger.photoAttachment', { count: messageToReply.attachments.length })
                                                                            : '')}
                                                                </p>
                                                            </div>

                                                            <button
                                                                type="button"
                                                                onClick={() => setMessageToReply(null)}
                                                                aria-label={t('messenger.cancelReply')}
                                                                className="mt-0.5 shrink-0 cursor-pointer rounded-full p-1 text-gray-400 transition hover:bg-red-500/10 hover:text-red-500 dark:text-gray-400 dark:hover:bg-red-500/15 dark:hover:text-red-400"
                                                            >
                                                                <X className="h-4 w-4" />
                                                            </button>
                                                        </div>
                                                    </div>
                                                )
                                            }
                                            <form
                                                ref={voiceComposerRef}
                                                onSubmit={handleSendMessage}
                                                onPointerUp={finishHoldToRecord}
                                                onPointerCancel={() => {
                                                    holdToRecordRef.current = false;
                                                    suppressVoiceClickRef.current = false;
                                                    if (holdStartTimerRef.current) {
                                                        clearTimeout(holdStartTimerRef.current);
                                                        holdStartTimerRef.current = null;
                                                    }
                                                    stopRecording();
                                                }}
                                                onLostPointerCapture={finishHoldToRecord}
                                                className="flex items-center gap-1.5 p-2 sm:gap-2.5 sm:p-4"
                                            >
                                                <input type="file" ref={fileInputRef} onChange={handleImageUpload} accept="image/*" disabled={isUploadingImage || isSending} className="hidden" />
                                                <input
                                                    type="file"
                                                    ref={documentInputRef}
                                                    onChange={handleDocumentSelection}
                                                    accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.odt,.ods,.rtf,.txt,.csv,.zip,.rar,.7z,.json,.xml,.md,.sql,.epub"
                                                    multiple
                                                    disabled={isUploadingImage || isSending}
                                                    className="hidden"
                                                />
                                                {isRecording ? (
                                                    <div className="flex items-center gap-1.5">
                                                        <span className="text-xs font-medium text-red-500 tabular-nums">
                                                            {duration}s
                                                        </span>

                                                        <button
                                                            type="button"
                                                            onClick={cancelRecording}
                                                            className="shrink-0 rounded-xl p-2 text-gray-400 transition hover:bg-red-500/10 hover:text-red-500"
                                                            title={t('messenger.cancelAudio')}
                                                        >
                                                            <Trash2 className="h-4 w-4" />
                                                        </button>

                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                stopRecording();
                                                            }}
                                                            className="shrink-0 rounded-xl bg-red-500 p-2.5 text-white transition hover:bg-red-600"
                                                            title={t('messenger.stopAudio')}
                                                        >
                                                            <Square className="h-4 w-4" />
                                                        </button>
                                                    </div>
                                                ) : (
                                                    <button
                                                        type="button"
                                                        disabled={isUploadingImage || isSending || Boolean(audioPreview)}
                                                        onPointerDown={(event) => {
                                                            if (event.pointerType === 'mouse') {
                                                                suppressVoiceClickRef.current = false;
                                                                return;
                                                            }
                                                            voiceComposerRef.current?.setPointerCapture(event.pointerId);
                                                            startHoldToRecord();
                                                        }}
                                                        onClick={(event) => {
                                                            if (event.detail !== 0 && suppressVoiceClickRef.current) {
                                                                suppressVoiceClickRef.current = false;
                                                                return;
                                                            }
                                                            void startRecording();
                                                        }}
                                                        className="shrink-0 touch-none select-none rounded-xl p-2.5 text-gray-400 transition hover:bg-[var(--special-purple)]/10 hover:text-[var(--special-purple)] disabled:cursor-not-allowed disabled:opacity-50 dark:text-gray-500"
                                                        title={t('messenger.sendAudio')}
                                                    >
                                                        <Mic className="h-5 w-5" />
                                                    </button>
                                                )}
                                                {!isRecording && audioPreview && (
                                                    <div className="flex items-center gap-1.5">
                                                        <span className="text-xs tabular-nums text-gray-500">
                                                            {audioPreview.duration}s
                                                        </span>
                                                        <button
                                                            type="button"
                                                            onClick={clearPreview}
                                                            className="shrink-0 rounded-xl p-2 text-gray-400 transition hover:bg-red-500/10 hover:text-red-500"
                                                            title={t('messenger.cancelAudio')}
                                                        >
                                                            <Trash2 className="h-4 w-4" />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={onSendAudio}
                                                            disabled={isSending}
                                                            className="shrink-0 rounded-xl bg-[var(--special-purple)] p-2.5 text-white transition disabled:opacity-50"
                                                            title={t('messenger.send')}
                                                        >
                                                            <Send className="h-4 w-4" />
                                                        </button>
                                                    </div>
                                                )}
                                                <button
                                                    type="button"
                                                    onClick={() => setShowAttachmentsMenu(!showAttachmentsMenu)}
                                                    className="shrink-0 rounded-xl p-2.5 text-gray-400 transition hover:bg-indigo-50 hover:text-indigo-500 dark:text-gray-500 dark:hover:bg-indigo-950/30"
                                                    title={t('messenger.addAttachment')}
                                                    aria-label={t('messenger.addAttachment')}
                                                    aria-expanded={showAttachmentsMenu}
                                                >
                                                    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"
                                                        fill="none" stroke="currentColor" stroke-width="1.8"
                                                        stroke-linecap="round" stroke-linejoin="round">
                                                        <path transform="translate(0.5 0) rotate(45 11.5 12)"
                                                            d="M16 7v9.5a4.5 4.5 0 0 1-9 0V6a3 3 0 0 1 6 0v10a1.5 1.5 0 0 1-3 0V8" />
                                                    </svg>
                                                </button>
                                                <input
                                                    type="text"
                                                    value={messageInput}
                                                    onChange={(e) => setMessageInput(e.target.value)}
                                                    disabled={isSending || isUploadingImage}
                                                    placeholder={t('messenger.typeMessage')}
                                                    aria-label={t('messenger.typeMessage')}
                                                    className="min-w-0 flex-1 rounded-2xl border border-gray-200/80 bg-white/75 px-4 py-3 text-sm text-gray-900 outline-none transition placeholder:text-gray-400 focus:border-[var(--special-purple)] focus:ring-4 focus:ring-[var(--special-purple)]/10 dark:border-white/10 dark:bg-gray-800/70 dark:text-gray-100 dark:placeholder:text-gray-500"
                                                />
                                                <button
                                                    type="submit"
                                                    dir='ltr'
                                                    disabled={isSending || isUploadingImage || !messageInput.trim()}
                                                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--special-purple)] text-white shadow-lg shadow-[var(--special-purple)]/25 transition hover:-translate-y-0.5 hover:shadow-xl hover:shadow-[var(--special-purple)]/30 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--special-purple)]/25 disabled:cursor-not-allowed disabled:opacity-50"
                                                    title={t('messenger.send')}
                                                    aria-label={t('messenger.send')}
                                                >
                                                    <Send className="h-4 w-4 " />
                                                </button>
                                            </form>
                                        </>
                                    )}
                                </div>
                            </div>
                        ) : (
                            <div className='mx-auto flex'>
                                <EmptyContent text={t('messenger.startTalk')} icon={<MessageCircle />} quote={t('quotes.quote')} author={t('quotes.author')} />
                            </div>
                        )
                    }
                </section>
            </main>
            {
                !isInsideChat && (
                    <div className='md:hidden'>
                        <MobileCellNavbar />
                    </div>
                )
            }
        </>
    );
};
