'use client';

import React, { useEffect } from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}

interface ToastProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export const ToastContainer: React.FC<ToastProps> = ({ toasts, onDismiss }) => {
  return (
    <div className="fixed top-20 right-4 z-[70] flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)] sm:w-full pointer-events-none">
      {toasts.map((toast) => (
        <ToastItem key={toast.id} toast={toast} onDismiss={onDismiss} />
      ))}
    </div>
  );
};

const ToastItem: React.FC<{ toast: ToastMessage; onDismiss: (id: string) => void }> = ({
  toast,
  onDismiss,
}) => {
  useEffect(() => {
    const timer = setTimeout(() => {
      onDismiss(toast.id);
    }, 3500);
    return () => clearTimeout(timer);
  }, [toast.id, onDismiss]);

  return (
    <div
      role="status"
      className={`pointer-events-auto flex items-center justify-between gap-2.5 px-3.5 py-3 rounded-xl text-xs font-medium border shadow-lg transition-all ${
        toast.type === 'success'
          ? 'bg-[#FFFFFF] text-[#165640] border-[#B9DEC9]'
          : toast.type === 'error'
          ? 'bg-[#FFFFFF] text-[#B91C1C] border-[#FECACA]'
          : 'bg-[#FFFFFF] text-[#181A18] border-[#E6E3DA]'
      }`}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        {toast.type === 'success' && <CheckCircle2 className="w-4 h-4 text-[#1F6F54] shrink-0" />}
        {toast.type === 'error' && <AlertCircle className="w-4 h-4 text-[#DC2626] shrink-0" />}
        {toast.type === 'info' && <Info className="w-4 h-4 text-[#5C615C] shrink-0" />}
        <span className="leading-snug">{toast.message}</span>
      </div>
      <button
        type="button"
        aria-label="Dismiss notification"
        onClick={() => onDismiss(toast.id)}
        className="p-1 rounded-lg text-[#8A8F8A] hover:text-[#181A18] hover:bg-[#F4F2EC] transition-colors shrink-0"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};
