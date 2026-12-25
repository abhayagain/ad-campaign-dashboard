import { useState } from 'react';
import { Download } from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  AnalyticsCampaignRow,
  AnalyticsDailyPoint,
  AnalyticsPlatformRow,
  AnalyticsResponse,
  SharedFilters,
} from '../types';
import {
  formatCurrency,
  formatCurrencyDecimal,
  formatNumber,
  formatPercent,
  formatRoas,
  formatShortUtcDate,
} from '../utils/campaignHelpers';
import { buildAnalyticsCsv, downloadCsvFile } from '../utils/csvExport';
import { getTodayUtcDateString } from '../utils/settingsStorage';
import { CampaignComparison } from './CampaignComparison';
import { FilterBar } from './FilterBar';
import { Header } from './Header';
import { StatusBadge } from './StatusBadge';

interface AnalyticsPageProps {
  analytics: AnalyticsResponse | null;
  filters: SharedFilters;
  dateRangeLabel: string;
  accountName: string;
  badgeLabel: string;
  isLoading: boolean;
  errorMessage: string | null;
  onChangeFilters: (next: SharedFilters) => void;
  onResetFilters: () => void;
  onRetry: () => void;
}

type DailyChartMode = 'spend-revenue' | 'spend-conversions' | 'clicks-conversions';

interface TooltipPayloadEntry<T> {
  payload?: T;
}

function DailyAnalyticsTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<TooltipPayloadEntry<AnalyticsDailyPoint>>;
}) {
  const point = active && payload?.[0]?.payload;
  if (!point) {
    return null;
  }

  return (
    <div className="chart-tooltip">
      <div className="chart-tooltip-date">
        {formatShortUtcDate(point.date)} ({point.date})
      </div>
      <div className="chart-tooltip-rows">
        <div className="chart-tooltip-row">
          <span className="chart-tooltip-series">Spend</span>
          <span className="chart-tooltip-val">
            {formatCurrencyDecimal(point.spend)}
          </span>
        </div>
        <div className="chart-tooltip-row">
          <span className="chart-tooltip-series">Revenue</span>
          <span className="chart-tooltip-val">
            {formatCurrencyDecimal(point.revenue)}
          </span>
        </div>
        <div className="chart-tooltip-row">
          <span className="chart-tooltip-series">Impressions</span>
          <span className="chart-tooltip-val">
            {formatNumber(point.impressions)}
          </span>
        </div>
        <div className="chart-tooltip-row">
          <span className="chart-tooltip-series">Clicks</span>
          <span className="chart-tooltip-val">{formatNumber(point.clicks)}</span>
        </div>
        <div className="chart-tooltip-row">
          <span className="chart-tooltip-series">Conversions</span>
          <span className="chart-tooltip-val">
            {formatNumber(point.conversions)}
          </span>
        </div>
        <div className="chart-tooltip-row">
          <span className="chart-tooltip-series">CTR / CVR</span>
          <span className="chart-tooltip-val">
            {formatPercent(point.ctr)} / {formatPercent(point.conversionRate)}
          </span>
        </div>
        <div className="chart-tooltip-row">
          <span className="chart-tooltip-series">ROAS</span>
          <span className="chart-tooltip-val">{formatRoas(point.roas)}</span>
        </div>
      </div>
    </div>
  );
}

function BudgetVsSpendTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<TooltipPayloadEntry<AnalyticsCampaignRow>>;
}) {
  const row = active && payload?.[0]?.payload;
  if (!row) {
    return null;
  }

  return (
    <div className="chart-tooltip">
      <div className="chart-tooltip-date">{row.name}</div>
      <div className="chart-tooltip-rows">
        <div className="chart-tooltip-row">
          <span className="chart-tooltip-series">Budget</span>
          <span className="chart-tooltip-val">
            {formatCurrencyDecimal(row.budget)}
          </span>
        </div>
        <div className="chart-tooltip-row">
          <span className="chart-tooltip-series">Spend</span>
          <span className="chart-tooltip-val">
            {formatCurrencyDecimal(row.spend)}
          </span>
        </div>
        <div className="chart-tooltip-row">
          <span className="chart-tooltip-series">Revenue</span>
          <span className="chart-tooltip-val">
            {formatCurrencyDecimal(row.revenue)}
          </span>
        </div>
        <div className="chart-tooltip-row">
          <span className="chart-tooltip-series">ROAS</span>
          <span className="chart-tooltip-val">{formatRoas(row.roas)}</span>
        </div>
      </div>
    </div>
  );
}

function PlatformTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<TooltipPayloadEntry<AnalyticsPlatformRow>>;
}) {
  const row = active && payload?.[0]?.payload;
  if (!row) {
    return null;
  }

  return (
    <div className="chart-tooltip">
      <div className="chart-tooltip-date">
        {row.platform} ({row.campaignCount})
      </div>
      <div className="chart-tooltip-rows">
        <div className="chart-tooltip-row">
          <span className="chart-tooltip-series">Spend</span>
          <span className="chart-tooltip-val">
            {formatCurrencyDecimal(row.spend)}
          </span>
        </div>
        <div className="chart-tooltip-row">
          <span className="chart-tooltip-series">Revenue</span>
          <span className="chart-tooltip-val">
            {formatCurrencyDecimal(row.revenue)}
          </span>
        </div>
        <div className="chart-tooltip-row">
          <span className="chart-tooltip-series">Conversions</span>
          <span className="chart-tooltip-val">
            {formatNumber(row.conversions)}
          </span>
        </div>
        <div className="chart-tooltip-row">
          <span className="chart-tooltip-series">ROAS</span>
          <span className="chart-tooltip-val">{formatRoas(row.roas)}</span>
        </div>
      </div>
    </div>
  );
}

export function AnalyticsPage({
  analytics,
  filters,
  dateRangeLabel,
  accountName,
  badgeLabel,
  isLoading,
  errorMessage,
  onChangeFilters,
  onResetFilters,
  onRetry,
}: AnalyticsPageProps) {
  const [chartMode, setChartMode] = useState<DailyChartMode>('spend-revenue');

  function handleExportCsv() {
    if (!analytics) {
      return;
    }
    const csv = buildAnalyticsCsv(analytics);
    const filename = `admetrics-analytics-${getTodayUtcDateString()}.csv`;
    downloadCsvFile(filename, csv);
  }

  const canExport =
    !isLoading &&
    !errorMessage &&
    analytics !== null &&
    analytics.perCampaign.length > 0;

  return (
    <div className="dashboard-content">
      <Header
        title="Campaign Analytics"
        subtitle="Analyze performance trends, compare campaigns, and export reports."
        badgeLabel={badgeLabel}
        dateRangeLabel={dateRangeLabel}
        accountName={accountName}
        actions={
          <button
            type="button"
            className="btn btn--primary"
            disabled={!canExport}
            onClick={handleExportCsv}
          >
            <Download size={16} aria-hidden="true" />
            Export CSV
          </button>
        }
      />

      <FilterBar
        filters={filters}
        onChange={onChangeFilters}
        onReset={onResetFilters}
      />

      {isLoading ? (
        <div className="panel-card">
          <div className="api-state-box" role="status" aria-live="polite">
            <p className="api-state-title">Loading analytics report...</p>
            <p className="api-state-subtitle">
              Calculating sum-based KPIs and breakdowns from the backend API.
            </p>
          </div>
        </div>
      ) : errorMessage ? (
        <div className="panel-card">
          <div className="api-state-box api-state-box--error" role="alert">
            <p className="api-state-title">Failed to load analytics</p>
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
        </div>
      ) : !analytics || analytics.perCampaign.length === 0 ? (
        <div className="panel-card">
          <div className="empty-state">
            <p className="empty-state-title">
              No analytics data matches these filters
            </p>
            <p className="empty-state-subtitle">
              Adjust your date range, platform, status, or campaign search to
              view analytics.
            </p>
            <div className="empty-state-actions">
              <button
                type="button"
                className="btn btn--secondary"
                onClick={onResetFilters}
              >
                Reset Filters
              </button>
            </div>
          </div>
        </div>
      ) : (
        <>
          <section
            className="analytics-kpi-grid"
            aria-label="Aggregated analytics KPIs"
          >
            <article className="analytics-kpi-card">
              <span className="analytics-kpi-label">Total Spend</span>
              <strong className="analytics-kpi-value">
                {formatCurrencyDecimal(analytics.totals.spend)}
              </strong>
              <span className="analytics-kpi-sub">
                Budget: {formatCurrency(analytics.totals.budget)}
              </span>
            </article>

            <article className="analytics-kpi-card">
              <span className="analytics-kpi-label">Revenue</span>
              <strong className="analytics-kpi-value">
                {formatCurrencyDecimal(analytics.totals.revenue)}
              </strong>
              <span className="analytics-kpi-sub">
                {analytics.totals.campaignCount} matching campaign
                {analytics.totals.campaignCount === 1 ? '' : 's'}
              </span>
            </article>

            <article className="analytics-kpi-card">
              <span className="analytics-kpi-label">ROAS</span>
              <strong className="analytics-kpi-value">
                {formatRoas(analytics.totals.roas)}
              </strong>
              <span className="analytics-kpi-sub">Revenue / Spend</span>
            </article>

            <article className="analytics-kpi-card">
              <span className="analytics-kpi-label">Impressions</span>
              <strong className="analytics-kpi-value">
                {formatNumber(analytics.totals.impressions)}
              </strong>
              <span className="analytics-kpi-sub">
                CTR: {formatPercent(analytics.totals.ctr)}
              </span>
            </article>

            <article className="analytics-kpi-card">
              <span className="analytics-kpi-label">Clicks</span>
              <strong className="analytics-kpi-value">
                {formatNumber(analytics.totals.clicks)}
              </strong>
              <span className="analytics-kpi-sub">
                CPC: {formatCurrencyDecimal(analytics.totals.cpc)}
              </span>
            </article>

            <article className="analytics-kpi-card">
              <span className="analytics-kpi-label">Conversions</span>
              <strong className="analytics-kpi-value">
                {formatNumber(analytics.totals.conversions)}
              </strong>
              <span className="analytics-kpi-sub">
                CVR: {formatPercent(analytics.totals.conversionRate)} · CPA:{' '}
                {formatCurrencyDecimal(analytics.totals.cpa)}
              </span>
            </article>
          </section>

          <section
            className="panel-card"
            aria-labelledby="analytics-daily-chart-title"
          >
            <div className="panel-header panel-header--wrap">
              <div>
                <h2 id="analytics-daily-chart-title" className="panel-title">
                  Daily Performance Series
                </h2>
                <p className="panel-subtitle">
                  Daily spend, revenue, clicks, and conversions.
                </p>
              </div>

              <div
                className="status-filter-group"
                role="group"
                aria-label="Select daily chart metrics"
              >
                <button
                  type="button"
                  className={
                    chartMode === 'spend-revenue'
                      ? 'filter-pill filter-pill--active'
                      : 'filter-pill'
                  }
                  aria-pressed={chartMode === 'spend-revenue'}
                  onClick={() => setChartMode('spend-revenue')}
                >
                  Spend &amp; Revenue
                </button>
                <button
                  type="button"
                  className={
                    chartMode === 'spend-conversions'
                      ? 'filter-pill filter-pill--active'
                      : 'filter-pill'
                  }
                  aria-pressed={chartMode === 'spend-conversions'}
                  onClick={() => setChartMode('spend-conversions')}
                >
                  Spend &amp; Conversions
                </button>
                <button
                  type="button"
                  className={
                    chartMode === 'clicks-conversions'
                      ? 'filter-pill filter-pill--active'
                      : 'filter-pill'
                  }
                  aria-pressed={chartMode === 'clicks-conversions'}
                  onClick={() => setChartMode('clicks-conversions')}
                >
                  Clicks &amp; Conversions
                </button>
              </div>
            </div>

            {analytics.dailySeries.length === 0 ? (
              <div className="api-state-box">
                <p className="api-state-title">No daily entries in range</p>
                <p className="api-state-subtitle">
                  Matching campaigns have no daily records inside the selected
                  date range.
                </p>
              </div>
            ) : (
              <div className="chart-container">
                <ResponsiveContainer width="100%" height={320} minWidth={0}>
                  <AreaChart
                    data={analytics.dailySeries}
                    margin={{ top: 12, right: 12, left: 4, bottom: 4 }}
                  >
                    <CartesianGrid
                      stroke="#e2e8f0"
                      strokeDasharray="3 3"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="date"
                      tickFormatter={formatShortUtcDate}
                      tick={{ fill: '#64748b', fontSize: 12 }}
                      tickLine={false}
                      axisLine={{ stroke: '#cbd5e1' }}
                      dy={6}
                    />

                    {chartMode === 'spend-revenue' ? (
                      <>
                        <YAxis
                          tickFormatter={(value: number) =>
                            value >= 1000
                              ? `$${(value / 1000).toFixed(1)}k`
                              : formatCurrency(value)
                          }
                          tick={{ fill: '#64748b', fontSize: 12 }}
                          tickLine={false}
                          axisLine={false}
                          width={58}
                        />
                        <Tooltip content={<DailyAnalyticsTooltip />} />
                        <Legend
                          verticalAlign="top"
                          align="right"
                          iconType="circle"
                          wrapperStyle={{
                            paddingBottom: '16px',
                            fontSize: '13px',
                          }}
                        />
                        <Area
                          type="monotone"
                          dataKey="spend"
                          name="Spend ($)"
                          stroke="#2563eb"
                          strokeWidth={2.25}
                          fill="#2563eb"
                          fillOpacity={0.12}
                        />
                        <Area
                          type="monotone"
                          dataKey="revenue"
                          name="Revenue ($)"
                          stroke="#10b981"
                          strokeWidth={2.25}
                          fill="#10b981"
                          fillOpacity={0.1}
                        />
                      </>
                    ) : chartMode === 'spend-conversions' ? (
                      <>
                        <YAxis
                          yAxisId="left"
                          tickFormatter={(value: number) =>
                            value >= 1000
                              ? `$${(value / 1000).toFixed(1)}k`
                              : formatCurrency(value)
                          }
                          tick={{ fill: '#64748b', fontSize: 12 }}
                          tickLine={false}
                          axisLine={false}
                          width={58}
                        />
                        <YAxis
                          yAxisId="right"
                          orientation="right"
                          tick={{ fill: '#64748b', fontSize: 12 }}
                          tickLine={false}
                          axisLine={false}
                          width={44}
                        />
                        <Tooltip content={<DailyAnalyticsTooltip />} />
                        <Legend
                          verticalAlign="top"
                          align="right"
                          iconType="circle"
                          wrapperStyle={{
                            paddingBottom: '16px',
                            fontSize: '13px',
                          }}
                        />
                        <Area
                          yAxisId="left"
                          type="monotone"
                          dataKey="spend"
                          name="Spend ($)"
                          stroke="#2563eb"
                          strokeWidth={2.25}
                          fill="#2563eb"
                          fillOpacity={0.12}
                        />
                        <Area
                          yAxisId="right"
                          type="monotone"
                          dataKey="conversions"
                          name="Conversions"
                          stroke="#0ea5e9"
                          strokeWidth={2.25}
                          fill="#0ea5e9"
                          fillOpacity={0.12}
                        />
                      </>
                    ) : (
                      <>
                        <YAxis
                          yAxisId="left"
                          tick={{ fill: '#64748b', fontSize: 12 }}
                          tickLine={false}
                          axisLine={false}
                          width={54}
                        />
                        <YAxis
                          yAxisId="right"
                          orientation="right"
                          tick={{ fill: '#64748b', fontSize: 12 }}
                          tickLine={false}
                          axisLine={false}
                          width={44}
                        />
                        <Tooltip content={<DailyAnalyticsTooltip />} />
                        <Legend
                          verticalAlign="top"
                          align="right"
                          iconType="circle"
                          wrapperStyle={{
                            paddingBottom: '16px',
                            fontSize: '13px',
                          }}
                        />
                        <Area
                          yAxisId="left"
                          type="monotone"
                          dataKey="clicks"
                          name="Clicks"
                          stroke="#2563eb"
                          strokeWidth={2.25}
                          fill="#2563eb"
                          fillOpacity={0.12}
                        />
                        <Area
                          yAxisId="right"
                          type="monotone"
                          dataKey="conversions"
                          name="Conversions"
                          stroke="#0ea5e9"
                          strokeWidth={2.25}
                          fill="#0ea5e9"
                          fillOpacity={0.12}
                        />
                      </>
                    )}
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </section>

          <CampaignComparison campaigns={analytics.perCampaign} />

          <div className="analytics-two-col">
            <section
              className="panel-card"
              aria-labelledby="budget-vs-spend-title"
            >
              <div className="panel-header">
                <div>
                  <h2 id="budget-vs-spend-title" className="panel-title">
                    Budget vs. Spend by Campaign
                  </h2>
                  <p className="panel-subtitle">
                    Allocated budget vs. spend in the selected date range.
                  </p>
                </div>
              </div>

              <div className="chart-container">
                <ResponsiveContainer width="100%" height={300} minWidth={0}>
                  <BarChart
                    data={analytics.perCampaign}
                    margin={{ top: 12, right: 12, left: 4, bottom: 8 }}
                  >
                    <CartesianGrid
                      stroke="#e2e8f0"
                      strokeDasharray="3 3"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="name"
                      tickFormatter={(value: string) =>
                        value.length > 14 ? `${value.slice(0, 12)}…` : value
                      }
                      tick={{ fill: '#64748b', fontSize: 11 }}
                      tickLine={false}
                      axisLine={{ stroke: '#cbd5e1' }}
                    />
                    <YAxis
                      tickFormatter={(value: number) =>
                        value >= 1000
                          ? `$${(value / 1000).toFixed(1)}k`
                          : formatCurrency(value)
                      }
                      tick={{ fill: '#64748b', fontSize: 12 }}
                      tickLine={false}
                      axisLine={false}
                      width={56}
                    />
                    <Tooltip content={<BudgetVsSpendTooltip />} />
                    <Legend
                      verticalAlign="top"
                      align="right"
                      iconType="square"
                      wrapperStyle={{ paddingBottom: '12px', fontSize: '13px' }}
                    />
                    <Bar
                      dataKey="budget"
                      name="Budget ($)"
                      fill="#cbd5e1"
                      radius={[4, 4, 0, 0]}
                    />
                    <Bar
                      dataKey="spend"
                      name="Spend ($)"
                      fill="#2563eb"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section
              className="panel-card"
              aria-labelledby="platform-chart-title"
            >
              <div className="panel-header">
                <div>
                  <h2 id="platform-chart-title" className="panel-title">
                    Platform Spend &amp; Revenue
                  </h2>
                  <p className="panel-subtitle">
                    Performance comparison grouped by advertising platform.
                  </p>
                </div>
              </div>

              <div className="chart-container">
                <ResponsiveContainer width="100%" height={300} minWidth={0}>
                  <BarChart
                    data={analytics.platformBreakdown}
                    margin={{ top: 12, right: 12, left: 4, bottom: 8 }}
                  >
                    <CartesianGrid
                      stroke="#e2e8f0"
                      strokeDasharray="3 3"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="platform"
                      tick={{ fill: '#64748b', fontSize: 12 }}
                      tickLine={false}
                      axisLine={{ stroke: '#cbd5e1' }}
                    />
                    <YAxis
                      tickFormatter={(value: number) =>
                        value >= 1000
                          ? `$${(value / 1000).toFixed(1)}k`
                          : formatCurrency(value)
                      }
                      tick={{ fill: '#64748b', fontSize: 12 }}
                      tickLine={false}
                      axisLine={false}
                      width={56}
                    />
                    <Tooltip content={<PlatformTooltip />} />
                    <Legend
                      verticalAlign="top"
                      align="right"
                      iconType="square"
                      wrapperStyle={{ paddingBottom: '12px', fontSize: '13px' }}
                    />
                    <Bar
                      dataKey="spend"
                      name="Spend ($)"
                      fill="#2563eb"
                      radius={[4, 4, 0, 0]}
                    />
                    <Bar
                      dataKey="revenue"
                      name="Revenue ($)"
                      fill="#10b981"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          </div>

          <div className="analytics-two-col">
            <section
              className="panel-card"
              aria-labelledby="platform-breakdown-table-title"
            >
              <div className="panel-header">
                <div>
                  <h2
                    id="platform-breakdown-table-title"
                    className="panel-title"
                  >
                    Platform Breakdown
                  </h2>
                  <p className="panel-subtitle">
                    Efficiency metrics calculated from platform totals.
                  </p>
                </div>
              </div>
              <div className="table-scroll">
                <table className="campaign-table">
                  <thead>
                    <tr>
                      <th scope="col">Platform</th>
                      <th scope="col" className="num-col">
                        Campaigns
                      </th>
                      <th scope="col" className="num-col">
                        Spend
                      </th>
                      <th scope="col" className="num-col">
                        Revenue
                      </th>
                      <th scope="col" className="num-col">
                        CTR
                      </th>
                      <th scope="col" className="num-col">
                        ROAS
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {analytics.platformBreakdown.map((row) => (
                      <tr key={row.platform}>
                        <td className="campaign-name">{row.platform}</td>
                        <td className="num-col">{row.campaignCount}</td>
                        <td className="num-col">
                          {formatCurrencyDecimal(row.spend)}
                        </td>
                        <td className="num-col">
                          {formatCurrencyDecimal(row.revenue)}
                        </td>
                        <td className="num-col">{formatPercent(row.ctr)}</td>
                        <td className="num-col roas-cell">
                          {formatRoas(row.roas)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section
              className="panel-card"
              aria-labelledby="status-breakdown-table-title"
            >
              <div className="panel-header">
                <div>
                  <h2
                    id="status-breakdown-table-title"
                    className="panel-title"
                  >
                    Status Breakdown
                  </h2>
                  <p className="panel-subtitle">
                    Campaign counts, budget, and return grouped by status.
                  </p>
                </div>
              </div>
              <div className="table-scroll">
                <table className="campaign-table">
                  <thead>
                    <tr>
                      <th scope="col">Status</th>
                      <th scope="col" className="num-col">
                        Campaigns
                      </th>
                      <th scope="col" className="num-col">
                        Budget
                      </th>
                      <th scope="col" className="num-col">
                        Spend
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
                    {analytics.statusBreakdown.map((row) => (
                      <tr key={row.status}>
                        <td>
                          <StatusBadge status={row.status} />
                        </td>
                        <td className="num-col">{row.campaignCount}</td>
                        <td className="num-col">
                          {formatCurrency(row.budget)}
                        </td>
                        <td className="num-col">
                          {formatCurrencyDecimal(row.spend)}
                        </td>
                        <td className="num-col">
                          {formatNumber(row.conversions)}
                        </td>
                        <td className="num-col roas-cell">
                          {formatRoas(row.roas)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>

          <section
            className="panel-card"
            aria-labelledby="per-campaign-analytics-title"
          >
            <div className="panel-header">
              <div>
                <h2 id="per-campaign-analytics-title" className="panel-title">
                  Per-Campaign Performance Breakdown
                </h2>
                <p className="panel-subtitle">
                  Detailed CTR, CPC, CVR, CPA, and ROAS calculated per campaign
                  for the selected filters.
                </p>
              </div>
            </div>

            <div className="table-scroll">
              <table className="campaign-table campaign-table--analytics">
                <thead>
                  <tr>
                    <th scope="col">Campaign</th>
                    <th scope="col">Status</th>
                    <th scope="col" className="num-col">
                      Budget
                    </th>
                    <th scope="col" className="num-col">
                      Impressions
                    </th>
                    <th scope="col" className="num-col">
                      Clicks
                    </th>
                    <th scope="col" className="num-col">
                      CTR
                    </th>
                    <th scope="col" className="num-col">
                      CPC
                    </th>
                    <th scope="col" className="num-col">
                      Spend
                    </th>
                    <th scope="col" className="num-col">
                      Conv.
                    </th>
                    <th scope="col" className="num-col">
                      CVR
                    </th>
                    <th scope="col" className="num-col">
                      CPA
                    </th>
                    <th scope="col" className="num-col">
                      Revenue
                    </th>
                    <th scope="col" className="num-col">
                      ROAS
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {analytics.perCampaign.map((row) => (
                    <tr key={row.id}>
                      <td>
                        <div className="campaign-name-cell">
                          <span className="campaign-name">{row.name}</span>
                          <span className="campaign-channel">
                            {row.platform} · {row.objective}
                          </span>
                        </div>
                      </td>
                      <td>
                        <StatusBadge status={row.status} />
                      </td>
                      <td className="num-col">{formatCurrency(row.budget)}</td>
                      <td className="num-col">
                        {formatNumber(row.impressions)}
                      </td>
                      <td className="num-col">{formatNumber(row.clicks)}</td>
                      <td className="num-col">{formatPercent(row.ctr)}</td>
                      <td className="num-col">
                        {formatCurrencyDecimal(row.cpc)}
                      </td>
                      <td className="num-col">
                        {formatCurrencyDecimal(row.spend)}
                      </td>
                      <td className="num-col">
                        {formatNumber(row.conversions)}
                      </td>
                      <td className="num-col">
                        {formatPercent(row.conversionRate)}
                      </td>
                      <td className="num-col">
                        {formatCurrencyDecimal(row.cpa)}
                      </td>
                      <td className="num-col">
                        {formatCurrencyDecimal(row.revenue)}
                      </td>
                      <td className="num-col roas-cell">
                        {formatRoas(row.roas)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
