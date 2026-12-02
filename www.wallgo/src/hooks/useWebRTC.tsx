import { useCallback, useEffect, useRef, useState } from 'react';
import type { CallPeer, CallState, CallType, SignalMessage } from '../types';
import { t } from 'i18next';
import { api } from '../services/api';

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
  onSendSignal: (targetUserId: number | string, payload: SignalMessage) => void;
}

export function useWebRTC({ currentUser, onSendSignal }: UseWebRTCOptions) {
  const [callState, setCallState] = useState<CallState>('idle');
  const [callType, setCallType] = useState<CallType>('audio');
  const [activePeer, setActivePeer] = useState<CallPeer | null>(null);
  const [callId, setCallId] = useState<string | null>(null);
  const [conversationId, setConversationId] = useState<number | null>(null);

  const [isMuted, setIsMuted] = useState(false);
  const [isCameraOff, setIsCameraOff] = useState(false);
  const [callDuration, setCallDuration] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteStreamRef = useRef<MediaStream | null>(null);
  const pendingCandidatesRef = useRef<RTCIceCandidateInit[]>([]);
  const timerRef = useRef<number | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);
  const callStateRef = useRef<CallState>('idle');
  const callIdRef = useRef<string | null>(null);

  const updateCallState = useCallback((state: CallState) => {
    callStateRef.current = state;
    setCallState(state);
  }, []);

  const updateCallId = useCallback((id: string | null) => {
    callIdRef.current = id;
    setCallId(id);
  }, []);

  const stopTimer = useCallback(() => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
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
    }

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => track.stop());
      localStreamRef.current = null;
    }

    if (remoteStreamRef.current) {
      remoteStreamRef.current.getTracks().forEach((track) => {
        track.onunmute = null;
        track.stop();
      });
      remoteStreamRef.current = null;
    }
    pendingCandidatesRef.current = [];

    setIsMuted(false);
    setIsCameraOff(false);
    setCallDuration(0);
    updateCallId(null);
    setActivePeer(null);
    setConversationId(null);
    updateCallState('idle');
  }, [stopTimer, updateCallId, updateCallState]);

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

  const playRemoteAudio = useCallback((stream: MediaStream) => {
    const audio = remoteAudioRef.current;
    const hasPlayableAudio = stream.getAudioTracks().some(
      (track) => track.readyState === 'live' && track.enabled
    );
    if (!audio || !hasPlayableAudio) return;
    if (audio.srcObject !== stream) audio.srcObject = stream;
    void audio.play().catch((playbackError: unknown) => {
      console.error('Remote audio playback failed:', playbackError);
    });
  }, []);

  const createPeerConnection = useCallback(
    (targetUserId: number | string, currentCallId: string) => {
      const pc = new RTCPeerConnection(RTC_CONFIG);
      const remoteStream = new MediaStream();
      remoteStreamRef.current = remoteStream;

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
          event.track.onunmute = () => playRemoteAudio(remoteStream);
          playRemoteAudio(remoteStream);
        }
      };

      pc.onicecandidate = (event) => {
        if (event.candidate && pcRef.current === pc) {
          onSendSignal(targetUserId, {
            type: 'ice-candidate',
            callId: currentCallId,
            candidate: event.candidate.toJSON(),
          });
        }
      };

      pc.onconnectionstatechange = () => {
        if (pcRef.current !== pc) return;
        if (pc.connectionState === 'connected' && callStateRef.current !== 'connected') {
          updateCallState('connected');
          startTimer();
        } else if (
          pc.connectionState === 'failed' ||
          pc.connectionState === 'closed'
        ) {
          cleanupCall();
        }
      };

      pc.oniceconnectionstatechange = () => {
        if (pcRef.current !== pc) return;
        if (pc.iceConnectionState === 'failed') {
          cleanupCall();
        }
      };

      pcRef.current = pc;
      return pc;
    },
    [cleanupCall, onSendSignal, playRemoteAudio, startTimer, updateCallState]
  );

  const startCall = useCallback(
    async (peer: CallPeer, type: CallType, currentConversationId: number) => {
      if (callStateRef.current !== 'idle') return;
      updateCallState('calling');
      setActivePeer(peer);
      setCallType(type);
      try {
        setError(null);
        await getMediaStream(type);
        const res = await api.post('/messages/send', {
          conversation_id: currentConversationId,
          receiver_id: peer.id,
          type,
          status: 'ringing',
          started_at: new Date().toISOString(),
        }, { withCredentials: true, withXSRFToken: true });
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

        createPeerConnection(peer.id, newCallId);

        onSendSignal(peer.id, {
          type: 'call-invite',
          callId: newCallId,
          conversationId: newConversationId,
          callType: type,
          from: currentUser,
        });

      } catch (err) {
        console.error(err);
        setError(t('calls.errorStart'));
        cleanupCall();
      }
    },
    [cleanupCall, createPeerConnection, currentUser, getMediaStream, onSendSignal, updateCallId, updateCallState]
  );

  const acceptCall = useCallback(async () => {
    if (!activePeer || !callId) return;
    try {
      setError(null);
      await getMediaStream(callType);
      const pc = createPeerConnection(activePeer.id, callId);
      await api.patch('/calls/accept', {
        call_id: callId,
        conversation_id: conversationId ?? undefined,
      }, { withCredentials: true, withXSRFToken: true });

      onSendSignal(activePeer.id, {
        type: 'call-accept',
        callId,
      });

      updateCallState('calling');
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      const localDescription = pc.localDescription;
      if (!localDescription) throw new Error('Local offer was not set');

      onSendSignal(activePeer.id, {
        type: 'webrtc-offer',
        callId,
        sdp: normalizeSessionDescription(localDescription),
      });
    } catch (err) {
      console.error(err);
      setError(t('calls.errorAccess'));
      cleanupCall();
    }
  }, [
    activePeer,
    callId,
    callType,
    cleanupCall,
    conversationId,
    createPeerConnection,
    getMediaStream,
    onSendSignal,
    updateCallState,
  ]);

  const rejectCall = useCallback(async () => {
    if (activePeer && callId) {
      onSendSignal(activePeer.id, {
        type: 'call-reject',
        callId,
      });
    }
    try {
      if (callId) {
        await api.patch('/calls/reject', {
          call_id: callId,
          conversation_id: conversationId ?? undefined,
        }, { withCredentials: true, withXSRFToken: true });
      }
    } catch (err) {
      console.error('Failed to reject call:', err);
    } finally {
      cleanupCall();
    }
  }, [activePeer, callId, cleanupCall, conversationId, onSendSignal]);

  const endCall = useCallback(async () => {
    if (activePeer && callId) {
      onSendSignal(activePeer.id, {
        type: 'call-end',
        callId,
      });
    }
    try {
      if (callId) {
        await api.patch('/calls/end', {
          call_id: callId,
          conversation_id: conversationId ?? undefined,
        }, { withCredentials: true, withXSRFToken: true });
      }
    } catch (err) {
      console.error('Failed to end call:', err);
    } finally {
      cleanupCall();
    }
  }, [activePeer, callId, cleanupCall, conversationId, onSendSignal]);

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

  const handleIncomingSignal = useCallback(
    async (senderId: number | string, signal: SignalMessage) => {
      switch (signal.type) {
        case 'call-invite':
          if (callStateRef.current !== 'idle') return;
          updateCallId(signal.callId);
          setConversationId(signal.conversationId ?? null);
          setActivePeer(signal.from);
          setCallType(signal.callType);
          updateCallState('ringing');
          break;

        case 'call-accept':
          if (callIdRef.current !== signal.callId) return;
          break;

        case 'call-reject':
        case 'call-end':
          if (callIdRef.current === signal.callId) {
            cleanupCall();
          }
          break;

        case 'webrtc-offer': {
          if (callIdRef.current !== signal.callId) return;
          const pc = pcRef.current ?? createPeerConnection(senderId, signal.callId);
          await pc.setRemoteDescription(normalizeSessionDescription(signal.sdp));

          for (const candidate of pendingCandidatesRef.current) {
            await pc.addIceCandidate(new RTCIceCandidate(candidate));
          }
          pendingCandidatesRef.current = [];

          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          const localDescription = pc.localDescription;
          if (!localDescription) throw new Error('Local answer was not set');

          onSendSignal(senderId, {
            type: 'webrtc-answer',
            callId: signal.callId,
            sdp: normalizeSessionDescription(localDescription),
          });
          break;
        }

        case 'webrtc-answer': {
          if (callIdRef.current !== signal.callId) return;
          const pc = pcRef.current;
          if (pc) {
            await pc.setRemoteDescription(normalizeSessionDescription(signal.sdp));
            for (const candidate of pendingCandidatesRef.current) {
              await pc.addIceCandidate(new RTCIceCandidate(candidate));
            }
            pendingCandidatesRef.current = [];
          }
          break;
        }

        case 'ice-candidate': {
          if (callIdRef.current !== signal.callId) return;
          const pc = pcRef.current;
          if (pc && pc.remoteDescription) {
            await pc.addIceCandidate(new RTCIceCandidate(signal.candidate));
          } else {
            pendingCandidatesRef.current.push(signal.candidate);
          }
          break;
        }
      }
    },
    [cleanupCall, createPeerConnection, onSendSignal, updateCallId, updateCallState]
  );

  useEffect(() => {
    if (localVideoRef.current && localStreamRef.current) {
      localVideoRef.current.srcObject = localStreamRef.current;
    }
    if (remoteVideoRef.current && remoteStreamRef.current) {
      remoteVideoRef.current.srcObject = remoteStreamRef.current;
    }
    if (remoteStreamRef.current) {
      playRemoteAudio(remoteStreamRef.current);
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