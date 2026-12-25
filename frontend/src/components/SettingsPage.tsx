import { useState } from 'react';
import { Database, RotateCcw, Save } from 'lucide-react';
import { REPORTING_PERIOD_OPTIONS } from '../data/mockData';
import type {
  AppSettings,
  BackendHealthStatus,
  ReportingPeriodPreset,
} from '../types';
import { Header } from './Header';

interface SettingsPageProps {
  settings: AppSettings;
  health: BackendHealthStatus | null;
  onSaveSettings: (nextSettings: AppSettings) => void;
  onResetSettings: () => void;
  onRefreshHealth: () => void;
}

export function SettingsPage({
  settings,
  health,
  onSaveSettings,
  onResetSettings,
  onRefreshHealth,
}: SettingsPageProps) {
  const [accountName, setAccountName] = useState(settings.accountName);
  const [defaultPeriod, setDefaultPeriod] = useState<ReportingPeriodPreset>(
    settings.defaultReportingPeriod,
  );
  const [nameError, setNameError] = useState<string | null>(null);

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const trimmedName = accountName.trim();
    if (trimmedName.length === 0) {
      setNameError('Account display name is required.');
      return;
    }

    setNameError(null);
    onSaveSettings({
      accountName: trimmedName,
      defaultReportingPeriod: defaultPeriod,
    });
  }

  function handleResetDefaults() {
    setNameError(null);
    onResetSettings();
    setAccountName('Acme Digital');
    setDefaultPeriod('14d');
  }

  return (
    <div className="dashboard-content">
      <Header
        title="Workspace Settings"
        subtitle="Configure your workspace account display name and default reporting window."
        badgeLabel="Browser Preferences"
        accountName={settings.accountName}
      />

      <div className="analytics-two-col">
        <section
          className="panel-card"
          aria-labelledby="workspace-preferences-title"
        >
          <div className="panel-header">
            <div>
              <h2 id="workspace-preferences-title" className="panel-title">
                Reporting &amp; Display Preferences
              </h2>
              <p className="panel-subtitle">
                Saved locally in this browser and applied immediately across
                Overview, Campaigns, and Analytics.
              </p>
            </div>
          </div>

          <form
            className="settings-form"
            noValidate
            onSubmit={handleSubmit}
          >
            <div className="form-field">
              <label htmlFor="settings-account-name" className="form-label">
                Account Display Name <span className="required-mark">*</span>
              </label>
              <input
                id="settings-account-name"
                type="text"
                className={
                  nameError ? 'form-input form-input--error' : 'form-input'
                }
                value={accountName}
                placeholder="e.g., Acme Digital"
                onChange={(event) => {
                  setAccountName(event.target.value);
                  if (nameError) setNameError(null);
                }}
                aria-invalid={Boolean(nameError)}
              />
              {nameError && (
                <p className="form-error" role="alert">
                  {nameError}
                </p>
              )}
            </div>

            <div className="form-field">
              <label htmlFor="settings-default-period" className="form-label">
                Default Reporting Period
              </label>
              <select
                id="settings-default-period"
                className="form-select"
                value={defaultPeriod}
                onChange={(event) =>
                  setDefaultPeriod(event.target.value as ReportingPeriodPreset)
                }
              >
                {REPORTING_PERIOD_OPTIONS.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.label}
                  </option>
                ))}
              </select>
              <p className="settings-field-hint">
                Applied on startup and whenever you click Reset Filters on
                Overview or Analytics.
              </p>
            </div>

            <div className="settings-actions">
              <button
                type="button"
                className="btn btn--secondary"
                onClick={handleResetDefaults}
              >
                <RotateCcw size={15} aria-hidden="true" />
                Reset to Defaults
              </button>
              <button type="submit" className="btn btn--primary">
                <Save size={15} aria-hidden="true" />
                Save Settings
              </button>
            </div>
          </form>
        </section>

        <section className="panel-card" aria-labelledby="backend-status-title">
          <div className="panel-header">
            <div>
              <h2 id="backend-status-title" className="panel-title">
                Backend &amp; Storage Status
              </h2>
              <p className="panel-subtitle">
                Live health status reported by the Express API.
              </p>
            </div>
            <button
              type="button"
              className="btn btn--secondary btn--sm"
              onClick={onRefreshHealth}
            >
              Refresh Status
            </button>
          </div>

          <div className="settings-info-list">
            <div className="settings-info-row">
              <span className="settings-info-label">API Connection</span>
              <span className="settings-info-value">
                {health ? (
                  <span className="status-badge status-badge--active">
                    <span className="status-dot" aria-hidden="true" />
                    Connected ({health.status})
                  </span>
                ) : (
                  <span className="status-badge status-badge--paused">
                    <span className="status-dot" aria-hidden="true" />
                    Unavailable
                  </span>
                )}
              </span>
            </div>

            <div className="settings-info-row">
              <span className="settings-info-label">Active Storage Driver</span>
              <span className="settings-info-value">
                <Database size={14} aria-hidden="true" />
                {health?.storage === 'prisma-postgres'
                  ? 'PostgreSQL (Prisma 6)'
                  : health?.storage === 'sqlite'
                    ? 'Local SQLite (node:sqlite)'
                    : 'Unknown'}
              </span>
            </div>

            <div className="settings-info-row">
              <span className="settings-info-label">Demo Seed Policy</span>
              <span className="settings-info-value">
                Seeds once on fresh local DB; never overwrites real data or
                reseeds an emptied DB.
              </span>
            </div>

            <div className="settings-info-row">
              <span className="settings-info-label">Preferences Storage</span>
              <span className="settings-info-value">
                Browser <code>localStorage</code> (no user authentication in
                this phase)
              </span>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
