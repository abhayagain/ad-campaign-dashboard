import { useState } from 'react';
import {
  Archive,
  BarChart2,
  Pause,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  PLATFORM_FILTER_OPTIONS,
  STATUS_FILTER_OPTIONS,
} from '../data/mockData';
import type {
  Campaign,
  CampaignPayload,
  CampaignStatus,
  CampaignStatusFilter,
  DailyPerformanceRecord,
  PlatformFilter,
} from '../types';
import {
  filterCampaigns,
  formatCurrency,
  formatCurrencyDecimal,
  formatNumber,
  formatRoas,
} from '../utils/campaignHelpers';
import { CampaignFormModal } from './CampaignFormModal';
import { DeleteCampaignModal } from './DeleteCampaignModal';
import { Header } from './Header';
import { PerformanceEntryModal } from './PerformanceEntryModal';
import { StatusBadge } from './StatusBadge';

interface CampaignManagementPageProps {
  campaigns: Campaign[];
  accountName: string;
  badgeLabel: string;
  isLoading: boolean;
  errorMessage: string | null;
  onRetry: () => void;
  onCreateCampaign: (payload: CampaignPayload) => Promise<void>;
  onUpdateCampaign: (
    campaignId: string,
    payload: CampaignPayload,
  ) => Promise<void>;
  onChangeStatus: (
    campaign: Campaign,
    nextStatus: CampaignStatus,
  ) => Promise<void>;
  onDeleteCampaign: (campaign: Campaign) => Promise<void>;
  onPerformanceSaved: (
    campaign: Campaign,
    record: DailyPerformanceRecord,
  ) => Promise<void>;
}

export function CampaignManagementPage({
  campaigns,
  accountName,
  badgeLabel,
  isLoading,
  errorMessage,
  onRetry,
  onCreateCampaign,
  onUpdateCampaign,
  onChangeStatus,
  onDeleteCampaign,
  onPerformanceSaved,
}: CampaignManagementPageProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<CampaignStatusFilter>('All');
  const [platformFilter, setPlatformFilter] = useState<PlatformFilter>('All');
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingCampaign, setEditingCampaign] = useState<Campaign | null>(null);
  const [deletingCampaign, setDeletingCampaign] = useState<Campaign | null>(
    null,
  );
  const [metricsCampaign, setMetricsCampaign] = useState<Campaign | null>(null);
  const [busyCampaignId, setBusyCampaignId] = useState<string | null>(null);

  const filteredCampaigns = filterCampaigns(
    campaigns,
    searchQuery,
    statusFilter,
    platformFilter,
  );

  function getStatusCount(status: CampaignStatusFilter): number {
    const platformScoped =
      platformFilter === 'All'
        ? campaigns
        : campaigns.filter((c) => c.platform === platformFilter);

    if (status === 'All') {
      return platformScoped.length;
    }
    return platformScoped.filter((campaign) => campaign.status === status)
      .length;
  }

  function handleOpenCreateModal() {
    setEditingCampaign(null);
    setIsFormOpen(true);
  }

  function handleOpenEditModal(campaign: Campaign) {
    setEditingCampaign(campaign);
    setIsFormOpen(true);
  }

  function handleCloseFormModal() {
    setIsFormOpen(false);
    setEditingCampaign(null);
  }

  async function handleSaveCampaign(
    payload: CampaignPayload,
    editingCampaignId?: string,
  ): Promise<void> {
    if (editingCampaignId) {
      await onUpdateCampaign(editingCampaignId, payload);
    } else {
      await onCreateCampaign(payload);
    }
    handleCloseFormModal();
  }

  async function handleRowStatusChange(
    campaign: Campaign,
    nextStatus: CampaignStatus,
  ): Promise<void> {
    if (busyCampaignId === campaign.id) {
      return;
    }

    setBusyCampaignId(campaign.id);
    try {
      await onChangeStatus(campaign, nextStatus);
    } finally {
      setBusyCampaignId(null);
    }
  }

  async function handleConfirmDelete(campaign: Campaign): Promise<void> {
    await onDeleteCampaign(campaign);
    setDeletingCampaign(null);
  }

  function handleResetFilters() {
    setSearchQuery('');
    setStatusFilter('All');
    setPlatformFilter('All');
  }

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    statusFilter !== 'All' ||
    platformFilter !== 'All';

  return (
    <div className="dashboard-content">
      <Header
        title="Campaign Management"
        subtitle="Create, edit, archive, and record daily performance metrics for your advertising campaigns."
        badgeLabel={badgeLabel}
        accountName={accountName}
        actions={
          <button
            type="button"
            className="btn btn--primary"
            disabled={isLoading}
            onClick={handleOpenCreateModal}
          >
            <Plus size={16} aria-hidden="true" />
            Create Campaign
          </button>
        }
      />

      <section className="panel-card" aria-label="Campaign controls and list">
        <div className="management-toolbar">
          <div className="management-toolbar-inputs">
            <div className="search-input-wrap">
              <Search
                size={16}
                className="search-input-icon"
                aria-hidden="true"
              />
              <input
                type="search"
                className="search-input"
                placeholder="Search campaigns by name..."
                aria-label="Search campaigns by name"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
              />
              {searchQuery !== '' && (
                <button
                  type="button"
                  className="search-clear-btn"
                  aria-label="Clear search query"
                  onClick={() => setSearchQuery('')}
                >
                  <X size={14} aria-hidden="true" />
                </button>
              )}
            </div>

            <select
              className="filter-control filter-control--inline"
              aria-label="Filter campaigns by platform"
              value={platformFilter}
              onChange={(event) =>
                setPlatformFilter(event.target.value as PlatformFilter)
              }
            >
              {PLATFORM_FILTER_OPTIONS.map((platform) => (
                <option key={platform} value={platform}>
                  {platform === 'All' ? 'All Platforms' : platform}
                </option>
              ))}
            </select>

            {hasActiveFilters && (
              <button
                type="button"
                className="btn btn--secondary btn--sm"
                onClick={handleResetFilters}
              >
                <RotateCcw size={14} aria-hidden="true" />
                Reset
              </button>
            )}
          </div>

          <div
            className="status-filter-group"
            role="group"
            aria-label="Filter campaigns by status"
          >
            {STATUS_FILTER_OPTIONS.map((option) => {
              const isSelected = statusFilter === option;
              return (
                <button
                  key={option}
                  type="button"
                  className={
                    isSelected
                      ? 'filter-pill filter-pill--active'
                      : 'filter-pill'
                  }
                  aria-pressed={isSelected}
                  onClick={() => setStatusFilter(option)}
                >
                  <span>{option}</span>
                  <span className="filter-pill-count">
                    {getStatusCount(option)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {isLoading ? (
          <div className="api-state-box" role="status" aria-live="polite">
            <p className="api-state-title">Loading campaigns...</p>
            <p className="api-state-subtitle">
              Fetching campaign records and lifetime performance from the backend.
            </p>
          </div>
        ) : errorMessage ? (
          <div className="api-state-box api-state-box--error" role="alert">
            <p className="api-state-title">Failed to load campaigns</p>
            <p className="api-state-subtitle">{errorMessage}</p>
            <div className="api-state-actions">
              <button
                type="button"
                className="btn btn--secondary"
                onClick={onRetry}
              >
                Retry
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="table-results-bar">
              <span className="table-results-count">
                Showing {filteredCampaigns.length} of {campaigns.length}{' '}
                campaign{campaigns.length === 1 ? '' : 's'}
              </span>
            </div>

            {filteredCampaigns.length === 0 ? (
              <div className="empty-state">
                <p className="empty-state-title">
                  {campaigns.length === 0
                    ? 'No campaigns found in database'
                    : 'No matching campaigns found'}
                </p>
                <p className="empty-state-subtitle">
                  {campaigns.length === 0
                    ? 'Create your first campaign to track budgets, platforms, and daily metrics.'
                    : 'Try adjusting your search term, platform, or status filter.'}
                </p>
                <div className="empty-state-actions">
                  {hasActiveFilters && (
                    <button
                      type="button"
                      className="btn btn--secondary"
                      onClick={handleResetFilters}
                    >
                      Clear Filters
                    </button>
                  )}
                  {campaigns.length === 0 && (
                    <button
                      type="button"
                      className="btn btn--primary"
                      onClick={handleOpenCreateModal}
                    >
                      <Plus size={16} aria-hidden="true" />
                      Create Campaign
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="table-scroll">
                <table className="campaign-table campaign-table--management">
                  <thead>
                    <tr>
                      <th scope="col">Campaign Name</th>
                      <th scope="col">Platform</th>
                      <th scope="col">Objective</th>
                      <th scope="col">Status</th>
                      <th scope="col" className="num-col">
                        Budget
                      </th>
                      <th scope="col" className="num-col">
                        Spend
                      </th>
                      <th scope="col" className="num-col">
                        Clicks
                      </th>
                      <th scope="col" className="num-col">
                        Conversions
                      </th>
                      <th scope="col" className="num-col">
                        ROAS
                      </th>
                      <th scope="col" className="actions-col">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredCampaigns.map((campaign) => {
                      const isRowBusy = busyCampaignId === campaign.id;

                      return (
                        <tr key={campaign.id}>
                          <td>
                            <span className="campaign-name">
                              {campaign.name}
                            </span>
                          </td>
                          <td>{campaign.platform}</td>
                          <td>{campaign.objective}</td>
                          <td>
                            <StatusBadge status={campaign.status} />
                          </td>
                          <td className="num-col">
                            {formatCurrency(campaign.budget)}
                          </td>
                          <td className="num-col">
                            {formatCurrencyDecimal(campaign.spend)}
                          </td>
                          <td className="num-col">
                            {formatNumber(campaign.clicks)}
                          </td>
                          <td className="num-col">
                            {formatNumber(campaign.conversions)}
                          </td>
                          <td className="num-col roas-cell">
                            {formatRoas(campaign.roas)}
                          </td>
                          <td className="actions-col">
                            <div className="row-actions">
                              <button
                                type="button"
                                className="action-btn action-btn--blue"
                                disabled={isRowBusy}
                                onClick={() => setMetricsCampaign(campaign)}
                                title={`Record daily metrics for ${campaign.name}`}
                                aria-label={`Record daily metrics for ${campaign.name}`}
                              >
                                <BarChart2 size={14} aria-hidden="true" />
                                <span>Metrics</span>
                              </button>

                              <button
                                type="button"
                                className="action-btn action-btn--icon"
                                disabled={isRowBusy}
                                onClick={() => handleOpenEditModal(campaign)}
                                title={`Edit ${campaign.name}`}
                                aria-label={`Edit ${campaign.name}`}
                              >
                                <Pencil size={14} aria-hidden="true" />
                              </button>

                              {campaign.status === 'Active' && (
                                <button
                                  type="button"
                                  className="action-btn action-btn--icon action-btn--amber"
                                  disabled={isRowBusy}
                                  onClick={() =>
                                    void handleRowStatusChange(
                                      campaign,
                                      'Paused',
                                    )
                                  }
                                  title={`Pause ${campaign.name}`}
                                  aria-label={`Pause ${campaign.name}`}
                                >
                                  <Pause size={14} aria-hidden="true" />
                                </button>
                              )}

                              {campaign.status === 'Paused' && (
                                <button
                                  type="button"
                                  className="action-btn action-btn--icon action-btn--blue"
                                  disabled={isRowBusy}
                                  onClick={() =>
                                    void handleRowStatusChange(
                                      campaign,
                                      'Active',
                                    )
                                  }
                                  title={`Resume ${campaign.name}`}
                                  aria-label={`Resume ${campaign.name}`}
                                >
                                  <Play size={14} aria-hidden="true" />
                                </button>
                              )}

                              {campaign.status === 'Archived' ? (
                                <button
                                  type="button"
                                  className="action-btn action-btn--icon action-btn--blue"
                                  disabled={isRowBusy}
                                  onClick={() =>
                                    void handleRowStatusChange(
                                      campaign,
                                      'Paused',
                                    )
                                  }
                                  title={`Restore ${campaign.name}`}
                                  aria-label={`Restore ${campaign.name}`}
                                >
                                  <RotateCcw size={14} aria-hidden="true" />
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  className="action-btn action-btn--icon"
                                  disabled={isRowBusy}
                                  onClick={() =>
                                    void handleRowStatusChange(
                                      campaign,
                                      'Archived',
                                    )
                                  }
                                  title={`Archive ${campaign.name}`}
                                  aria-label={`Archive ${campaign.name}`}
                                >
                                  <Archive size={14} aria-hidden="true" />
                                </button>
                              )}

                              <button
                                type="button"
                                className="action-btn action-btn--icon action-btn--danger"
                                disabled={isRowBusy}
                                onClick={() => setDeletingCampaign(campaign)}
                                title={`Delete ${campaign.name}`}
                                aria-label={`Delete ${campaign.name}`}
                              >
                                <Trash2 size={14} aria-hidden="true" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </section>

      {isFormOpen && (
        <CampaignFormModal
          editingCampaign={editingCampaign}
          onClose={handleCloseFormModal}
          onSave={handleSaveCampaign}
        />
      )}

      {metricsCampaign && (
        <PerformanceEntryModal
          campaign={metricsCampaign}
          onClose={() => setMetricsCampaign(null)}
          onSaved={async (record) => {
            await onPerformanceSaved(metricsCampaign, record);
            setMetricsCampaign(null);
          }}
        />
      )}

      {deletingCampaign && (
        <DeleteCampaignModal
          campaign={deletingCampaign}
          onCancel={() => setDeletingCampaign(null)}
          onConfirm={handleConfirmDelete}
        />
      )}
    </div>
  );
}
