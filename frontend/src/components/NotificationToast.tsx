import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import type { NotificationBanner } from '../types';

interface NotificationToastProps {
  notification: NotificationBanner | null;
  onDismiss: () => void;
}

export function NotificationToast({
  notification,
  onDismiss,
}: NotificationToastProps) {
  if (!notification) {
    return null;
  }

  return (
    <div
      className={`toast-banner toast-banner--${notification.tone}`}
      role={notification.tone === 'error' ? 'alert' : 'status'}
      aria-live={notification.tone === 'error' ? 'assertive' : 'polite'}
    >
      <span className="toast-icon" aria-hidden="true">
        {notification.tone === 'success' ? (
          <CheckCircle2 size={18} />
        ) : notification.tone === 'error' ? (
          <AlertCircle size={18} />
        ) : (
          <Info size={18} />
        )}
      </span>
      <span className="toast-message">{notification.text}</span>
      <button
        type="button"
        className="toast-dismiss-btn"
        aria-label="Dismiss notification"
        onClick={onDismiss}
      >
        <X size={16} aria-hidden="true" />
      </button>
    </div>
  );
}
