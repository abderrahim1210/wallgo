import React from 'react';
import type { CallPeer, CallState, CallType } from '../../types';
import { t } from 'i18next';

interface ActiveCallModalProps {
  peer: CallPeer;
  callType: CallType;
  callState: CallState;
  duration: number;
  isMuted: boolean;
  isCameraOff: boolean;
  error: string | null;
  warning: string | null;
  localVideoRef: React.RefObject<HTMLVideoElement | null>;
  remoteVideoRef: React.RefObject<HTMLVideoElement | null>;
  onToggleMute: () => void;
  onToggleCamera: () => void;
  onEndCall: () => void;
}

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60)
    .toString()
    .padStart(2, '0');
  const secs = (seconds % 60).toString().padStart(2, '0');
  return `${mins}:${secs}`;
}

export const ActiveCallModal: React.FC<ActiveCallModalProps> = ({
  peer,
  callType,
  callState,
  duration,
  isMuted,
  isCameraOff,
  error,
  warning,
  localVideoRef,
  remoteVideoRef,
  onToggleMute,
  onToggleCamera,
  onEndCall,
}) => {
  const statusText = callState === 'calling'
    ? t('calls.calling')
    : callState === 'connecting'
      ? t('calls.connecting')
      : callState === 'connected'
        ? formatDuration(duration)
        : t('calls.preparing');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 backdrop-blur-md p-4">
      <div className="relative flex h-[80vh] w-full max-w-3xl flex-col justify-between overflow-hidden rounded-2xl border border-slate-800 bg-slate-900 p-5 text-white shadow-2xl">
        <div className="z-10 flex items-center justify-between rounded-xl bg-slate-950/60 px-4 py-2.5 backdrop-blur-sm">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full bg-slate-800">
              {peer.avatar ? (
                <img src={peer.avatar} alt={peer.name} className="h-full w-full object-cover" />
              ) : (
                <span className="font-semibold text-sky-400">
                  {peer.name.charAt(0).toUpperCase()}
                </span>
              )}
            </div>
            <div>
              <p className="text-sm font-semibold">{peer.name}</p>
              <p className="text-xs text-slate-400">{statusText}</p>
            </div>
          </div>

          <span className="rounded-full bg-slate-800 px-3 py-1 text-xs text-slate-300">
            {callType === 'video' ? 'Video' : 'Audio'}
          </span>
        </div>

        <div className="relative my-3 flex flex-1 items-center justify-center overflow-hidden rounded-xl bg-slate-950">
          {warning && (
            <p
              role="status"
              className="absolute left-3 right-3 top-3 z-10 rounded-lg bg-amber-950/80 px-3 py-2 text-center text-xs text-amber-200"
            >
              {warning}
            </p>
          )}
          {error ? (
            <p className="px-4 text-center text-sm text-rose-400">{error}</p>
          ) : callType === 'video' ? (
            <>
              <video
                ref={remoteVideoRef}
                autoPlay
                playsInline
                muted
                className="h-full w-full object-cover"
              />
              <video
                ref={localVideoRef}
                autoPlay
                playsInline
                muted
                className={`absolute bottom-4 right-4 h-36 w-28 rounded-xl border border-slate-700 object-cover shadow-lg ${isCameraOff ? 'hidden' : 'block'
                  }`}
              />
            </>
          ) : (
            <div className="flex flex-col items-center gap-3">
              <div className="flex h-24 w-24 items-center justify-center rounded-full border-2 border-sky-500/50 bg-slate-800 text-3xl font-bold text-sky-400">
                {peer.avatar ? (
                  <img src={peer.avatar} alt={peer.name} className="h-full w-full rounded-full object-cover" />
                ) : (
                  <span className="font-semibold text-sky-400">
                    {peer.name.charAt(0).toUpperCase()}
                  </span>
                )}
              </div>
              <p className="text-sm text-slate-300">{peer.name}</p>
            </div>
          )}
        </div>

        <div className="z-10 flex items-center justify-center gap-4">
          <button
            type="button"
            onClick={onToggleMute}
            className={`rounded-full px-4 py-2.5 text-sm font-medium transition ${isMuted
                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
              }`}
          >
            {isMuted ? t('calls.unmute') : t('calls.mute')}
          </button>

          {callType === 'video' && (
            <button
              type="button"
              onClick={onToggleCamera}
              className={`rounded-full px-4 py-2.5 text-sm font-medium transition ${isCameraOff
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                  : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                }`}
            >
              {isCameraOff ? t('calls.turnOnCamera') : t('calls.cancelCamera')}
            </button>
          )}

          <button
            type="button"
            onClick={onEndCall}
            className="rounded-full bg-rose-600 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-rose-500"
          >
            {t('calls.endCall')}
          </button>
        </div>
      </div>
    </div>
  );
};