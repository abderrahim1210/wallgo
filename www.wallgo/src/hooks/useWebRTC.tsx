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
      pcRef.current.close();
      pcRef.current = null;
    }

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => track.stop());
      localStreamRef.current = null;
    }

    remoteStreamRef.current = null;
    pendingCandidatesRef.current = [];

    if (localVideoRef.current) localVideoRef.current.srcObject = null;
    if (remoteVideoRef.current) remoteVideoRef.current.srcObject = null;

    setIsMuted(false);
    setIsCameraOff(false);
    setCallDuration(0);
    setCallId(null);
    setActivePeer(null);
    setCallState('idle');
  }, [stopTimer]);

  const getMediaStream = useCallback(async (type: CallType) => {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: true,
      video: type === 'video' ? { facingMode: 'user' } : false,
    });
    localStreamRef.current = stream;
    setIsCameraOff(type === 'audio');

    if (localVideoRef.current) {
      localVideoRef.current.srcObject = stream;
    }
    return stream;
  }, []);

  const createPeerConnection = useCallback(
    (targetUserId: number | string, currentCallId: string) => {
      const pc = new RTCPeerConnection(RTC_CONFIG);
      const remoteStream = new MediaStream();
      remoteStreamRef.current = remoteStream;

      if (remoteVideoRef.current) {
        remoteVideoRef.current.srcObject = remoteStream;
      }

      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((track) => {
          pc.addTrack(track, localStreamRef.current!);
        });
      }

      pc.ontrack = (event) => {
        if (!remoteStream.getTracks().some((track) => track.id === event.track.id)) {
          remoteStream.addTrack(event.track);
        }
        if (remoteVideoRef.current && remoteVideoRef.current.srcObject !== remoteStream) {
          remoteVideoRef.current.srcObject = remoteStream;
        }

        if (remoteAudioRef.current) {
          remoteAudioRef.current.srcObject = remoteStream;
          remoteAudioRef.current.play().catch((playbackError: unknown) => {
            console.error('Remote audio playback failed:', playbackError);
          });
        }
      };

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          onSendSignal(targetUserId, {
            type: 'ice-candidate',
            callId: currentCallId,
            candidate: event.candidate.toJSON(),
          });
        }
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'connected') {
          setCallState('connected');
          startTimer();
        } else if (
          pc.connectionState === 'failed' ||
          pc.connectionState === 'disconnected' ||
          pc.connectionState === 'closed'
        ) {
          cleanupCall();
        }
      };

      pcRef.current = pc;
      return pc;
    },
    [cleanupCall, onSendSignal, startTimer]
  );

  const startCall = useCallback(
    async (peer: CallPeer, type: CallType) => {
      try {
        setError(null);
        const res = await api.post('/messages/send', {
          receiver_id: peer.id,
          type,
          status: 'ringing',
          started_at: new Date().toISOString(),
        }, { withCredentials: true, withXSRFToken: true });
        const newCallId = String(res?.data?.call?.id);
        setCallId(newCallId);
        setConversationId(res.data?.call?.conversation_id);
        setActivePeer(peer);
        setCallType(type);
        setCallState('calling');

        await getMediaStream(type);
        createPeerConnection(peer.id, newCallId);

        onSendSignal(peer.id, {
          type: 'call-invite',
          callId: newCallId,
          callType: type,
          from: currentUser,
        });

      } catch (err) {
        console.error(err);
        setError(t('calls.errorStart'));
        cleanupCall();
      }
    },
    [cleanupCall, createPeerConnection, currentUser, getMediaStream, onSendSignal]
  );

  const acceptCall = useCallback(async () => {
    if (!activePeer || !callId) return;
    try {
      setError(null);
      await getMediaStream(callType);
      const pc = createPeerConnection(activePeer.id, callId);
      await api.patch('/calls/accept', {
        call_id: callId
      }, { withCredentials: true, withXSRFToken: true });

      onSendSignal(activePeer.id, {
        type: 'call-accept',
        callId,
      });

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      const localDescription = pc.localDescription;
      if (!localDescription) throw new Error('Local offer was not set');

      onSendSignal(activePeer.id, {
        type: 'webrtc-offer',
        callId,
        sdp: {
          type: localDescription.type,
          sdp: localDescription.sdp,
        },
      });

      setCallState('connected');
      startTimer();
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
    createPeerConnection,
    getMediaStream,
    onSendSignal,
    startTimer,
  ]);

  const rejectCall = useCallback(async () => {
    if (activePeer && callId) {
      onSendSignal(activePeer.id, {
        type: 'call-reject',
        callId,
      });
    }
    cleanupCall();
    await api.patch('/calls/reject', {
      call_id: callId
    }, { withCredentials: true, withXSRFToken: true });
  }, [activePeer, callId, cleanupCall, onSendSignal]);

  const endCall = useCallback(async () => {
    if (activePeer && callId) {
      onSendSignal(activePeer.id, {
        type: 'call-end',
        callId,
      });
    }
    await api.patch('/calls/end', {
      call_id: callId
    }, { withCredentials: true, withXSRFToken: true });
    cleanupCall();
  }, [activePeer, callId, cleanupCall, onSendSignal]);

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
          if (callState !== 'idle') return;
          setCallId(signal.callId);
          setActivePeer(signal.from);
          setCallType(signal.callType);
          setCallState('ringing');
          break;

        case 'call-accept':
          if (callId === signal.callId) {
            setCallState('connected');
            startTimer();
          }
          break;

        case 'call-reject':
        case 'call-end':
          if (callId === signal.callId) {
            cleanupCall();
          }
          break;

        case 'webrtc-offer': {
          const pc = pcRef.current ?? createPeerConnection(senderId, signal.callId);
          await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp));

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
            sdp: {
              type: localDescription.type,
              sdp: localDescription.sdp,
            },
          });
          break;
        }

        case 'webrtc-answer': {
          const pc = pcRef.current;
          if (pc) {
            await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp));
            for (const candidate of pendingCandidatesRef.current) {
              await pc.addIceCandidate(new RTCIceCandidate(candidate));
            }
            pendingCandidatesRef.current = [];
          }
          break;
        }

        case 'ice-candidate': {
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
    [callId, callState, cleanupCall, createPeerConnection, onSendSignal, startTimer]
  );

  useEffect(() => {
    if (localVideoRef.current && localStreamRef.current) {
      localVideoRef.current.srcObject = localStreamRef.current;
    }
    if (remoteVideoRef.current && remoteStreamRef.current) {
      remoteVideoRef.current.srcObject = remoteStreamRef.current;
    }
  }, [callState, callType]);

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