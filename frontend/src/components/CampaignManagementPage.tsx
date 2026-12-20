import { useState } from 'react';
import {
  Building2,
  Pause,
  Pencil,
  Play,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { STATUS_FILTER_OPTIONS } from '../data/mockData';
import type {
  Campaign,
  CampaignPayload,
  CampaignStatusFilter,
} from '../types';
import {
  filterCampaigns,
  formatCurrency,
  formatNumber,
  formatRoas,
} from '../utils/campaignHelpers';
import { CampaignFormModal } from './CampaignFormModal';
import { DeleteCampaignModal } from './DeleteCampaignModal';
import { StatusBadge } from './StatusBadge';

interface CampaignManagementPageProps {
  campaigns: Campaign[];
  accountName: string;
  onCreateCampaign: (payload: CampaignPayload) => void;
  onUpdateCampaign: (campaignId: string, payload: CampaignPayload) => void;
  onToggleStatus: (campaign: Campaign) => void;
  onDeleteCampaign: (campaign: Campaign) => void;
}

export function CampaignManagementPage({
  campaigns,
  accountName,
  onCreateCampaign,
  onUpdateCampaign,
  onToggleStatus,
  onDeleteCampaign,
}: CampaignManagementPageProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<CampaignStatusFilter>('All');
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingCampaign, setEditingCampaign] = useState<Campaign | null>(null);
  const [deletingCampaign, setDeletingCampaign] = useState<Campaign | null>(
    null,
  );

  const filteredCampaigns = filterCampaigns(
    campaigns,
    searchQuery,
    statusFilter,
  );

  function getStatusCount(status: CampaignStatusFilter): number {
    if (status === 'All') {
      return campaigns.length;
    }
    return campaigns.filter((campaign) => campaign.status === status).length;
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

  function handleSaveCampaign(
    payload: CampaignPayload,
    editingCampaignId?: string,
  ) {
    if (editingCampaignId) {
      onUpdateCampaign(editingCampaignId, payload);
    } else {
      onCreateCampaign(payload);
    }
    handleCloseFormModal();
  }

  function handleConfirmDelete(campaign: Campaign) {
    onDeleteCampaign(campaign);
    setDeletingCampaign(null);
  }

  function handleResetFilters() {
    setSearchQuery('');
    setStatusFilter('All');
  }

  const hasActiveFilters = searchQuery.trim() !== '' || statusFilter !== 'All';

  return (
    <div className="dashboard-content">
      <header className="dashboard-header">
        <div className="header-title-group">
          <div className="header-kicker-row">
            <span className="sample-pill">Session State Only</span>
          </div>
          <h1 className="header-title">Campaign Management</h1>
          <p className="header-subtitle">
            Create, edit, pause, and manage your advertising campaigns. Changes
            persist only while this browser session remains open.
          </p>
        </div>

        <div className="header-actions-group">
          <div className="header-meta-chip">
            <Building2
              size={15}
              className="header-meta-icon"
              aria-hidden="true"
            />
            <span className="header-meta-label">Account:</span>
            <span className="header-meta-value">{accountName}</span>
          </div>

          <button
            type="button"
            className="btn btn--primary"
            onClick={handleOpenCreateModal}
          >
            <Plus size={16} aria-hidden="true" />
            Create Campaign
          </button>
        </div>
      </header>

      <section className="panel-card" aria-label="Campaign controls and list">
        <div className="management-toolbar">
          <div className="search-input-wrap">
            <Search size={16} className="search-input-icon" aria-hidden="true" />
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

        <div className="table-results-bar">
          <span className="table-results-count">
            Showing {filteredCampaigns.length} of {campaigns.length} campaign
            {campaigns.length === 1 ? '' : 's'}
          </span>
        </div>

        {filteredCampaigns.length === 0 ? (
          <div className="empty-state">
            <p className="empty-state-title">
              {campaigns.length === 0
                ? 'No campaigns in this session'
                : 'No matching campaigns found'}
            </p>
            <p className="empty-state-subtitle">
              {campaigns.length === 0
                ? 'Create your first campaign to manage budgets, platforms, and statuses.'
                : 'Try adjusting your search term or status filter to view campaigns.'}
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
                  <th scope="col">Advertising Platform</th>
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
                {filteredCampaigns.map((campaign) => (
                  <tr key={campaign.id}>
                    <td>
                      <span className="campaign-name">{campaign.name}</span>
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
                      {formatCurrency(campaign.spend)}
                    </td>
                    <td className="num-col">{formatNumber(campaign.clicks)}</td>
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
                          className="action-btn"
                          onClick={() => handleOpenEditModal(campaign)}
                          aria-label={`Edit ${campaign.name}`}
                        >
                          <Pencil size={14} aria-hidden="true" />
                          <span>Edit</span>
                        </button>

                        {campaign.status === 'Active' && (
                          <button
                            type="button"
                            className="action-btn action-btn--amber"
                            onClick={() => onToggleStatus(campaign)}
                            aria-label={`Pause ${campaign.name}`}
                          >
                            <Pause size={14} aria-hidden="true" />
                            <span>Pause</span>
                          </button>
                        )}

                        {campaign.status === 'Paused' && (
                          <button
                            type="button"
                            className="action-btn action-btn--blue"
                            onClick={() => onToggleStatus(campaign)}
                            aria-label={`Resume ${campaign.name}`}
                          >
                            <Play size={14} aria-hidden="true" />
                            <span>Resume</span>
                          </button>
                        )}

                        <button
                          type="button"
                          className="action-btn action-btn--danger"
                          onClick={() => setDeletingCampaign(campaign)}
                          aria-label={`Delete ${campaign.name}`}
                        >
                          <Trash2 size={14} aria-hidden="true" />
                          <span>Delete</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {isFormOpen && (
        <CampaignFormModal
          editingCampaign={editingCampaign}
          onClose={handleCloseFormModal}
          onSave={handleSaveCampaign}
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
