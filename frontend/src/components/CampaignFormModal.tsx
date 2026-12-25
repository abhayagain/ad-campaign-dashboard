import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  ADVERTISING_PLATFORMS,
  CAMPAIGN_OBJECTIVES,
} from '../data/mockData';
import type {
  AdvertisingPlatform,
  Campaign,
  CampaignFormErrors,
  CampaignFormValues,
  CampaignObjective,
  CampaignPayload,
  CampaignStatus,
} from '../types';
import { validateCampaignForm } from '../utils/campaignHelpers';

interface CampaignFormModalProps {
  editingCampaign: Campaign | null;
  onClose: () => void;
  onSave: (
    payload: CampaignPayload,
    editingCampaignId?: string,
  ) => Promise<void>;
}

function getInitialValues(campaign: Campaign | null): CampaignFormValues {
  if (campaign) {
    return {
      name: campaign.name,
      platform: campaign.platform,
      objective: campaign.objective,
      budget: String(campaign.budget),
      status: campaign.status,
    };
  }

  return {
    name: '',
    platform: 'Google Ads',
    objective: 'Traffic',
    budget: '',
    status: 'Active',
  };
}

export function CampaignFormModal({
  editingCampaign,
  onClose,
  onSave,
}: CampaignFormModalProps) {
  const isEditing = editingCampaign !== null;
  const [values, setValues] = useState<CampaignFormValues>(() =>
    getInitialValues(editingCampaign),
  );
  const [errors, setErrors] = useState<CampaignFormErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !isSubmitting) {
        onClose();
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isSubmitting, onClose]);

  const statusOptions: CampaignStatus[] = isEditing
    ? ['Active', 'Paused', 'Completed', 'Archived']
    : ['Active', 'Paused'];

  function handleFieldChange<K extends keyof CampaignFormValues>(
    field: K,
    nextValue: CampaignFormValues[K],
  ) {
    setValues((prev) => ({ ...prev, [field]: nextValue }));
    if (apiError) {
      setApiError(null);
    }
    if (errors[field]) {
      setErrors((prev) => {
        const nextErrors = { ...prev };
        delete nextErrors[field];
        return nextErrors;
      });
    }
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (isSubmitting) {
      return;
    }

    const validationErrors = validateCampaignForm(values);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    const payload: CampaignPayload = {
      name: values.name.trim(),
      platform: values.platform,
      objective: values.objective,
      budget: Number(values.budget),
      status: values.status,
    };

    setIsSubmitting(true);
    setApiError(null);

    try {
      await onSave(payload, editingCampaign?.id);
    } catch (error) {
      setApiError(
        error instanceof Error
          ? error.message
          : 'Failed to save campaign. Please try again.',
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onClick={(event) => {
        if (!isSubmitting && event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        className="modal-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="campaign-form-modal-title"
      >
        <div className="modal-header">
          <div>
            <h2 id="campaign-form-modal-title" className="modal-title">
              {isEditing ? 'Edit Campaign' : 'Create Campaign'}
            </h2>
            <p className="modal-subtitle">
              {isEditing
                ? 'Update campaign settings. Existing daily performance records remain intact.'
                : 'Configure a new campaign for your workspace.'}
            </p>
          </div>
          <button
            type="button"
            className="modal-close-btn"
            aria-label="Close modal"
            disabled={isSubmitting}
            onClick={onClose}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <form
          className="modal-form"
          noValidate
          onSubmit={(e) => void handleSubmit(e)}
        >
          {apiError && (
            <div className="modal-api-error" role="alert">
              {apiError}
            </div>
          )}

          <div className="form-field">
            <label htmlFor="campaign-name-input" className="form-label">
              Campaign Name <span className="required-mark">*</span>
            </label>
            <input
              id="campaign-name-input"
              type="text"
              className={
                errors.name ? 'form-input form-input--error' : 'form-input'
              }
              placeholder="e.g., Spring Product Launch"
              value={values.name}
              disabled={isSubmitting}
              onChange={(event) =>
                handleFieldChange('name', event.target.value)
              }
              aria-invalid={Boolean(errors.name)}
              aria-describedby={errors.name ? 'campaign-name-error' : undefined}
              autoFocus
            />
            {errors.name && (
              <p id="campaign-name-error" className="form-error" role="alert">
                {errors.name}
              </p>
            )}
          </div>

          <div className="form-row">
            <div className="form-field">
              <label htmlFor="campaign-platform-select" className="form-label">
                Advertising Platform
              </label>
              <select
                id="campaign-platform-select"
                className="form-select"
                value={values.platform}
                disabled={isSubmitting}
                onChange={(event) =>
                  handleFieldChange(
                    'platform',
                    event.target.value as AdvertisingPlatform,
                  )
                }
              >
                {ADVERTISING_PLATFORMS.map((platform) => (
                  <option key={platform} value={platform}>
                    {platform}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-field">
              <label htmlFor="campaign-objective-select" className="form-label">
                Campaign Objective
              </label>
              <select
                id="campaign-objective-select"
                className="form-select"
                value={values.objective}
                disabled={isSubmitting}
                onChange={(event) =>
                  handleFieldChange(
                    'objective',
                    event.target.value as CampaignObjective,
                  )
                }
              >
                {CAMPAIGN_OBJECTIVES.map((objective) => (
                  <option key={objective} value={objective}>
                    {objective}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-row">
            <div className="form-field">
              <label htmlFor="campaign-budget-input" className="form-label">
                Budget (USD) <span className="required-mark">*</span>
              </label>
              <input
                id="campaign-budget-input"
                type="number"
                min="1"
                step="any"
                className={
                  errors.budget ? 'form-input form-input--error' : 'form-input'
                }
                placeholder="e.g., 5000"
                value={values.budget}
                disabled={isSubmitting}
                onChange={(event) =>
                  handleFieldChange('budget', event.target.value)
                }
                aria-invalid={Boolean(errors.budget)}
                aria-describedby={
                  errors.budget ? 'campaign-budget-error' : undefined
                }
              />
              {errors.budget && (
                <p
                  id="campaign-budget-error"
                  className="form-error"
                  role="alert"
                >
                  {errors.budget}
                </p>
              )}
            </div>

            <div className="form-field">
              <label htmlFor="campaign-status-select" className="form-label">
                Status
              </label>
              <select
                id="campaign-status-select"
                className="form-select"
                value={values.status}
                disabled={isSubmitting}
                onChange={(event) =>
                  handleFieldChange(
                    'status',
                    event.target.value as CampaignStatus,
                  )
                }
              >
                {statusOptions.map((statusOption) => (
                  <option key={statusOption} value={statusOption}>
                    {statusOption}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="modal-footer">
            <button
              type="button"
              className="btn btn--secondary"
              disabled={isSubmitting}
              onClick={onClose}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn--primary"
              disabled={isSubmitting}
            >
              {isSubmitting
                ? isEditing
                  ? 'Saving...'
                  : 'Creating...'
                : isEditing
                  ? 'Save Changes'
                  : 'Create Campaign'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
