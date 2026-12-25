import { useEffect, useRef, useState } from 'react';
import { Calendar, X } from 'lucide-react';
import {
  fetchCampaignPerformanceByDate,
  upsertCampaignPerformance,
} from '../api/campaignsApi';
import type {
  Campaign,
  DailyPerformanceFormErrors,
  DailyPerformanceFormValues,
  DailyPerformanceInput,
  DailyPerformanceRecord,
} from '../types';
import {
  formatCurrencyDecimal,
  formatPercent,
  formatRoas,
  isValidUtcDateString,
  validateDailyPerformanceForm,
} from '../utils/campaignHelpers';
import { getTodayUtcDateString } from '../utils/settingsStorage';

interface PerformanceEntryModalProps {
  campaign: Campaign;
  onClose: () => void;
  onSaved: (record: DailyPerformanceRecord) => Promise<void>;
}

const ZERO_VALUES: DailyPerformanceFormValues = {
  impressions: '0',
  clicks: '0',
  conversions: '0',
  spend: '0',
  revenue: '0',
};

function recordToFormValues(
  record: DailyPerformanceRecord | null,
): DailyPerformanceFormValues {
  if (!record) {
    return { ...ZERO_VALUES };
  }

  return {
    impressions: String(record.impressions),
    clicks: String(record.clicks),
    conversions: String(record.conversions),
    spend: String(record.spend),
    revenue: String(record.revenue),
  };
}

export function PerformanceEntryModal({
  campaign,
  onClose,
  onSaved,
}: PerformanceEntryModalProps) {
  const [selectedDate, setSelectedDate] = useState<string>(() =>
    getTodayUtcDateString(),
  );
  const [values, setValues] = useState<DailyPerformanceFormValues>({
    ...ZERO_VALUES,
  });
  const [errors, setErrors] = useState<DailyPerformanceFormErrors>({});
  const [isLoadingRecord, setIsLoadingRecord] = useState(true);
  const [hasExistingRecord, setHasExistingRecord] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  const requestSeqRef = useRef(0);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !isSaving) {
        onClose();
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isSaving, onClose]);

  useEffect(() => {
    if (!isValidUtcDateString(selectedDate)) {
      return;
    }

    const controller = new AbortController();
    const seq = ++requestSeqRef.current;

    async function loadExistingForDate() {
      try {
        const record = await fetchCampaignPerformanceByDate(
          campaign.id,
          selectedDate,
          controller.signal,
        );
        if (seq !== requestSeqRef.current) {
          return;
        }
        setValues(recordToFormValues(record));
        setHasExistingRecord(record !== null);
        setLoadError(null);
        setErrors({});
      } catch (error) {
        if (
          controller.signal.aborted ||
          (error instanceof DOMException && error.name === 'AbortError')
        ) {
          return;
        }
        if (seq !== requestSeqRef.current) {
          return;
        }
        setLoadError(
          error instanceof Error
            ? error.message
            : 'Failed to load daily metrics.',
        );
      } finally {
        if (seq === requestSeqRef.current) {
          setIsLoadingRecord(false);
        }
      }
    }

    void loadExistingForDate();

    return () => {
      controller.abort();
    };
  }, [campaign.id, selectedDate, reloadNonce]);

  function handleDateChange(nextDate: string) {
    setSelectedDate(nextDate);
    setSaveError(null);
    setLoadError(null);
    setErrors((prev) => {
      const next = { ...prev };
      delete next.date;
      return next;
    });

    if (isValidUtcDateString(nextDate)) {
      setIsLoadingRecord(true);
    } else {
      setIsLoadingRecord(false);
    }
  }

  function handleRetryLoad() {
    if (!isValidUtcDateString(selectedDate)) {
      return;
    }
    setIsLoadingRecord(true);
    setLoadError(null);
    setReloadNonce((n) => n + 1);
  }

  function handleFieldChange<K extends keyof DailyPerformanceFormValues>(
    field: K,
    nextValue: string,
  ) {
    setValues((prev) => ({ ...prev, [field]: nextValue }));
    if (saveError) {
      setSaveError(null);
    }
    if (errors[field]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (isSaving || isLoadingRecord || loadError) {
      return;
    }

    const validationErrors = validateDailyPerformanceForm(selectedDate, values);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    const payload: DailyPerformanceInput = {
      impressions: Number(values.impressions),
      clicks: Number(values.clicks),
      conversions: Number(values.conversions),
      spend: Number(values.spend),
      revenue: Number(values.revenue),
    };

    setIsSaving(true);
    setSaveError(null);

    try {
      const saved = await upsertCampaignPerformance(
        campaign.id,
        selectedDate,
        payload,
      );
      await onSaved(saved);
    } catch (error) {
      setSaveError(
        error instanceof Error
          ? error.message
          : 'Failed to save daily performance metrics.',
      );
    } finally {
      setIsSaving(false);
    }
  }

  const parsedImpressions = Number(values.impressions);
  const parsedClicks = Number(values.clicks);
  const parsedConversions = Number(values.conversions);
  const parsedSpend = Number(values.spend);
  const parsedRevenue = Number(values.revenue);

  const safeImpressions =
    Number.isFinite(parsedImpressions) && parsedImpressions > 0
      ? parsedImpressions
      : 0;
  const safeClicks =
    Number.isFinite(parsedClicks) && parsedClicks > 0 ? parsedClicks : 0;
  const safeConversions =
    Number.isFinite(parsedConversions) && parsedConversions > 0
      ? parsedConversions
      : 0;
  const safeSpend =
    Number.isFinite(parsedSpend) && parsedSpend > 0 ? parsedSpend : 0;
  const safeRevenue =
    Number.isFinite(parsedRevenue) && parsedRevenue >= 0 ? parsedRevenue : 0;

  const previewCtr =
    safeImpressions > 0 ? (safeClicks / safeImpressions) * 100 : 0;
  const previewCpc = safeClicks > 0 ? safeSpend / safeClicks : 0;
  const previewCvr = safeClicks > 0 ? (safeConversions / safeClicks) * 100 : 0;
  const previewCpa = safeConversions > 0 ? safeSpend / safeConversions : 0;
  const previewRoas = safeSpend > 0 ? safeRevenue / safeSpend : 0;

  const inputsDisabled = isLoadingRecord || isSaving || loadError !== null;

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onClick={(event) => {
        if (!isSaving && event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        className="modal-dialog modal-dialog--wide"
        role="dialog"
        aria-modal="true"
        aria-labelledby="performance-modal-title"
      >
        <div className="modal-header">
          <div>
            <h2 id="performance-modal-title" className="modal-title">
              Daily Performance Metrics
            </h2>
            <p className="modal-subtitle">
              {campaign.name} · {campaign.platform} ({campaign.status})
            </p>
          </div>
          <button
            type="button"
            className="modal-close-btn"
            aria-label="Close daily metrics modal"
            disabled={isSaving}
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
          <div className="form-field">
            <label htmlFor="perf-date-input" className="form-label">
              UTC Date <span className="required-mark">*</span>
            </label>
            <div className="date-input-row">
              <Calendar
                size={16}
                className="date-input-icon"
                aria-hidden="true"
              />
              <input
                id="perf-date-input"
                type="date"
                className={
                  errors.date
                    ? 'form-input form-input--with-icon form-input--error'
                    : 'form-input form-input--with-icon'
                }
                value={selectedDate}
                disabled={isSaving}
                onChange={(event) => handleDateChange(event.target.value)}
                aria-invalid={Boolean(errors.date)}
                aria-describedby={errors.date ? 'perf-date-error' : undefined}
              />
            </div>
            {errors.date && (
              <p id="perf-date-error" className="form-error" role="alert">
                {errors.date}
              </p>
            )}
          </div>

          {isLoadingRecord ? (
            <div className="modal-info-banner" role="status" aria-live="polite">
              Loading saved metrics for {selectedDate}...
            </div>
          ) : loadError ? (
            <div className="modal-api-error modal-api-error--row" role="alert">
              <span>{loadError}</span>
              <button
                type="button"
                className="btn btn--secondary btn--sm"
                onClick={handleRetryLoad}
              >
                Retry
              </button>
            </div>
          ) : (
            <div className="modal-info-banner" role="status">
              {hasExistingRecord
                ? `Editing existing record for ${selectedDate}. Saving updates this date.`
                : `No record saved yet for ${selectedDate}. Saving creates a new daily entry.`}
            </div>
          )}

          {saveError && (
            <div className="modal-api-error" role="alert">
              {saveError}
            </div>
          )}

          <div className="form-row form-row--three">
            <div className="form-field">
              <label htmlFor="perf-impressions-input" className="form-label">
                Impressions
              </label>
              <input
                id="perf-impressions-input"
                type="number"
                min="0"
                step="1"
                className={
                  errors.impressions
                    ? 'form-input form-input--error'
                    : 'form-input'
                }
                value={values.impressions}
                disabled={inputsDisabled}
                onChange={(event) =>
                  handleFieldChange('impressions', event.target.value)
                }
                aria-invalid={Boolean(errors.impressions)}
              />
              {errors.impressions && (
                <p className="form-error" role="alert">
                  {errors.impressions}
                </p>
              )}
            </div>

            <div className="form-field">
              <label htmlFor="perf-clicks-input" className="form-label">
                Clicks
              </label>
              <input
                id="perf-clicks-input"
                type="number"
                min="0"
                step="1"
                className={
                  errors.clicks ? 'form-input form-input--error' : 'form-input'
                }
                value={values.clicks}
                disabled={inputsDisabled}
                onChange={(event) =>
                  handleFieldChange('clicks', event.target.value)
                }
                aria-invalid={Boolean(errors.clicks)}
              />
              {errors.clicks && (
                <p className="form-error" role="alert">
                  {errors.clicks}
                </p>
              )}
            </div>

            <div className="form-field">
              <label htmlFor="perf-conversions-input" className="form-label">
                Conversions
              </label>
              <input
                id="perf-conversions-input"
                type="number"
                min="0"
                step="1"
                className={
                  errors.conversions
                    ? 'form-input form-input--error'
                    : 'form-input'
                }
                value={values.conversions}
                disabled={inputsDisabled}
                onChange={(event) =>
                  handleFieldChange('conversions', event.target.value)
                }
                aria-invalid={Boolean(errors.conversions)}
              />
              {errors.conversions && (
                <p className="form-error" role="alert">
                  {errors.conversions}
                </p>
              )}
            </div>
          </div>

          <div className="form-row">
            <div className="form-field">
              <label htmlFor="perf-spend-input" className="form-label">
                Spend (USD)
              </label>
              <input
                id="perf-spend-input"
                type="number"
                min="0"
                step="any"
                className={
                  errors.spend ? 'form-input form-input--error' : 'form-input'
                }
                value={values.spend}
                disabled={inputsDisabled}
                onChange={(event) =>
                  handleFieldChange('spend', event.target.value)
                }
                aria-invalid={Boolean(errors.spend)}
              />
              {errors.spend && (
                <p className="form-error" role="alert">
                  {errors.spend}
                </p>
              )}
            </div>

            <div className="form-field">
              <label htmlFor="perf-revenue-input" className="form-label">
                Revenue (USD)
              </label>
              <input
                id="perf-revenue-input"
                type="number"
                min="0"
                step="any"
                className={
                  errors.revenue ? 'form-input form-input--error' : 'form-input'
                }
                value={values.revenue}
                disabled={inputsDisabled}
                onChange={(event) =>
                  handleFieldChange('revenue', event.target.value)
                }
                aria-invalid={Boolean(errors.revenue)}
              />
              {errors.revenue && (
                <p className="form-error" role="alert">
                  {errors.revenue}
                </p>
              )}
            </div>
          </div>

          <div className="perf-preview-strip" aria-label="Calculated metrics preview">
            <div className="perf-preview-item">
              <span className="perf-preview-label">CTR</span>
              <span className="perf-preview-val">{formatPercent(previewCtr)}</span>
            </div>
            <div className="perf-preview-item">
              <span className="perf-preview-label">CPC</span>
              <span className="perf-preview-val">
                {formatCurrencyDecimal(previewCpc)}
              </span>
            </div>
            <div className="perf-preview-item">
              <span className="perf-preview-label">CVR</span>
              <span className="perf-preview-val">{formatPercent(previewCvr)}</span>
            </div>
            <div className="perf-preview-item">
              <span className="perf-preview-label">CPA</span>
              <span className="perf-preview-val">
                {formatCurrencyDecimal(previewCpa)}
              </span>
            </div>
            <div className="perf-preview-item">
              <span className="perf-preview-label">ROAS</span>
              <span className="perf-preview-val">{formatRoas(previewRoas)}</span>
            </div>
          </div>

          <div className="modal-footer">
            <button
              type="button"
              className="btn btn--secondary"
              disabled={isSaving}
              onClick={onClose}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn--primary"
              disabled={inputsDisabled}
            >
              {isSaving ? 'Saving...' : 'Save Daily Metrics'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
