import type { AnalyticsCampaignRow } from '../types';
import {
  formatCurrency,
  formatCurrencyDecimal,
  formatNumber,
  formatRoas,
} from '../utils/campaignHelpers';
import { StatusBadge } from './StatusBadge';

interface CampaignTableProps {
  campaigns: AnalyticsCampaignRow[];
  isLoading: boolean;
  errorMessage: string | null;
  onRetry: () => void;
  hasActiveFilters: boolean;
  onResetFilters: () => void;
  onOpenCampaigns: () => void;
}

export function CampaignTable({
  campaigns,
  isLoading,
  errorMessage,
  onRetry,
  hasActiveFilters,
  onResetFilters,
  onOpenCampaigns,
}: CampaignTableProps) {
  return (
    <section className="panel-card" aria-labelledby="campaign-table-title">
      <div className="panel-header">
        <div>
          <h2 id="campaign-table-title" className="panel-title">
            Campaigns in Period
          </h2>
          <p className="panel-subtitle">
            {isLoading
              ? 'Loading campaigns...'
              : errorMessage
                ? 'Unable to load campaigns.'
                : `Showing ${campaigns.length} campaign${campaigns.length === 1 ? '' : 's'} for the selected filters.`}
          </p>
        </div>
      </div>

      {isLoading ? (
        <div className="api-state-box" role="status" aria-live="polite">
          <p className="api-state-title">Loading campaigns...</p>
          <p className="api-state-subtitle">
            Fetching campaign records and period totals from the backend.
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
      ) : campaigns.length === 0 ? (
        <div className="empty-state">
          <p className="empty-state-title">
            {hasActiveFilters
              ? 'No campaigns match the active filters'
              : 'No campaigns yet'}
          </p>
          <p className="empty-state-subtitle">
            {hasActiveFilters
              ? 'Try clearing or widening your date range, platform, status, or search filter.'
              : 'Open Campaign Management to create your first campaign.'}
          </p>
          <div className="empty-state-actions">
            {hasActiveFilters && (
              <button
                type="button"
                className="btn btn--secondary"
                onClick={onResetFilters}
              >
                Reset Filters
              </button>
            )}
            <button
              type="button"
              className="btn btn--primary"
              onClick={onOpenCampaigns}
            >
              Go to Campaigns
            </button>
          </div>
        </div>
      ) : (
        <div className="table-scroll">
          <table className="campaign-table">
            <thead>
              <tr>
                <th scope="col">Campaign Name</th>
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
              </tr>
            </thead>
            <tbody>
              {campaigns.map((campaign) => (
                <tr key={campaign.id}>
                  <td>
                    <div className="campaign-name-cell">
                      <span className="campaign-name">{campaign.name}</span>
                      <span className="campaign-channel">
                        {campaign.platform} · {campaign.objective}
                      </span>
                    </div>
                  </td>
                  <td>
                    <StatusBadge status={campaign.status} />
                  </td>
                  <td className="num-col">
                    {formatCurrency(campaign.budget)}
                  </td>
                  <td className="num-col">
                    {formatCurrencyDecimal(campaign.spend)}
                  </td>
                  <td className="num-col">{formatNumber(campaign.clicks)}</td>
                  <td className="num-col">
                    {formatNumber(campaign.conversions)}
                  </td>
                  <td className="num-col roas-cell">
                    {formatRoas(campaign.roas)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
