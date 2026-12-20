import type { Campaign, CampaignStatus } from '../types';

interface CampaignTableProps {
  campaigns: Campaign[];
}

const currencyFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
});

const numberFormatter = new Intl.NumberFormat('en-US');

const STATUS_CLASS_MAP: Record<CampaignStatus, string> = {
  Active: 'status-badge status-badge--active',
  Paused: 'status-badge status-badge--paused',
  Completed: 'status-badge status-badge--completed',
};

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
            Showing {campaigns.length} sample campaigns across active, paused,
            and completed statuses.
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
            {campaigns.map((campaign) => (
              <tr key={campaign.id}>
                <td>
                  <div className="campaign-name-cell">
                    <span className="campaign-name">{campaign.name}</span>
                    <span className="campaign-channel">{campaign.channel}</span>
                  </div>
                </td>
                <td>
                  <span className={STATUS_CLASS_MAP[campaign.status]}>
                    <span className="status-dot" aria-hidden="true" />
                    {campaign.status}
                  </span>
                </td>
                <td className="num-col">
                  {currencyFormatter.format(campaign.budget)}
                </td>
                <td className="num-col">
                  {currencyFormatter.format(campaign.spend)}
                </td>
                <td className="num-col">
                  {numberFormatter.format(campaign.clicks)}
                </td>
                <td className="num-col">
                  {numberFormatter.format(campaign.conversions)}
                </td>
                <td className="num-col roas-cell">
                  {campaign.roas.toFixed(1)}x
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
