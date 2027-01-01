import { createContext, useContext } from 'react';
import type { CallPeer, CallType } from '../types';
import type { useWebRTC } from './useWebRTC';

type WebRTCState = ReturnType<typeof useWebRTC>;
export type CallContextValue = Omit<WebRTCState, 'startCall' | 'acceptCall'> & {
    startCall: (peer: CallPeer, type: CallType) => void;
    acceptCall: () => void;
};

export const CallContext = createContext<CallContextValue | null>(null);

export const useCall = () => {
    const context = useContext(CallContext);
    if (!context) throw new Error('useCall must be used within a CallProvider');
    return context;
};
