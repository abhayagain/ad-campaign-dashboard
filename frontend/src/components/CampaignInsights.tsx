import { AlertCircle, AlertTriangle, CheckCircle2 } from 'lucide-react';
import type { AnalyticsCampaignRow, Campaign } from '../types';
import { formatCurrencyDecimal } from '../utils/campaignHelpers';

interface CampaignInsightsProps {
  allCampaigns: Campaign[];
  periodCampaigns: AnalyticsCampaignRow[];
  isLoading: boolean;
  errorMessage: string | null;
}

interface BudgetAlert {
  id: string;
  name: string;
  status: 'Active' | 'Paused';
  level: 'critical' | 'warning';
  percentUsed: number;
  detail: string;
}

export function CampaignInsights({
  allCampaigns,
  periodCampaigns,
  isLoading,
  errorMessage,
}: CampaignInsightsProps) {
  if (isLoading || errorMessage) {
    return null;
  }

  const budgetAlerts: BudgetAlert[] = [];

  for (const campaign of allCampaigns) {
    if (campaign.status !== 'Active' && campaign.status !== 'Paused') {
      continue;
    }
    if (campaign.budget <= 0) {
      continue;
    }

    const ratio = campaign.spend / campaign.budget;
    const percentUsed = Math.round(ratio * 100);

    if (ratio >= 1) {
      const overspent = Math.max(0, campaign.spend - campaign.budget);
      budgetAlerts.push({
        id: campaign.id,
        name: campaign.name,
        status: campaign.status,
        level: 'critical',
        percentUsed,
        detail:
          overspent > 0
            ? `${percentUsed}% of ${formatCurrencyDecimal(campaign.budget)} lifetime budget used (${formatCurrencyDecimal(overspent)} overspent)`
            : `100% of ${formatCurrencyDecimal(campaign.budget)} lifetime budget reached ($0.00 remaining)`,
      });
    } else if (ratio >= 0.8) {
      const remaining = Math.max(0, campaign.budget - campaign.spend);
      budgetAlerts.push({
        id: campaign.id,
        name: campaign.name,
        status: campaign.status,
        level: 'warning',
        percentUsed,
        detail: `${percentUsed}% of ${formatCurrencyDecimal(campaign.budget)} lifetime budget used (${formatCurrencyDecimal(remaining)} remaining)`,
      });
    }
  }

  budgetAlerts.sort((a, b) => b.percentUsed - a.percentUsed);

  const zeroConversionCampaigns = periodCampaigns.filter(
    (row) => row.spend > 0 && row.conversions === 0,
  );
  const zeroConversionSpendTotal = zeroConversionCampaigns.reduce(
    (sum, row) => sum + row.spend,
    0,
  );

  const hasInsights =
    budgetAlerts.length > 0 || zeroConversionCampaigns.length > 0;

  return (
    <section
      className="panel-card insights-card"
      aria-labelledby="campaign-insights-title"
    >
      <div className="panel-header">
        <div>
          <h2 id="campaign-insights-title" className="panel-title">
            Campaign Insights
          </h2>
          <p className="panel-subtitle">
            Lifetime budget thresholds for active/paused campaigns and spend
            with zero conversions in the selected dates.
          </p>
        </div>
      </div>

      {!hasInsights ? (
        <div className="insight-row insight-row--ok">
          <CheckCircle2
            size={17}
            className="insight-icon insight-icon--ok"
            aria-hidden="true"
          />
          <span>
            All active and paused campaigns are under 80% of lifetime budget,
            and no campaigns recorded spend with zero conversions in this
            period.
          </span>
        </div>
      ) : (
        <div className="insights-list">
          {budgetAlerts.map((alert) => (
            <div
              key={alert.id}
              className={
                alert.level === 'critical'
                  ? 'insight-row insight-row--critical'
                  : 'insight-row insight-row--warning'
              }
            >
              {alert.level === 'critical' ? (
                <AlertCircle
                  size={17}
                  className="insight-icon insight-icon--critical"
                  aria-hidden="true"
                />
              ) : (
                <AlertTriangle
                  size={17}
                  className="insight-icon insight-icon--warning"
                  aria-hidden="true"
                />
              )}
              <div className="insight-copy">
                <strong>
                  {alert.name} ({alert.status})
                </strong>{' '}
                <span>— {alert.detail}.</span>
              </div>
            </div>
          ))}

          {zeroConversionCampaigns.length > 0 && (
            <div className="insight-row insight-row--warning">
              <AlertTriangle
                size={17}
                className="insight-icon insight-icon--warning"
                aria-hidden="true"
              />
              <div className="insight-copy">
                <strong>
                  Spend without conversions (
                  {formatCurrencyDecimal(zeroConversionSpendTotal)}):
                </strong>{' '}
                <span>
                  {zeroConversionCampaigns
                    .map(
                      (row) => `${row.name} (${formatCurrencyDecimal(row.spend)})`,
                    )
                    .join(', ')}
                  .
                </span>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
