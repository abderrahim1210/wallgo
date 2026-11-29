import React from 'react';
import type { CallType } from '../../types';

interface CallButtonsProps {
  disabled?: boolean;
  onStartCall: (type: CallType) => void;
}

export const CallButtons: React.FC<CallButtonsProps> = ({
  disabled = false,
  onStartCall,
}) => {
  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        disabled={disabled}
        onClick={() => onStartCall('audio')}
        title="مكالمة صوتية"
        className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-800 text-slate-200 transition hover:bg-slate-700 disabled:opacity-40"
      >
        {/* Audio Call Icon */}
        <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.12.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.58 2.81.7A2 2 0 0 1 22 16.92z" />
        </svg>
      </button>

      <button
        type="button"
        disabled={disabled}
        onClick={() => onStartCall('video')}
        title="مكالمة فيديو"
        className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-800 text-slate-200 transition hover:bg-slate-700 disabled:opacity-40"
      >
        {/* Video Call Icon */}
        <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="m22 8-6 4 6 4V8Z" />
          <rect width="14" height="12" x="2" y="6" rx="2" ry="2" />
        </svg>
      </button>
    </div>
  );
};