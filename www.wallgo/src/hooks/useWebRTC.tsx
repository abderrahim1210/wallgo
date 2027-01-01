import { useCallback, useEffect, useRef, useState } from 'react';
import type { CallPeer, CallState, CallType, SignalMessage } from '../types';
import { t } from 'i18next';
import type { Call } from '../types';

import { api, isAxiosError } from '../services/api';
import type { ChatMessage } from '../pages/Messenger/MessageBubble';
import { useQueryClient } from '@tanstack/react-query';

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

function normalizeSessionDescription(
  description: RTCSessionDescriptionInit
): RTCSessionDescriptionInit {
  if (
    !description.sdp ||
    (description.type !== 'offer' && description.type !== 'answer')
  ) {
    throw new Error('Invalid WebRTC session description');
  }

  const sdp = description.sdp
    .replace(/\r\n|\r|\n/g, '\r\n')
    .replace(/(?:\r\n)+$/, '');

  return { type: description.type, sdp: `${sdp}\r\n` };
}

function getCallSetupErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof DOMException) {
    if (error.name === 'NotReadableError') return t('calls.deviceInUse');
    if (error.name === 'NotFoundError') return t('calls.deviceUnavailable');
    if (error.name === 'NotAllowedError' || error.name === 'SecurityError') {
      return t('calls.errorAccess');
    }
  }

  return fallback;
}

interface UseWebRTCOptions {
  currentUser: CallPeer;
  onSendSignal: (targetUserId: number | string, payload: SignalMessage) => void | Promise<void>;
}

export function useWebRTC({ currentUser, onSendSignal }: UseWebRTCOptions) {
  const [callState, setCallState] = useState<CallState>('idle');
  const [callType, setCallType] = useState<CallType>('audio');
  const [activePeer, setActivePeer] = useState<CallPeer | null>(null);
  const [callId, setCallId] = useState<string | null>(null);
  const conversationIdRef = useRef<number | null>(null);

  const [isMuted, setIsMuted] = useState(false);
  const [isCameraOff, setIsCameraOff] = useState(false);
  const [callDuration, setCallDuration] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [mediaWarning, setMediaWarning] = useState<string | null>(null);

  const callStateRef = useRef<CallState>('idle');
  const callIdRef = useRef<string | null>(null);
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const pcCallIdRef = useRef<string | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteStreamRef = useRef<MediaStream | null>(null);
  const pendingCandidatesRef = useRef<Array<{ callId: string; candidate: RTCIceCandidateInit }>>([]);
  const timerRef = useRef<number | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);
  const audioPlaybackAttemptRef = useRef(0);
  const audioPlaybackPendingRef = useRef(false);
  const ringTimeoutRef = useRef<number | null>(null);
  const acceptInProgressRef = useRef(false);


  const queryClient = useQueryClient();

  const updateCallState = useCallback((state: CallState) => {
    callStateRef.current = state;
    setCallState(state);
  }, []);

  const updateCallId = useCallback((id: string | null) => {
    callIdRef.current = id;
    setCallId(id);
  }, []);

  const updateCallMessageStatus = useCallback((
    targetConversationId: number | string,
    targetCallId: string,
    updates: Partial<Pick<Call, 'status' | 'duration' | 'ended_at'>>
  ) => {
    queryClient.setQueryData<ChatMessage[]>(
      [`messages-${targetConversationId}`],
      (current) => current?.map((message) =>
        message.call && String(message.call.id) === targetCallId
          ? { ...message, call: { ...message.call, ...updates } }
          : message
      )
    );
  }, [queryClient]);

  const stopTimer = useCallback(() => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const clearRingTimeout = useCallback(() => {
    if (ringTimeoutRef.current !== null) {
      window.clearTimeout(ringTimeoutRef.current);
      ringTimeoutRef.current = null;
    }
  }, []);

  const startTimer = useCallback(() => {
    stopTimer();
    setCallDuration(0);
    timerRef.current = window.setInterval(() => {
      setCallDuration((prev) => prev + 1);
    }, 1000);
  }, [stopTimer]);

  const cleanupCall = useCallback(() => {
    stopTimer();
    clearRingTimeout();
    acceptInProgressRef.current = false;
    if (localVideoRef.current) localVideoRef.current.srcObject = null;
    if (remoteVideoRef.current) remoteVideoRef.current.srcObject = null;
    audioPlaybackAttemptRef.current += 1;
    audioPlaybackPendingRef.current = false;
    if (remoteAudioRef.current) {
      remoteAudioRef.current.pause();
      remoteAudioRef.current.srcObject = null;
    }

    if (pcRef.current) {
      pcRef.current.ontrack = null;
      pcRef.current.onicecandidate = null;
      pcRef.current.onconnectionstatechange = null;
      pcRef.current.oniceconnectionstatechange = null;
      pcRef.current.close();
      pcRef.current = null;
      pcCallIdRef.current = null;
    }

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => track.stop());
      localStreamRef.current = null;
    }

    remoteStreamRef.current?.getTracks().forEach((track) => {
      track.onunmute = null;
      track.stop();
    });
    remoteStreamRef.current = null;
    pendingCandidatesRef.current = [];

    setIsMuted(false);
    setIsCameraOff(false);
    setCallDuration(0);
    setMediaWarning(null);
    updateCallId(null);
    conversationIdRef.current = null;
    setActivePeer(null);
    updateCallState('idle');
  }, [clearRingTimeout, stopTimer, updateCallId, updateCallState]);

  const getMediaStream = useCallback(async (type: CallType) => {
    if (pcRef.current) {
      throw new Error('Cannot replace media while a peer connection is active');
    }

    const previousStream = localStreamRef.current;
    if (previousStream) {
      previousStream.getTracks().forEach((track) => track.stop());
      localStreamRef.current = null;
    }
    if (localVideoRef.current) localVideoRef.current.srcObject = null;

    setMediaWarning(null);
    const audioStream = await navigator.mediaDevices.getUserMedia({
      audio: true,
      video: false,
    });
    const audioTracks = audioStream.getAudioTracks().filter((track) => track.readyState === 'live');
    if (audioTracks.length === 0) {
      audioStream.getTracks().forEach((track) => track.stop());
      throw new Error('No live microphone track is available');
    }
    localStreamRef.current = audioStream;

    const stream = audioStream;
    let usingAudioFallback = false;
    if (type === 'video') {
      try {
        const cameraStream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: 'user' },
        });
        const videoTracks = cameraStream.getVideoTracks().filter((track) => track.readyState === 'live');
        if (videoTracks.length > 0) {
          videoTracks.forEach((track) => stream.addTrack(track));
        } else {
          cameraStream.getTracks().forEach((track) => track.stop());
          usingAudioFallback = true;
        }
      } catch {
        usingAudioFallback = true;
      }
    }

    audioTracks.forEach((track) => {
      track.enabled = true;
    });
    localStreamRef.current = stream;
    stream.getVideoTracks().forEach((track) => {
      track.enabled = track.readyState === 'live';
    });
    setIsCameraOff(type === 'audio' || usingAudioFallback);
    if (usingAudioFallback) setMediaWarning(t('calls.cameraUnavailable'));

    if (localVideoRef.current) {
      localVideoRef.current.srcObject = stream;
    }
    return stream;
  }, []);

  const playRemoteAudio = useCallback(() => {
    const audio = remoteAudioRef.current;
    const stream = remoteStreamRef.current;
    const hasUnmutedAudioTrack = stream?.getAudioTracks().some(
      (track) => track.readyState === 'live' && !track.muted
    );
    if (!audio || !stream || !hasUnmutedAudioTrack) return;

    if (audio.srcObject !== stream) {
      audioPlaybackAttemptRef.current += 1;
      audioPlaybackPendingRef.current = false;
      audio.pause();
      audio.srcObject = stream;
    }
    if (!audio.paused || audioPlaybackPendingRef.current) return;

    const attempt = ++audioPlaybackAttemptRef.current;
    audioPlaybackPendingRef.current = true;
    void audio.play().catch((playbackError: unknown) => {
      if (attempt !== audioPlaybackAttemptRef.current) return;
      if (playbackError instanceof DOMException && playbackError.name === 'AbortError') return;
      console.error('Remote audio playback failed:', playbackError);
    }).finally(() => {
      if (attempt === audioPlaybackAttemptRef.current) {
        audioPlaybackPendingRef.current = false;
      }
    });
  }, []);

  const createPeerConnection = useCallback(
    (targetUserId: number | string, currentCallId: string) => {
      if (pcRef.current) {
        if (pcCallIdRef.current === currentCallId) return pcRef.current;
        throw new Error('A different call already has an active peer connection');
      }

      const pc = new RTCPeerConnection(RTC_CONFIG);
      const remoteStream = new MediaStream();
      remoteStreamRef.current = remoteStream;
      pcRef.current = pc;
      pcCallIdRef.current = currentCallId;

      if (remoteVideoRef.current) {
        remoteVideoRef.current.srcObject = remoteStream;
      }

      const localStream = localStreamRef.current;
      if (localStream) {
        localStream.getTracks().forEach((track) => {
          if (track.readyState === 'live') {
            pc.addTrack(track, localStream);
          }
        });
      }

      pc.ontrack = (event) => {
        if (pcRef.current !== pc || event.track.readyState !== 'live') return;
        if (!remoteStream.getTracks().some((track) => track.id === event.track.id)) {
          remoteStream.addTrack(event.track);
        }
        if (remoteVideoRef.current && remoteVideoRef.current.srcObject !== remoteStream) {
          remoteVideoRef.current.srcObject = remoteStream;
        }

        if (event.track.kind === 'audio') {
          event.track.onunmute = playRemoteAudio;
          playRemoteAudio();
        }
      };

      pc.onicecandidate = (event) => {
        if (event.candidate && pcRef.current === pc) {
          void Promise.resolve(onSendSignal(targetUserId, {
            type: 'ice-candidate',
            callId: currentCallId,
            candidate: event.candidate.toJSON(),
          })).catch((err: unknown) => {
            console.error('Failed to send ICE candidate:', err);
          });
        }
      };

      pc.onconnectionstatechange = () => {
        if (pcRef.current !== pc) return;
        if (pc.connectionState === 'connected') {
          clearRingTimeout();
          if (callStateRef.current !== 'connected') {
            updateCallState('connected');
            startTimer();
          }
        } else if (
          pc.connectionState === 'failed' ||
          pc.connectionState === 'closed'
        ) {
          cleanupCall();
        }
      };

      pc.oniceconnectionstatechange = () => {
        if (pcRef.current !== pc) return;
        if (pc.iceConnectionState === 'failed' || pc.iceConnectionState === 'closed') {
          cleanupCall();
        }
      };

      return pc;
    },
    [cleanupCall, clearRingTimeout, onSendSignal, playRemoteAudio, startTimer, updateCallState]
  );

  const finishCall = useCallback(async (
    status: 'completed' | 'cancelled',
    duration: number,
    callIdOverride?: string,
    conversationIdOverride?: number,
    peerOverride?: CallPeer
  ) => {
    clearRingTimeout();
    const targetCallId = callIdOverride ?? callIdRef.current ?? callId;
    const targetConversationId = conversationIdOverride ?? conversationIdRef.current;
    const targetPeer = peerOverride ?? activePeer;
    const finalDuration = status === 'completed' ? duration : 0;
    const endedAt = new Date().toISOString();
    if (targetCallId && targetConversationId !== null) {
      updateCallMessageStatus(targetConversationId, targetCallId, {
        status,
        duration: finalDuration,
        ended_at: endedAt,
      });
    }
    if (targetPeer && targetCallId) {
      void Promise.resolve(onSendSignal(targetPeer.id, {
        type: 'call-end',
        callId: targetCallId,
        status,
        duration: finalDuration,
        endedAt,
      })).catch((err: unknown) => {
        console.error('Failed to send call-end signal:', err);
      });
    }
    try {
      if (targetCallId) {
        const response = await api.patch(`/calls/end`, {
          call_id: targetCallId,
          status,
          duration: finalDuration,
        }, { withCredentials: true, withXSRFToken: true });
        if (targetConversationId !== null && response.data?.call) {
          updateCallMessageStatus(targetConversationId, targetCallId, {
            status: response.data.call.status,
            duration: response.data.call.duration,
            ended_at: response.data.call.ended_at,
          });
        }
      }
    } catch (err) {
      console.error('Failed to end call:', err);
    } finally {
      cleanupCall();
    }
  }, [
    activePeer,
    callId,
    cleanupCall,
    clearRingTimeout,
    onSendSignal,
    updateCallMessageStatus,
  ]);

  const startCall = useCallback(
    async (peer: CallPeer, type: CallType) => {
      if (callStateRef.current !== 'idle') return;
      let createdCallId: string | null = null;
      let createdConversationId: number | null = null;
      updateCallState('calling');
      setActivePeer(peer);
      setCallType(type);
      try {
        setError(null);
        setMediaWarning(null);
        await getMediaStream(type);
        const res = await api.post(`/messages/send`, {
          receiver_id: peer.id,
          type,
          status: 'ringing',
          started_at: new Date().toISOString(),
        }, { withCredentials: true, withXSRFToken: true });
        const rawCallId = res?.data?.call?.id;
        const newConversationId = res?.data?.call?.conversation_id;
        if (rawCallId == null || newConversationId == null || !res?.data?.message) {
          throw new Error('The server did not return the call message and identity');
        }
        const newCallId = String(rawCallId);
        createdCallId = newCallId;
        createdConversationId = Number(newConversationId);
        updateCallId(newCallId);
        conversationIdRef.current = createdConversationId;
        createPeerConnection(peer.id, newCallId);

        await onSendSignal(peer.id, {
          type: 'call-invite',
          callId: newCallId,
          conversationId: Number(newConversationId),
          callType: type,
          from: currentUser,
        });

        clearRingTimeout();
        ringTimeoutRef.current = window.setTimeout(async () => {
          ringTimeoutRef.current = null;
          if (callIdRef.current !== newCallId || callStateRef.current !== 'calling') return;

          const timeoutConversationId = conversationIdRef.current ?? Number(newConversationId);
          const endedAt = new Date().toISOString();
          updateCallMessageStatus(timeoutConversationId, newCallId, {
            status: 'missed',
            duration: 0,
            ended_at: endedAt,
          });
          void Promise.resolve(onSendSignal(peer.id, {
            type: 'call-missed',
            callId: newCallId,
          })).catch((err: unknown) => {
            console.error('Failed to send missed-call signal:', err);
          });

          try {
            const response = await api.patch(
              `/calls/missed`,
              { call_id: newCallId },
              { withCredentials: true, withXSRFToken: true }
            );
            if (response.data?.call) {
              updateCallMessageStatus(timeoutConversationId, newCallId, {
                status: response.data.call.status,
                duration: response.data.call.duration,
                ended_at: response.data.call.ended_at,
              });
            }
          } catch (err) {
            console.error('Failed to mark call as missed:', err);
          } finally {
            cleanupCall();
          }
        }, 30000);

      } catch (err) {
        console.error(err);
        if (createdCallId) {
          await finishCall(
            'cancelled',
            0,
            createdCallId,
            createdConversationId ?? undefined,
            peer
          );
        } else {
          cleanupCall();
        }
        if (isAxiosError(err)) {
          setError(err.response?.status === 409
            ? t('calls.busy')
            : t('calls.errorServer'));
        } else {
          setError(getCallSetupErrorMessage(err, t('calls.errorStart')));
        }
      }
    },
    [
      cleanupCall,
      clearRingTimeout,
      createPeerConnection,
      currentUser,
      finishCall,
      getMediaStream,
      onSendSignal,
      updateCallId,
      updateCallMessageStatus,
      updateCallState,
    ]
  );

  const acceptCall = useCallback(async () => {
    if (!activePeer || !callId || acceptInProgressRef.current) return;
    acceptInProgressRef.current = true;
    clearRingTimeout();

    try {
      setError(null);
      setMediaWarning(null);
      updateCallState('connecting');
      await api.patch(`/calls/accept`, {
        call_id: callId
      }, { withCredentials: true, withXSRFToken: true });

      await onSendSignal(activePeer.id, {
        type: 'call-accept',
        callId,
        callType,
      });

      await getMediaStream(callType);
      const pc = createPeerConnection(activePeer.id, callId);
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      const localDescription = pc.localDescription;
      if (!localDescription) throw new Error('Local offer was not set');

      await onSendSignal(activePeer.id, {
        type: 'webrtc-offer',
        callId,
        sdp: normalizeSessionDescription(localDescription),
      });
    } catch (err) {
      console.error(err);
      const errorMessage = getCallSetupErrorMessage(err, t('calls.errorAccess'));
      if (callIdRef.current) {
        await finishCall('cancelled', 0);
      } else {
        cleanupCall();
      }
      setError(errorMessage);
    } finally {
      acceptInProgressRef.current = false;
    }
  }, [
    activePeer,
    callId,
    callType,
    clearRingTimeout,
    cleanupCall,
    createPeerConnection,
    finishCall,
    getMediaStream,
    onSendSignal,
    updateCallState,
  ]);

  const rejectCall = useCallback(async () => {
    clearRingTimeout();
    const targetCallId = callIdRef.current ?? callId;
    const targetConversationId = conversationIdRef.current;
    const endedAt = new Date().toISOString();
    if (targetCallId && targetConversationId !== null) {
      updateCallMessageStatus(targetConversationId, targetCallId, {
        status: 'rejected',
        duration: 0,
        ended_at: endedAt,
      });
    }
    if (activePeer && targetCallId) {
      void Promise.resolve(onSendSignal(activePeer.id, {
        type: 'call-reject',
        callId: targetCallId,
      })).catch((err: unknown) => {
        console.error('Failed to send call-reject signal:', err);
      });
    }
    try {
      if (targetCallId) {
        const response = await api.patch(`/calls/reject`, {
          call_id: targetCallId
        }, { withCredentials: true, withXSRFToken: true });
        if (targetConversationId !== null && response.data?.call) {
          updateCallMessageStatus(targetConversationId, targetCallId, {
            status: response.data.call.status,
            duration: response.data.call.duration,
            ended_at: response.data.call.ended_at,
          });
        }
      }
    } catch (err) {
      console.error('Failed to reject call:', err);
    } finally {
      cleanupCall();
    }
  }, [activePeer, callId, clearRingTimeout, cleanupCall, onSendSignal, updateCallMessageStatus]);

  const endCall = useCallback(async () => {
    const status = callStateRef.current === 'connected' ? 'completed' : 'cancelled';
    const duration = status === 'completed' ? callDuration : 0;
    await finishCall(status, duration);
  }, [callDuration, finishCall]);

  const toggleMute = useCallback(() => {
    if (!localStreamRef.current) return;
    const nextMuted = !isMuted;
    localStreamRef.current.getAudioTracks().forEach((track) => {
      track.enabled = !nextMuted;
    });
    setIsMuted(nextMuted);
  }, [isMuted]);

  const toggleCamera = useCallback(() => {
    if (!localStreamRef.current) return;
    const videoTracks = localStreamRef.current.getVideoTracks();
    if (videoTracks.length === 0) {
      setMediaWarning(t('calls.cameraUnavailable'));
      return;
    }

    const nextOff = !isCameraOff;
    videoTracks.forEach((track) => {
      track.enabled = !nextOff;
    });
    setIsCameraOff(nextOff);
  }, [isCameraOff]);

  const addPendingCandidates = useCallback(async (pc: RTCPeerConnection, activeCallId: string) => {
    const pending = pendingCandidatesRef.current;
    const candidates = pending.filter((item) => item.callId === activeCallId);
    pendingCandidatesRef.current = pending.filter((item) => item.callId !== activeCallId);

    for (const { candidate } of candidates) {
      await pc.addIceCandidate(new RTCIceCandidate(candidate));
    }
  }, []);

  const handleIncomingSignal = useCallback(
    async (senderId: number | string, signal: SignalMessage) => {
      switch (signal.type) {
        case 'call-invite':
          if (callStateRef.current !== 'idle') {
            void Promise.resolve(onSendSignal(senderId, {
              type: 'call-busy',
              callId: signal.callId,
            })).catch((err: unknown) => {
              console.error('Failed to send busy-call signal:', err);
            });
            void api.patch('/calls/reject', { call_id: signal.callId }, {
              withCredentials: true,
              withXSRFToken: true,
            }).catch((err: unknown) => {
              console.error('Failed to reject a call while busy:', err);
            });
            return;
          }
          updateCallId(signal.callId);
          conversationIdRef.current = signal.conversationId;
          setActivePeer(signal.from);
          setCallType(signal.callType);
          updateCallState('ringing');
          break;

        case 'call-accept':
          if (callIdRef.current === signal.callId) {
            clearRingTimeout();
            if (signal.callType) setCallType(signal.callType);
            updateCallState('connecting');
          }
          break;

        case 'call-reject':
        case 'call-end':
        case 'call-missed':
          if (callIdRef.current === signal.callId) {
            const activeConversationId = conversationIdRef.current;
            if (activeConversationId !== null) {
              let status: Call['status'];
              if (signal.type === 'call-reject') {
                status = 'rejected';
              } else if (signal.type === 'call-missed') {
                status = 'missed';
              } else {
                status = signal.status
                  ?? (callStateRef.current === 'connected' ? 'completed' : 'cancelled');
              }
              updateCallMessageStatus(activeConversationId, signal.callId, {
                status,
                duration: status === 'completed' && signal.type === 'call-end'
                  ? signal.duration ?? callDuration
                  : 0,
                ended_at: signal.type === 'call-end'
                  ? signal.endedAt ?? new Date().toISOString()
                  : new Date().toISOString(),
              });
            }
            cleanupCall();
          }
          break;

        case 'call-busy':
          if (callIdRef.current === signal.callId) {
            setError(t('calls.busy'));
            await finishCall('cancelled', 0);
          }
          break;

        case 'webrtc-offer': {
          if (callIdRef.current !== signal.callId) return;
          clearRingTimeout();
          updateCallState('connecting');
          const pc = pcRef.current;
          if (!pc || pcCallIdRef.current !== signal.callId) return;
          if (pc.signalingState !== 'stable') return;
          await pc.setRemoteDescription(normalizeSessionDescription(signal.sdp));
          await addPendingCandidates(pc, signal.callId);

          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          const localDescription = pc.localDescription;
          if (!localDescription) throw new Error('Local answer was not set');

          await onSendSignal(senderId, {
            type: 'webrtc-answer',
            callId: signal.callId,
            sdp: normalizeSessionDescription(localDescription),
          });
          break;
        }

        case 'webrtc-answer': {
          if (callIdRef.current !== signal.callId) return;
          const pc = pcRef.current;
          if (!pc || pc.signalingState !== 'have-local-offer') return;
          await pc.setRemoteDescription(normalizeSessionDescription(signal.sdp));
          await addPendingCandidates(pc, signal.callId);
          break;
        }

        case 'ice-candidate': {
          if (callIdRef.current !== signal.callId) return;
          const pc = pcRef.current;
          if (pc && pc.remoteDescription) {
            await pc.addIceCandidate(new RTCIceCandidate(signal.candidate));
          } else {
            pendingCandidatesRef.current.push({
              callId: signal.callId,
              candidate: signal.candidate,
            });
          }
          break;
        }
      }
    },
    [
      addPendingCandidates,
      cleanupCall,
      clearRingTimeout,
      callDuration,
      finishCall,
      onSendSignal,
      updateCallId,
      updateCallMessageStatus,
      updateCallState,
    ]
  );

  useEffect(() => {
    if (localVideoRef.current && localStreamRef.current) {
      localVideoRef.current.srcObject = localStreamRef.current;
    }
    if (remoteVideoRef.current && remoteStreamRef.current) {
      remoteVideoRef.current.srcObject = remoteStreamRef.current;
    }
    playRemoteAudio();
  }, [callState, callType, playRemoteAudio]);

  useEffect(() => {
    if (callState !== 'connected' || !callId) return;

    const activeCallId = callId;
    const sendHeartbeat = async () => {
      if (
        callIdRef.current !== activeCallId ||
        pcRef.current?.connectionState !== 'connected'
      ) {
        return;
      }

      try {
        await api.patch('/calls/heartbeat', {
          call_id: activeCallId,
        }, { withCredentials: true, withXSRFToken: true });
      } catch (heartbeatError) {
        if (isAxiosError(heartbeatError) && heartbeatError.response?.status === 409) {
          setError(t('calls.callExpired'));
          cleanupCall();
          return;
        }

        console.warn('Call heartbeat failed:', heartbeatError);
      }
    };

    void sendHeartbeat();
    const heartbeatInterval = window.setInterval(() => {
      void sendHeartbeat();
    }, 15000);

    return () => window.clearInterval(heartbeatInterval);
  }, [callId, callState, cleanupCall]);

  useEffect(() => {
    return () => cleanupCall();
  }, [cleanupCall]);

  return {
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
    startCall,
    acceptCall,
    rejectCall,
    endCall,
    toggleMute,
    toggleCamera,
    handleIncomingSignal,
  };
}