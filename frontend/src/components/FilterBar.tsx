import { RotateCcw, Search, X } from 'lucide-react';
import {
  PLATFORM_FILTER_OPTIONS,
  REPORTING_PERIOD_OPTIONS,
  STATUS_FILTER_OPTIONS,
} from '../data/mockData';
import type {
  CampaignStatusFilter,
  PlatformFilter,
  ReportingPeriodPreset,
  SharedFilters,
} from '../types';
import { getDateRangeForPreset } from '../utils/settingsStorage';

interface FilterBarProps {
  filters: SharedFilters;
  onChange: (nextFilters: SharedFilters) => void;
  onReset: () => void;
}

export function FilterBar({ filters, onChange, onReset }: FilterBarProps) {
  const isInvalidDateRange =
    filters.from !== '' && filters.to !== '' && filters.from > filters.to;

  function handlePresetClick(preset: ReportingPeriodPreset) {
    const range = getDateRangeForPreset(preset);
    onChange({
      ...filters,
      preset,
      from: range.from,
      to: range.to,
    });
  }

  return (
    <section className="filter-bar-card" aria-label="Report filters">
      <div className="filter-bar-top">
        <div
          className="preset-group"
          role="group"
          aria-label="Date range presets"
        >
          {REPORTING_PERIOD_OPTIONS.map((option) => {
            const isSelected = filters.preset === option.id;
            return (
              <button
                key={option.id}
                type="button"
                className={
                  isSelected
                    ? 'filter-pill filter-pill--active'
                    : 'filter-pill'
                }
                aria-pressed={isSelected}
                onClick={() => handlePresetClick(option.id)}
              >
                {option.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          className="btn btn--secondary btn--sm"
          onClick={onReset}
        >
          <RotateCcw size={14} aria-hidden="true" />
          Reset Filters
        </button>
      </div>

      <div className="filter-bar-controls">
        <div className="filter-field">
          <label htmlFor="filter-from-date" className="filter-field-label">
            From (UTC)
          </label>
          <input
            id="filter-from-date"
            type="date"
            className={
              isInvalidDateRange
                ? 'filter-control filter-control--error'
                : 'filter-control'
            }
            value={filters.from}
            onChange={(event) =>
              onChange({
                ...filters,
                preset: 'custom',
                from: event.target.value,
              })
            }
          />
        </div>

        <div className="filter-field">
          <label htmlFor="filter-to-date" className="filter-field-label">
            To (UTC)
          </label>
          <input
            id="filter-to-date"
            type="date"
            className={
              isInvalidDateRange
                ? 'filter-control filter-control--error'
                : 'filter-control'
            }
            value={filters.to}
            onChange={(event) =>
              onChange({
                ...filters,
                preset: 'custom',
                to: event.target.value,
              })
            }
          />
        </div>

        <div className="filter-field">
          <label htmlFor="filter-platform" className="filter-field-label">
            Platform
          </label>
          <select
            id="filter-platform"
            className="filter-control"
            value={filters.platform}
            onChange={(event) =>
              onChange({
                ...filters,
                platform: event.target.value as PlatformFilter,
              })
            }
          >
            {PLATFORM_FILTER_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option === 'All' ? 'All Platforms' : option}
              </option>
            ))}
          </select>
        </div>

        <div className="filter-field">
          <label htmlFor="filter-status" className="filter-field-label">
            Status
          </label>
          <select
            id="filter-status"
            className="filter-control"
            value={filters.status}
            onChange={(event) =>
              onChange({
                ...filters,
                status: event.target.value as CampaignStatusFilter,
              })
            }
          >
            {STATUS_FILTER_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option === 'All' ? 'All Statuses' : option}
              </option>
            ))}
          </select>
        </div>

        <div className="filter-field filter-field--search">
          <label htmlFor="filter-search" className="filter-field-label">
            Campaign Name
          </label>
          <div className="search-input-wrap search-input-wrap--full">
            <Search size={15} className="search-input-icon" aria-hidden="true" />
            <input
              id="filter-search"
              type="search"
              className="search-input"
              placeholder="Search campaigns..."
              value={filters.search}
              onChange={(event) =>
                onChange({
                  ...filters,
                  search: event.target.value,
                })
              }
            />
            {filters.search !== '' && (
              <button
                type="button"
                className="search-clear-btn"
                aria-label="Clear campaign search"
                onClick={() => onChange({ ...filters, search: '' })}
              >
                <X size={14} aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </div>

      {isInvalidDateRange && (
        <p className="filter-error-note" role="alert">
          Start date &ldquo;From&rdquo; cannot be later than &ldquo;To&rdquo;.
        </p>
      )}
    </section>
  );
}
