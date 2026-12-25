import { useState } from 'react';
import { ArrowLeftRight } from 'lucide-react';
import type { AnalyticsCampaignRow } from '../types';
import {
  formatCurrency,
  formatCurrencyDecimal,
  formatNumber,
  formatPercent,
  formatRoas,
} from '../utils/campaignHelpers';
import { StatusBadge } from './StatusBadge';

interface CampaignComparisonProps {
  campaigns: AnalyticsCampaignRow[];
}

function formatBudgetUsage(row: AnalyticsCampaignRow): string {
  if (row.budget <= 0) {
    return '0.0%';
  }
  return `${((row.spend / row.budget) * 100).toFixed(1)}%`;
}

function formatCurrencyDiff(a: number, b: number): string {
  const diff = a - b;
  const prefix = diff > 0 ? '+' : diff < 0 ? '-' : '';
  return `${prefix}${formatCurrencyDecimal(Math.abs(diff))}`;
}

function formatNumberDiff(a: number, b: number): string {
  const diff = a - b;
  const prefix = diff > 0 ? '+' : '';
  return `${prefix}${formatNumber(diff)}`;
}

function formatPercentDiff(a: number, b: number): string {
  const diff = a - b;
  const prefix = diff > 0 ? '+' : '';
  return `${prefix}${diff.toFixed(2)} pts`;
}

function formatRoasDiff(a: number, b: number): string {
  const diff = a - b;
  const prefix = diff > 0 ? '+' : '';
  return `${prefix}${diff.toFixed(2)}x`;
}

export function CampaignComparison({ campaigns }: CampaignComparisonProps) {
  const [selectedLeftId, setSelectedLeftId] = useState<string>('');
  const [selectedRightId, setSelectedRightId] = useState<string>('');

  if (campaigns.length < 2) {
    return (
      <section
        className="panel-card"
        aria-labelledby="campaign-comparison-title"
      >
        <div className="panel-header">
          <div>
            <h2 id="campaign-comparison-title" className="panel-title">
              Side-by-Side Campaign Comparison
            </h2>
            <p className="panel-subtitle">
              Compare two filtered campaigns across spend, efficiency, and
              return.
            </p>
          </div>
        </div>
        <div className="api-state-box">
          <p className="api-state-title">
            {campaigns.length === 1
              ? 'Only one campaign matches the current filters'
              : 'No campaigns available to compare'}
          </p>
          <p className="api-state-subtitle">
            Adjust your date range, platform, status, or search filters so at
            least two campaigns are shown.
          </p>
        </div>
      </section>
    );
  }

  const leftCampaign =
    campaigns.find((c) => c.id === selectedLeftId) ?? campaigns[0];
  const rightCampaign =
    campaigns.find(
      (c) => c.id === selectedRightId && c.id !== leftCampaign.id,
    ) ??
    campaigns.find((c) => c.id !== leftCampaign.id) ??
    campaigns[1];

  function handleLeftChange(nextId: string) {
    if (nextId === rightCampaign.id) {
      setSelectedRightId(leftCampaign.id);
    }
    setSelectedLeftId(nextId);
  }

  function handleRightChange(nextId: string) {
    if (nextId === leftCampaign.id) {
      setSelectedLeftId(rightCampaign.id);
    }
    setSelectedRightId(nextId);
  }

  function handleSwap() {
    setSelectedLeftId(rightCampaign.id);
    setSelectedRightId(leftCampaign.id);
  }

  return (
    <section className="panel-card" aria-labelledby="campaign-comparison-title">
      <div className="panel-header panel-header--wrap">
        <div>
          <h2 id="campaign-comparison-title" className="panel-title">
            Side-by-Side Campaign Comparison
          </h2>
          <p className="panel-subtitle">
            Compare any two campaigns from the currently filtered results.
          </p>
        </div>

        <div className="comparison-selectors">
          <div className="comparison-select-field">
            <label htmlFor="compare-campaign-a" className="filter-field-label">
              Campaign A
            </label>
            <select
              id="compare-campaign-a"
              className="filter-control"
              value={leftCampaign.id}
              onChange={(event) => handleLeftChange(event.target.value)}
            >
              {campaigns.map((campaign) => (
                <option key={campaign.id} value={campaign.id}>
                  {campaign.name}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            className="btn btn--secondary btn--sm comparison-swap-btn"
            aria-label="Swap compared campaigns"
            title="Swap Campaign A and Campaign B"
            onClick={handleSwap}
          >
            <ArrowLeftRight size={14} aria-hidden="true" />
          </button>

          <div className="comparison-select-field">
            <label htmlFor="compare-campaign-b" className="filter-field-label">
              Campaign B
            </label>
            <select
              id="compare-campaign-b"
              className="filter-control"
              value={rightCampaign.id}
              onChange={(event) => handleRightChange(event.target.value)}
            >
              {campaigns.map((campaign) => (
                <option key={campaign.id} value={campaign.id}>
                  {campaign.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <div className="table-scroll">
        <table className="campaign-table comparison-table">
          <thead>
            <tr>
              <th scope="col">Metric</th>
              <th scope="col">{leftCampaign.name}</th>
              <th scope="col">{rightCampaign.name}</th>
              <th scope="col" className="num-col">
                Difference (A − B)
              </th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Platform &amp; Objective</td>
              <td>
                {leftCampaign.platform} · {leftCampaign.objective}
              </td>
              <td>
                {rightCampaign.platform} · {rightCampaign.objective}
              </td>
              <td className="num-col">—</td>
            </tr>
            <tr>
              <td>Status</td>
              <td>
                <StatusBadge status={leftCampaign.status} />
              </td>
              <td>
                <StatusBadge status={rightCampaign.status} />
              </td>
              <td className="num-col">—</td>
            </tr>
            <tr>
              <td>Allocated Budget</td>
              <td className="num-col">{formatCurrency(leftCampaign.budget)}</td>
              <td className="num-col">
                {formatCurrency(rightCampaign.budget)}
              </td>
              <td className="num-col">
                {formatCurrencyDiff(leftCampaign.budget, rightCampaign.budget)}
              </td>
            </tr>
            <tr>
              <td>Period Spend (Budget %)</td>
              <td className="num-col">
                {formatCurrencyDecimal(leftCampaign.spend)} (
                {formatBudgetUsage(leftCampaign)})
              </td>
              <td className="num-col">
                {formatCurrencyDecimal(rightCampaign.spend)} (
                {formatBudgetUsage(rightCampaign)})
              </td>
              <td className="num-col">
                {formatCurrencyDiff(leftCampaign.spend, rightCampaign.spend)}
              </td>
            </tr>
            <tr>
              <td>Impressions</td>
              <td className="num-col">
                {formatNumber(leftCampaign.impressions)}
              </td>
              <td className="num-col">
                {formatNumber(rightCampaign.impressions)}
              </td>
              <td className="num-col">
                {formatNumberDiff(
                  leftCampaign.impressions,
                  rightCampaign.impressions,
                )}
              </td>
            </tr>
            <tr>
              <td>Clicks</td>
              <td className="num-col">{formatNumber(leftCampaign.clicks)}</td>
              <td className="num-col">{formatNumber(rightCampaign.clicks)}</td>
              <td className="num-col">
                {formatNumberDiff(leftCampaign.clicks, rightCampaign.clicks)}
              </td>
            </tr>
            <tr>
              <td>CTR</td>
              <td className="num-col">{formatPercent(leftCampaign.ctr)}</td>
              <td className="num-col">{formatPercent(rightCampaign.ctr)}</td>
              <td className="num-col">
                {formatPercentDiff(leftCampaign.ctr, rightCampaign.ctr)}
              </td>
            </tr>
            <tr>
              <td>CPC</td>
              <td className="num-col">
                {formatCurrencyDecimal(leftCampaign.cpc)}
              </td>
              <td className="num-col">
                {formatCurrencyDecimal(rightCampaign.cpc)}
              </td>
              <td className="num-col">
                {formatCurrencyDiff(leftCampaign.cpc, rightCampaign.cpc)}
              </td>
            </tr>
            <tr>
              <td>Conversions</td>
              <td className="num-col">
                {formatNumber(leftCampaign.conversions)}
              </td>
              <td className="num-col">
                {formatNumber(rightCampaign.conversions)}
              </td>
              <td className="num-col">
                {formatNumberDiff(
                  leftCampaign.conversions,
                  rightCampaign.conversions,
                )}
              </td>
            </tr>
            <tr>
              <td>Conversion Rate (CVR)</td>
              <td className="num-col">
                {formatPercent(leftCampaign.conversionRate)}
              </td>
              <td className="num-col">
                {formatPercent(rightCampaign.conversionRate)}
              </td>
              <td className="num-col">
                {formatPercentDiff(
                  leftCampaign.conversionRate,
                  rightCampaign.conversionRate,
                )}
              </td>
            </tr>
            <tr>
              <td>CPA</td>
              <td className="num-col">
                {formatCurrencyDecimal(leftCampaign.cpa)}
              </td>
              <td className="num-col">
                {formatCurrencyDecimal(rightCampaign.cpa)}
              </td>
              <td className="num-col">
                {formatCurrencyDiff(leftCampaign.cpa, rightCampaign.cpa)}
              </td>
            </tr>
            <tr>
              <td>Revenue</td>
              <td className="num-col">
                {formatCurrencyDecimal(leftCampaign.revenue)}
              </td>
              <td className="num-col">
                {formatCurrencyDecimal(rightCampaign.revenue)}
              </td>
              <td className="num-col">
                {formatCurrencyDiff(leftCampaign.revenue, rightCampaign.revenue)}
              </td>
            </tr>
            <tr>
              <td>ROAS</td>
              <td className="num-col roas-cell">
                {formatRoas(leftCampaign.roas)}
              </td>
              <td className="num-col roas-cell">
                {formatRoas(rightCampaign.roas)}
              </td>
              <td className="num-col roas-cell">
                {formatRoasDiff(leftCampaign.roas, rightCampaign.roas)}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  );
}
