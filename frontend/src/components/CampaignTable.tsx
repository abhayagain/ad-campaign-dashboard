import type { Campaign } from '../types';
import {
  formatCurrency,
  formatNumber,
  formatRoas,
} from '../utils/campaignHelpers';
import { StatusBadge } from './StatusBadge';

interface CampaignTableProps {
  campaigns: Campaign[];
}

export function CampaignTable({ campaigns }: CampaignTableProps) {
  return (
    <section className="panel-card" aria-labelledby="campaign-table-title">
      <div className="panel-header">
        <div>
          <div className="panel-title-row">
            <h2 id="campaign-table-title" className="panel-title">
              Campaigns
            </h2>
            <span className="sample-pill">Sample Data</span>
          </div>
          <p className="panel-subtitle">
            Showing {campaigns.length} campaign{campaigns.length === 1 ? '' : 's'}{' '}
            across active, paused, and completed statuses.
          </p>
        </div>
      </div>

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
            {campaigns.length === 0 ? (
              <tr>
                <td colSpan={7} className="table-empty-cell">
                  No campaigns currently in this session. Open Campaigns to
                  create one.
                </td>
              </tr>
            ) : (
              campaigns.map((campaign) => (
                <tr key={campaign.id}>
                  <td>
                    <div className="campaign-name-cell">
                      <span className="campaign-name">{campaign.name}</span>
                      <span className="campaign-channel">
                        {campaign.platform}
                      </span>
                    </div>
                  </td>
                  <td>
                    <StatusBadge status={campaign.status} />
                  </td>
                  <td className="num-col">
                    {formatCurrency(campaign.budget)}
                  </td>
                  <td className="num-col">{formatCurrency(campaign.spend)}</td>
                  <td className="num-col">{formatNumber(campaign.clicks)}</td>
                  <td className="num-col">
                    {formatNumber(campaign.conversions)}
                  </td>
                  <td className="num-col roas-cell">
                    {formatRoas(campaign.roas)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
