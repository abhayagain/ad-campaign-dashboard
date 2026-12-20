import { AlertTriangle, X } from 'lucide-react';
import type { Campaign } from '../types';

interface DeleteCampaignModalProps {
  campaign: Campaign;
  onCancel: () => void;
  onConfirm: (campaign: Campaign) => void;
}

export function DeleteCampaignModal({
  campaign,
  onCancel,
  onConfirm,
}: DeleteCampaignModalProps) {
  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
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
            onClick={onCancel}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="delete-modal-body">
          <p className="delete-modal-text">
            Are you sure you want to delete{' '}
            <strong className="delete-campaign-name">{campaign.name}</strong>?
          </p>
          <p className="delete-modal-meta">
            Platform: {campaign.platform} · Objective: {campaign.objective} ·
            Status: {campaign.status}
          </p>
          <p className="delete-modal-note">
            This will remove the campaign from the current browser session.
          </p>
        </div>

        <div className="modal-footer">
          <button
            type="button"
            className="btn btn--secondary"
            onClick={onCancel}
          >
            Cancel
          </button>
          <button
            type="button"
            className="btn btn--danger"
            onClick={() => onConfirm(campaign)}
          >
            Delete
          </button>
        </div>
      </div>
    </div>
  );
}
