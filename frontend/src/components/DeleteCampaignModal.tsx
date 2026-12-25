import { useEffect, useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import type { Campaign } from '../types';

interface DeleteCampaignModalProps {
  campaign: Campaign;
  onCancel: () => void;
  onConfirm: (campaign: Campaign) => Promise<void>;
}

export function DeleteCampaignModal({
  campaign,
  onCancel,
  onConfirm,
}: DeleteCampaignModalProps) {
  const [isDeleting, setIsDeleting] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !isDeleting) {
        onCancel();
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isDeleting, onCancel]);

  async function handleConfirmClick() {
    if (isDeleting) {
      return;
    }

    setIsDeleting(true);
    setApiError(null);

    try {
      await onConfirm(campaign);
    } catch (error) {
      setApiError(
        error instanceof Error
          ? error.message
          : 'Failed to delete campaign. Please try again.',
      );
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onClick={(event) => {
        if (!isDeleting && event.target === event.currentTarget) {
          onCancel();
        }
      }}
    >
      <div
        className="modal-dialog modal-dialog--compact"
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-campaign-title"
      >
        <div className="modal-header">
          <div className="delete-modal-heading">
            <span className="delete-modal-icon" aria-hidden="true">
              <AlertTriangle size={20} />
            </span>
            <h2 id="delete-campaign-title" className="modal-title">
              Delete Campaign
            </h2>
          </div>
          <button
            type="button"
            className="modal-close-btn"
            aria-label="Close confirmation dialog"
            disabled={isDeleting}
            onClick={onCancel}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="delete-modal-body">
          {apiError && (
            <div className="modal-api-error" role="alert">
              {apiError}
            </div>
          )}

          <p className="delete-modal-text">
            Are you sure you want to delete{' '}
            <strong className="delete-campaign-name">{campaign.name}</strong>?
          </p>
          <p className="delete-modal-meta">
            Platform: {campaign.platform} · Objective: {campaign.objective} ·
            Status: {campaign.status}
          </p>
          <p className="delete-modal-note">
            This permanently deletes the campaign and its daily performance
            history.
          </p>
        </div>

        <div className="modal-footer">
          <button
            type="button"
            className="btn btn--secondary"
            disabled={isDeleting}
            onClick={onCancel}
          >
            Cancel
          </button>
          <button
            type="button"
            className="btn btn--danger"
            disabled={isDeleting}
            onClick={() => void handleConfirmClick()}
          >
            {isDeleting ? 'Deleting...' : 'Delete'}
          </button>
        </div>
      </div>
    </div>
  );
}
