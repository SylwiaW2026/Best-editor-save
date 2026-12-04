import React, { useEffect, useRef } from 'react';
import { X, Info } from 'lucide-react';

interface ToastBannerProps {
  message: string | null;
  onDismiss: () => void;
}

export const ToastBanner: React.FC<ToastBannerProps> = ({
  message,
  onDismiss,
}) => {
  const onDismissRef = useRef(onDismiss);

  useEffect(() => {
    onDismissRef.current = onDismiss;
  }, [onDismiss]);

  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => onDismissRef.current(), 4500);
    return () => clearTimeout(timer);
  }, [message]);

  if (!message) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 right-4 z-50 max-w-md flex items-center gap-3 px-4 py-3 rounded-lg bg-[#221B18] border border-[#9E7422] text-[#E8E0D5] shadow-2xl"
    >
      <Info className="w-4 h-4 text-[#FFD464] shrink-0" />
      <p className="text-xs sm:text-sm font-medium leading-snug flex-1">
        {message}
      </p>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss notification"
        className="text-[#A59B93] hover:text-white transition-colors p-0.5 rounded"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
};
