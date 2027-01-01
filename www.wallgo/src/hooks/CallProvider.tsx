import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import { Phone, PhoneOff } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from './AuthProvider';
import { useWebRTC } from './useWebRTC';
import { CallContext, type CallContextValue } from './useCall';
import useRingtone from './useRingtone';
import { api } from '../services/api';
import type { CallPeer, CallType, SignalMessage } from '../types';
import { IncomingCallModal } from '../pages/Messenger/IncomingCallModal';
import { ActiveCallModal } from '../pages/Messenger/ActiveCallModal';
import { t } from 'i18next';
import { crumblet } from 'crumblet';

export const CallProvider = ({ children }: { children: React.ReactNode }) => {
    const { user } = useAuth()!;
    const queryClient = useQueryClient();
    const location = useLocation();
    const navigate = useNavigate();
    const isMessengerRoute = location.pathname.startsWith('/messenger');
    const currentUser = useMemo<CallPeer>(() => user
        ? { id: user.id, name: user.name, avatar: user.avatar_url }
        : { id: 0, name: 'User' }, [user]);

    const sendSignal = useCallback(async (targetUserId: number | string, signal: SignalMessage) => {
        const socketId = window.Echo?.socketId();
        await api.post('/calls/signal', {
            to_user_id: targetUserId,
            signal,
        }, {
            withCredentials: true,
            withXSRFToken: true,
            ...(socketId ? { headers: { 'X-Socket-ID': socketId } } : {}),
        });
    }, []);

    const {
        callState,
        callType,
        activePeer,
        isMuted,
        isCameraOff,
        callDuration,
        error,
        mediaWarning,
        localVideoRef,
        remoteVideoRef,
        remoteAudioRef,
        startCall: startWebRTCCall,
        acceptCall: acceptWebRTCCall,
        rejectCall,
        endCall,
        toggleMute,
        toggleCamera,
        handleIncomingSignal,
    } = useWebRTC({ currentUser, onSendSignal: sendSignal });
    const ringbackUnlock = useRingtone({
        active: callState === 'calling',
        src: '/sounds/ringback.mp3',
    });
    const ringtoneUnlock = useRingtone({
        active: callState === 'ringing',
        src: '/sounds/ringtone.mp3',
    });
    const incomingSignalRef = useRef<typeof handleIncomingSignal | null>(null);

    useEffect(() => {
        incomingSignalRef.current = handleIncomingSignal;
    }, [handleIncomingSignal]);

    const unlockSounds = useCallback(() => {
        ringbackUnlock();
        ringtoneUnlock();
    }, [ringbackUnlock, ringtoneUnlock]);

    useEffect(() => {
        document.addEventListener('pointerdown', unlockSounds, { once: true, capture: true });
        document.addEventListener('keydown', unlockSounds, { once: true, capture: true });
        return () => {
            document.removeEventListener('pointerdown', unlockSounds, true);
            document.removeEventListener('keydown', unlockSounds, true);
        };
    }, [unlockSounds]);

    useEffect(() => {
        if (!user?.id || !window.Echo) return;

        const channelName = `user.${user.id}`;
        const channel = window.Echo.private(channelName);
        const handleSignal = (event: { senderId: number | string; signal: SignalMessage }) => {
            if (!event?.signal || String(event.senderId) === String(user.id)) return;
            const processSignal = incomingSignalRef.current;
            if (!processSignal) return;
            void processSignal(event.senderId, event.signal).catch((error: unknown) => {
                console.error('Failed to process call signal:', error);
            });
        };
        const handleMessageSent = () => {
            void queryClient.invalidateQueries({ queryKey: ['messages_count', user.id] });
        };

        channel.listen('.call.signal', handleSignal);
        channel.listen('.message.sent', handleMessageSent);

        return () => {
            channel.stopListening('.call.signal', handleSignal);
            channel.stopListening('.message.sent', handleMessageSent);
            window.Echo.leave(channelName);
        };
    }, [queryClient, user?.id]);

    useEffect(() => {
        if (error && callState === 'idle') {
            crumblet.error(error);
        }
    }, [callState, error]);

    const startCall = useCallback((peer: CallPeer, type: CallType) => {
        unlockSounds();
        void startWebRTCCall(peer, type);
    }, [startWebRTCCall, unlockSounds]);

    const acceptCall = useCallback(() => {
        unlockSounds();
        if (!isMessengerRoute && activePeer) {
            navigate(`/messenger/${activePeer.id}`);
        }
        void acceptWebRTCCall();
    }, [acceptWebRTCCall, activePeer, isMessengerRoute, navigate, unlockSounds]);

    const contextValue: CallContextValue = {
        callState,
        callType,
        activePeer,
        isMuted,
        isCameraOff,
        callDuration,
        error,
        mediaWarning,
        localVideoRef,
        remoteVideoRef,
        remoteAudioRef,
        rejectCall,
        endCall,
        toggleMute,
        toggleCamera,
        handleIncomingSignal,
        startCall,
        acceptCall,
    };

    const compactCall = !isMessengerRoute && activePeer;

    return (
        <CallContext.Provider value={contextValue}>
            {children}
            {callState === 'ringing' && activePeer && isMessengerRoute && (
                <IncomingCallModal
                    peer={activePeer}
                    callType={callType}
                    onAccept={acceptCall}
                    onReject={rejectCall}
                />
            )}
            {['calling', 'connecting', 'connected'].includes(callState) && activePeer && (
                <div className={isMessengerRoute ? 'block' : 'hidden'}>
                    <ActiveCallModal
                        peer={activePeer}
                        callType={callType}
                        callState={callState}
                        duration={callDuration}
                        isMuted={isMuted}
                        isCameraOff={isCameraOff}
                        error={error}
                        warning={mediaWarning}
                        localVideoRef={localVideoRef}
                        remoteVideoRef={remoteVideoRef}
                        onToggleMute={toggleMute}
                        onToggleCamera={toggleCamera}
                        onEndCall={endCall}
                    />
                </div>
            )}
            {compactCall && activePeer && callState === 'ringing' && (
                <section
                    role="dialog"
                    aria-label={t('calls.incomingVoiceCall')}
                    className="fixed bottom-24 end-4 z-[60] w-[min(22rem,calc(100vw-2rem))] rounded-2xl border border-slate-700 bg-slate-900 p-4 text-white shadow-2xl"
                >
                    <div className="flex items-center gap-3">
                        <img src={activePeer.avatar || '/icons/avatar1.svg'} alt="" className="h-12 w-12 rounded-full object-cover" />
                        <div className="min-w-0 flex-1">
                            <p className="truncate font-semibold">{activePeer.name}</p>
                            <p className="text-sm text-slate-300">
                                {callType === 'video' ? t('calls.incomingVideoCall') : t('calls.incomingVoiceCall')}
                            </p>
                        </div>
                        <button type="button" onClick={rejectCall} aria-label={t('calls.reject')} className="flex h-10 w-10 items-center justify-center rounded-full bg-rose-600 hover:bg-rose-500">
                            <PhoneOff className="h-5 w-5" />
                        </button>
                        <button type="button" onClick={acceptCall} aria-label={t('calls.accept')} className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-600 hover:bg-emerald-500">
                            <Phone className="h-5 w-5" />
                        </button>
                    </div>
                </section>
            )}
            {compactCall && activePeer && ['calling', 'connecting', 'connected'].includes(callState) && (
                <section className="fixed bottom-24 end-4 z-[60] flex items-center gap-3 rounded-2xl border border-slate-700 bg-slate-900 px-4 py-3 text-white shadow-2xl">
                    <img src={activePeer.avatar || '/icons/avatar1.svg'} alt="" className="h-10 w-10 rounded-full object-cover" />
                    <div>
                        <p className="max-w-40 truncate text-sm font-semibold">{activePeer.name}</p>
                        <p className="text-xs text-slate-300">
                            {callState === 'connected'
                                ? `${Math.floor(callDuration / 60).toString().padStart(2, '0')}:${(callDuration % 60).toString().padStart(2, '0')}`
                                : t(callState === 'calling' ? 'calls.calling' : 'calls.connecting')}
                        </p>
                    </div>
                    <button type="button" onClick={endCall} aria-label={t('calls.endCall')} className="flex h-10 w-10 items-center justify-center rounded-full bg-rose-600 hover:bg-rose-500">
                        <PhoneOff className="h-5 w-5" />
                    </button>
                </section>
            )}
            <audio ref={remoteAudioRef} autoPlay playsInline />
        </CallContext.Provider>
    );
};
