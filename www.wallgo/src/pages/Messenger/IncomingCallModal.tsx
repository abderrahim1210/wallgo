import React from 'react';
import type { CallPeer, CallType } from '../../types';
import { Phone, PhoneOff } from 'lucide-react';
import { t } from 'i18next';

interface IncomingCallModalProps {
  peer: CallPeer;
  callType: CallType;
  onAccept: () => void;
  onReject: () => void;
}

export const IncomingCallModal: React.FC<IncomingCallModalProps> = ({
  peer,
  callType,
  onAccept,
  onReject,
}) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="w-full max-w-sm rounded-2xl border border-slate-700/70 bg-slate-900/95 p-6 text-center text-white shadow-2xl">
        <div className="mx-auto mb-3 flex h-20 w-20 items-center justify-center overflow-hidden rounded-full border-2 border-sky-400/60 bg-slate-800">
          {peer.avatar ? (
            <img src={peer.avatar} alt={peer.name} className="h-full w-full object-cover" />
          ) : (
            <span className="text-2xl font-bold text-sky-400">
              {peer.name.charAt(0).toUpperCase()}
            </span>
          )}
        </div>

        <h3 className="text-lg font-semibold">{peer.name}</h3>
        <p className="mt-1 text-sm text-slate-400">
          {callType === 'video' ? t('calls.incomingVideoCall') : t('calls.incomingVoiceCall')}
        </p>

        <div className="mt-6 flex items-center justify-center gap-6">
          <button
            type="button"
            onClick={onReject}
            className="flex h-12 w-12 items-center justify-center rounded-full bg-rose-600 text-white transition hover:bg-rose-500"
            title={t('calls.reject')}
          >
            <PhoneOff />
          </button>

          <button
            type="button"
            onClick={onAccept}
            className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-600 text-white transition hover:bg-emerald-500"
            title={t('calls.accept')}
          >
            <Phone />
          </button>
        </div>
      </div>
    </div>
  );
};