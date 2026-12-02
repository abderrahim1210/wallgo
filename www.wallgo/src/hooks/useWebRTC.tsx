import { useCallback, useEffect, useRef, useState } from 'react';
import type { CallPeer, CallState, CallType, SignalMessage } from '../types';
import { t } from 'i18next';
import type { Call } from '../types';
import axios from 'axios';
import { api_url } from '../services/api';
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
<<<<<<< HEAD
  const ringTimeoutRef = useRef<number | null>(null);
  const acceptInProgressRef = useRef(false);

  const queryClient = useQueryClient();
=======
  const callStateRef = useRef<CallState>('idle');
  const callIdRef = useRef<string | null>(null);
>>>>>>> main

  const updateCallState = useCallback((state: CallState) => {
    callStateRef.current = state;
    setCallState(state);
  }, []);

  const updateCallId = useCallback((id: string | null) => {
    callIdRef.current = id;
    setCallId(id);
  }, []);
<<<<<<< HEAD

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
=======
>>>>>>> main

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
    if (remoteAudioRef.current) remoteAudioRef.current.srcObject = null;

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

<<<<<<< HEAD
    remoteStreamRef.current?.getTracks().forEach((track) => {
      track.onunmute = null;
      track.stop();
    });
    remoteStreamRef.current = null;
=======
    if (remoteStreamRef.current) {
      remoteStreamRef.current.getTracks().forEach((track) => {
        track.onunmute = null;
        track.stop();
      });
      remoteStreamRef.current = null;
    }
>>>>>>> main
    pendingCandidatesRef.current = [];

    setIsMuted(false);
    setIsCameraOff(false);
    setCallDuration(0);
    updateCallId(null);
<<<<<<< HEAD
    conversationIdRef.current = null;
    setActivePeer(null);
    updateCallState('idle');
  }, [clearRingTimeout, stopTimer, updateCallId, updateCallState]);
=======
    setActivePeer(null);
    setConversationId(null);
    updateCallState('idle');
  }, [stopTimer, updateCallId, updateCallState]);
>>>>>>> main

  const getMediaStream = useCallback(async (type: CallType) => {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: true,
      video: type === 'video' ? { facingMode: 'user' } : false,
    });
    const audioTracks = stream.getAudioTracks().filter((track) => track.readyState === 'live');
    if (audioTracks.length === 0) {
      stream.getTracks().forEach((track) => track.stop());
      throw new Error('No live microphone track is available');
    }
    audioTracks.forEach((track) => {
      track.enabled = true;
    });
    localStreamRef.current = stream;
    setIsCameraOff(type === 'audio');

    if (localVideoRef.current) {
      localVideoRef.current.srcObject = stream;
    }
    return stream;
  }, []);

<<<<<<< HEAD
  const playRemoteAudio = useCallback(() => {
    const audio = remoteAudioRef.current;
    const stream = remoteStreamRef.current;
    const hasLiveAudioTrack = stream?.getAudioTracks().some((track) => track.readyState === 'live');
    if (!audio || !stream || !hasLiveAudioTrack) return;

=======
  const playRemoteAudio = useCallback((stream: MediaStream) => {
    const audio = remoteAudioRef.current;
    const hasPlayableAudio = stream.getAudioTracks().some(
      (track) => track.readyState === 'live' && track.enabled
    );
    if (!audio || !hasPlayableAudio) return;
>>>>>>> main
    if (audio.srcObject !== stream) audio.srcObject = stream;
    void audio.play().catch((playbackError: unknown) => {
      console.error('Remote audio playback failed:', playbackError);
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
<<<<<<< HEAD
          event.track.onunmute = playRemoteAudio;
          playRemoteAudio();
=======
          event.track.onunmute = () => playRemoteAudio(remoteStream);
          playRemoteAudio(remoteStream);
>>>>>>> main
        }
      };

      pc.onicecandidate = (event) => {
        if (event.candidate && pcRef.current === pc) {
<<<<<<< HEAD
          void Promise.resolve(onSendSignal(targetUserId, {
=======
          onSendSignal(targetUserId, {
>>>>>>> main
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
<<<<<<< HEAD
        if (pc.connectionState === 'connected') {
          clearRingTimeout();
          if (callStateRef.current !== 'connected') {
            updateCallState('connected');
            startTimer();
          }
=======
        if (pc.connectionState === 'connected' && callStateRef.current !== 'connected') {
          updateCallState('connected');
          startTimer();
>>>>>>> main
        } else if (
          pc.connectionState === 'failed' ||
          pc.connectionState === 'closed'
        ) {
          cleanupCall();
        }
      };

      pc.oniceconnectionstatechange = () => {
        if (pcRef.current !== pc) return;
<<<<<<< HEAD
        if (pc.iceConnectionState === 'failed' || pc.iceConnectionState === 'closed') {
=======
        if (pc.iceConnectionState === 'failed') {
>>>>>>> main
          cleanupCall();
        }
      };

<<<<<<< HEAD
      return pc;
    },
    [cleanupCall, clearRingTimeout, onSendSignal, playRemoteAudio, startTimer, updateCallState]
  );

  const startCall = useCallback(
    async (peer: CallPeer, type: CallType) => {
=======
      pcRef.current = pc;
      return pc;
    },
    [cleanupCall, onSendSignal, playRemoteAudio, startTimer, updateCallState]
  );

  const startCall = useCallback(
    async (peer: CallPeer, type: CallType, currentConversationId: number) => {
>>>>>>> main
      if (callStateRef.current !== 'idle') return;
      updateCallState('calling');
      setActivePeer(peer);
      setCallType(type);
      try {
        setError(null);
        await getMediaStream(type);
<<<<<<< HEAD
        const res = await axios.post(`${api_url}/messages/send`, {
=======
        const res = await api.post('/messages/send', {
          conversation_id: currentConversationId,
>>>>>>> main
          receiver_id: peer.id,
          type,
          status: 'ringing',
          started_at: new Date().toISOString(),
        }, { withCredentials: true, withXSRFToken: true });
<<<<<<< HEAD
        const rawCallId = res?.data?.call?.id;
        const newConversationId = res?.data?.call?.conversation_id;
        if (rawCallId == null || newConversationId == null || !res?.data?.message) {
          throw new Error('The server did not return the call message and identity');
        }
        const newCallId = String(rawCallId);
        updateCallId(newCallId);
        conversationIdRef.current = Number(newConversationId);
=======
        const call = res?.data?.call;
        const newConversationId = Number(call?.conversation_id);
        if (
          call?.id == null ||
          !Number.isSafeInteger(newConversationId) ||
          newConversationId <= 0 ||
          newConversationId !== currentConversationId
        ) {
          throw new Error('The server did not return a valid call identity');
        }
        const newCallId = String(call.id);
        updateCallId(newCallId);
        setConversationId(newConversationId);

>>>>>>> main
        createPeerConnection(peer.id, newCallId);

        await onSendSignal(peer.id, {
          type: 'call-invite',
          callId: newCallId,
<<<<<<< HEAD
          conversationId: Number(newConversationId),
=======
          conversationId: newConversationId,
>>>>>>> main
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
            const response = await axios.patch(
              `${api_url}/calls/missed`,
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
        setError(t('calls.errorStart'));
        cleanupCall();
      }
    },
<<<<<<< HEAD
    [
      cleanupCall,
      clearRingTimeout,
      createPeerConnection,
      currentUser,
      getMediaStream,
      onSendSignal,
      updateCallId,
      updateCallMessageStatus,
      updateCallState,
    ]
=======
    [cleanupCall, createPeerConnection, currentUser, getMediaStream, onSendSignal, updateCallId, updateCallState]
>>>>>>> main
  );

  const acceptCall = useCallback(async () => {
    if (!activePeer || !callId || acceptInProgressRef.current) return;
    acceptInProgressRef.current = true;
    clearRingTimeout();

    try {
      setError(null);
      await getMediaStream(callType);
      const pc = createPeerConnection(activePeer.id, callId);
<<<<<<< HEAD
      updateCallState('calling');
      await axios.patch(`${api_url}/calls/accept`, {
        call_id: callId
=======
      await api.patch('/calls/accept', {
        call_id: callId,
        conversation_id: conversationId ?? undefined,
>>>>>>> main
      }, { withCredentials: true, withXSRFToken: true });

      await onSendSignal(activePeer.id, {
        type: 'call-accept',
        callId,
      });

      updateCallState('calling');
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
      setError(t('calls.errorAccess'));
      cleanupCall();
    } finally {
      acceptInProgressRef.current = false;
    }
  }, [
    activePeer,
    callId,
    callType,
    clearRingTimeout,
    cleanupCall,
    conversationId,
    createPeerConnection,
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
<<<<<<< HEAD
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
        const response = await axios.patch(`${api_url}/calls/reject`, {
          call_id: targetCallId
        }, { withCredentials: true, withXSRFToken: true });
        if (targetConversationId !== null && response.data?.call) {
          updateCallMessageStatus(targetConversationId, targetCallId, {
            status: response.data.call.status,
            duration: response.data.call.duration,
            ended_at: response.data.call.ended_at,
          });
        }
=======
    try {
      if (callId) {
        await api.patch('/calls/reject', {
          call_id: callId,
          conversation_id: conversationId ?? undefined,
        }, { withCredentials: true, withXSRFToken: true });
>>>>>>> main
      }
    } catch (err) {
      console.error('Failed to reject call:', err);
    } finally {
      cleanupCall();
    }
<<<<<<< HEAD
  }, [activePeer, callId, clearRingTimeout, cleanupCall, onSendSignal, updateCallMessageStatus]);
=======
  }, [activePeer, callId, cleanupCall, conversationId, onSendSignal]);
>>>>>>> main

  const endCall = useCallback(async () => {
    clearRingTimeout();
    const targetCallId = callIdRef.current ?? callId;
    const targetConversationId = conversationIdRef.current;
    const status = callStateRef.current === 'connected' ? 'completed' : 'cancelled';
    const duration = status === 'completed' ? callDuration : 0;
    const endedAt = new Date().toISOString();
    if (targetCallId && targetConversationId !== null) {
      updateCallMessageStatus(targetConversationId, targetCallId, {
        status,
        duration,
        ended_at: endedAt,
      });
    }
<<<<<<< HEAD
    if (activePeer && targetCallId) {
      void Promise.resolve(onSendSignal(activePeer.id, {
        type: 'call-end',
        callId: targetCallId,
        status,
        duration,
        endedAt,
      })).catch((err: unknown) => {
        console.error('Failed to send call-end signal:', err);
      });
    }
    try {
      if (targetCallId) {
        const response = await axios.patch(`${api_url}/calls/end`, {
          call_id: targetCallId,
          status,
          duration,
        }, { withCredentials: true, withXSRFToken: true });
        if (targetConversationId !== null && response.data?.call) {
          updateCallMessageStatus(targetConversationId, targetCallId, {
            status: response.data.call.status,
            duration: response.data.call.duration,
            ended_at: response.data.call.ended_at,
          });
        }
=======
    try {
      if (callId) {
        await api.patch('/calls/end', {
          call_id: callId,
          conversation_id: conversationId ?? undefined,
        }, { withCredentials: true, withXSRFToken: true });
>>>>>>> main
      }
    } catch (err) {
      console.error('Failed to end call:', err);
    } finally {
      cleanupCall();
    }
<<<<<<< HEAD
  }, [activePeer, callDuration, callId, clearRingTimeout, cleanupCall, onSendSignal, updateCallMessageStatus]);
=======
  }, [activePeer, callId, cleanupCall, conversationId, onSendSignal]);
>>>>>>> main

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
    if (videoTracks.length === 0) return;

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
          if (callStateRef.current !== 'idle') return;
          updateCallId(signal.callId);
<<<<<<< HEAD
          conversationIdRef.current = signal.conversationId;
=======
          setConversationId(signal.conversationId ?? null);
>>>>>>> main
          setActivePeer(signal.from);
          setCallType(signal.callType);
          updateCallState('ringing');
          break;

        case 'call-accept':
<<<<<<< HEAD
          if (callIdRef.current === signal.callId) {
            clearRingTimeout();
          }
=======
          if (callIdRef.current !== signal.callId) return;
>>>>>>> main
          break;

        case 'call-reject':
        case 'call-end':
<<<<<<< HEAD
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
=======
          if (callIdRef.current === signal.callId) {
>>>>>>> main
            cleanupCall();
          }
          break;

        case 'webrtc-offer': {
          if (callIdRef.current !== signal.callId) return;
<<<<<<< HEAD
          clearRingTimeout();
          const pc = pcRef.current;
          if (!pc || pcCallIdRef.current !== signal.callId) return;
          if (pc.signalingState !== 'stable') return;
          await pc.setRemoteDescription(normalizeSessionDescription(signal.sdp));
          await addPendingCandidates(pc, signal.callId);
=======
          const pc = pcRef.current ?? createPeerConnection(senderId, signal.callId);
          await pc.setRemoteDescription(normalizeSessionDescription(signal.sdp));

          for (const candidate of pendingCandidatesRef.current) {
            await pc.addIceCandidate(new RTCIceCandidate(candidate));
          }
          pendingCandidatesRef.current = [];
>>>>>>> main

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
<<<<<<< HEAD
          if (!pc || pc.signalingState !== 'have-local-offer') return;
          await pc.setRemoteDescription(normalizeSessionDescription(signal.sdp));
          await addPendingCandidates(pc, signal.callId);
=======
          if (pc) {
            await pc.setRemoteDescription(normalizeSessionDescription(signal.sdp));
            for (const candidate of pendingCandidatesRef.current) {
              await pc.addIceCandidate(new RTCIceCandidate(candidate));
            }
            pendingCandidatesRef.current = [];
          }
>>>>>>> main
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
<<<<<<< HEAD
    [
      addPendingCandidates,
      cleanupCall,
      clearRingTimeout,
      callDuration,
      onSendSignal,
      updateCallId,
      updateCallMessageStatus,
      updateCallState,
    ]
=======
    [cleanupCall, createPeerConnection, onSendSignal, updateCallId, updateCallState]
>>>>>>> main
  );

  useEffect(() => {
    if (localVideoRef.current && localStreamRef.current) {
      localVideoRef.current.srcObject = localStreamRef.current;
    }
    if (remoteVideoRef.current && remoteStreamRef.current) {
      remoteVideoRef.current.srcObject = remoteStreamRef.current;
    }
<<<<<<< HEAD
    if (remoteAudioRef.current && remoteStreamRef.current) {
      if (remoteAudioRef.current.srcObject !== remoteStreamRef.current) {
        remoteAudioRef.current.srcObject = remoteStreamRef.current;
      }
      playRemoteAudio();
=======
    if (remoteStreamRef.current) {
      playRemoteAudio(remoteStreamRef.current);
>>>>>>> main
    }
  }, [callState, callType, playRemoteAudio]);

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