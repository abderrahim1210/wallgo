import { useCallback, useEffect, useRef, useState } from 'react'
import type { UserConversationTypingParams } from '../types'
import { api } from '../services/api';

export const useConversationTyping = ({ echo, conversationId, currentUserId, messageInput, isSending, isRecording = false }: UserConversationTypingParams) => {
    const [peerTypingConversationId, setPeerTypingConversationId] = useState<number | null>(null);
    const [peerRecordingConversationId, setPeerRecordingConversationId] = useState<number | null>(null);

    const lastSentRef = useRef<number>(0);
    const activeTypingRef = useRef<boolean>(false);
    const stopTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const hidePeerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const postActivity = useCallback((isTyping: boolean, recording: boolean) => {
        if (!conversationId) return;
        void api.post(`/conversations/${conversationId}/typing`, {
            is_typing: isTyping,
            is_recording: recording,
        })
            .catch((error: unknown) => console.error('Failed to update typing status', error));
    }, [conversationId]);

    const stopOwnTyping = useCallback(() => {
        if (stopTimerRef.current) {
            clearTimeout(stopTimerRef.current);
            stopTimerRef.current = null;
        }

        if (activeTypingRef.current) {
            activeTypingRef.current = false;
            postActivity(false, isRecording);
        }
    }, [isRecording, postActivity]);

    useEffect(() => {
        if (!conversationId) return;

        const trimmed = messageInput.trim();
        if (!trimmed || isSending || isRecording) {
            stopOwnTyping();
            return;
        }

        const now = Date.now();
        if (!activeTypingRef.current || now - lastSentRef.current >= 800) {
            lastSentRef.current = now;
            activeTypingRef.current = true;
            postActivity(true, false);
        }

        if (stopTimerRef.current) {
            clearTimeout(stopTimerRef.current);
        }

        stopTimerRef.current = setTimeout(() => {
            stopOwnTyping();
        }, 1500);

        return () => {
            if (stopTimerRef.current) {
                clearTimeout(stopTimerRef.current);
            }
        };
    }, [conversationId, messageInput, isSending, isRecording, postActivity, stopOwnTyping]);

    useEffect(() => {
        if (!conversationId || !isRecording) return;

        const broadcastRecording = () => postActivity(false, true);
        broadcastRecording();
        const interval = setInterval(broadcastRecording, 1500);

        return () => {
            clearInterval(interval);
            postActivity(false, false);
        };
    }, [conversationId, isRecording, postActivity]);

    useEffect(() => {
        if (!echo || !conversationId) return;

        const channel = echo.private(`conversation.${conversationId}`);

        const handleTyping = (e: {
            user_id?: number | string;
            is_typing: boolean;
            is_recording?: boolean;
        }) => {
            if (currentUserId !== undefined && String(e.user_id) === String(currentUserId)) {
                return;
            }

            const isPeerRecording = e.is_recording === true;
            const isPeerTyping = e.is_typing && !isPeerRecording;

            if (hidePeerTimerRef.current) {
                clearTimeout(hidePeerTimerRef.current);
                hidePeerTimerRef.current = null;
            }

            setPeerTypingConversationId(isPeerTyping ? conversationId : null);
            setPeerRecordingConversationId(isPeerRecording ? conversationId : null);

            if (isPeerTyping || isPeerRecording) {
                hidePeerTimerRef.current = setTimeout(() => {
                    setPeerTypingConversationId(null);
                    setPeerRecordingConversationId(null);
                    hidePeerTimerRef.current = null;
                }, 2500);
            }
        }

        channel.listen('.user.typing', handleTyping);

        return () => {
            stopOwnTyping();
            setPeerTypingConversationId(null);
            setPeerRecordingConversationId(null);
            if (hidePeerTimerRef.current) {
                clearTimeout(hidePeerTimerRef.current);
                hidePeerTimerRef.current = null;
            }

            channel.stopListening('.user.typing', handleTyping);
        };
    }, [echo, conversationId, currentUserId, stopOwnTyping]);
    return {
        isPerringTyping: peerTypingConversationId === conversationId,
        isPeerRecording: peerRecordingConversationId === conversationId,
    };
}
