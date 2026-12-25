import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { AnalyticsDailyPoint } from '../types';
import {
  formatCurrency,
  formatCurrencyDecimal,
  formatNumber,
  formatRoas,
  formatShortUtcDate,
} from '../utils/campaignHelpers';

interface PerformanceChartProps {
  data: AnalyticsDailyPoint[];
  isLoading: boolean;
  errorMessage: string | null;
  onRetry: () => void;
}

interface ChartTooltipPayloadItem {
  dataKey?: string;
  name?: string;
  value?: number;
  color?: string;
  payload?: AnalyticsDailyPoint;
}

interface CustomTooltipProps {
  active?: boolean;
  label?: string;
  payload?: ChartTooltipPayloadItem[];
}

function CustomTooltip({ active, label, payload }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) {
    return null;
  }

  const point = payload[0]?.payload;

  return (
    <div className="chart-tooltip">
      <div className="chart-tooltip-date">
        {label ? `${formatShortUtcDate(label)} (${label})` : 'Daily Metrics'}
      </div>
      {point ? (
        <div className="chart-tooltip-rows">
          <div className="chart-tooltip-row">
            <span className="chart-tooltip-series">Ad Spend</span>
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
            <span className="chart-tooltip-val">
              {formatNumber(point.clicks)}
            </span>
          </div>
          <div className="chart-tooltip-row">
            <span className="chart-tooltip-series">Conversions</span>
            <span className="chart-tooltip-val">
              {formatNumber(point.conversions)}
            </span>
          </div>
          <div className="chart-tooltip-row">
            <span className="chart-tooltip-series">ROAS</span>
            <span className="chart-tooltip-val">
              {formatRoas(point.roas)}
            </span>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function PerformanceChart({
  data,
  isLoading,
  errorMessage,
  onRetry,
}: PerformanceChartProps) {
  return (
    <section className="panel-card" aria-labelledby="performance-chart-title">
      <div className="panel-header">
        <div>
          <h2 id="performance-chart-title" className="panel-title">
            Daily Spend &amp; Conversions
          </h2>
          <p className="panel-subtitle">
            Daily advertising spend and conversion trend for the selected
            filters.
          </p>
        </div>
      </div>

      {isLoading ? (
        <div className="api-state-box" role="status" aria-live="polite">
          <p className="api-state-title">Loading performance trend...</p>
          <p className="api-state-subtitle">
            Aggregating daily metrics from the backend API.
          </p>
        </div>
      ) : errorMessage ? (
        <div className="api-state-box api-state-box--error" role="alert">
          <p className="api-state-title">Failed to load performance chart</p>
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
      ) : data.length === 0 ? (
        <div className="api-state-box">
          <p className="api-state-title">No daily performance data</p>
          <p className="api-state-subtitle">
            No daily records match the current date range or campaign filters.
          </p>
        </div>
      ) : (
        <div className="chart-container">
          <ResponsiveContainer width="100%" height={320} minWidth={0}>
            <AreaChart
              data={data}
              margin={{ top: 12, right: 12, left: 4, bottom: 4 }}
            >
              <defs>
                <linearGradient id="spendAreaFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#2563eb" stopOpacity={0.18} />
                  <stop offset="95%" stopColor="#2563eb" stopOpacity={0.01} />
                </linearGradient>
                <linearGradient
                  id="conversionsAreaFill"
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                >
                  <stop offset="5%" stopColor="#0ea5e9" stopOpacity={0.15} />
                  <stop offset="95%" stopColor="#0ea5e9" stopOpacity={0.01} />
                </linearGradient>
              </defs>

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

              <YAxis
                yAxisId="spend"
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
                yAxisId="conversions"
                orientation="right"
                tick={{ fill: '#64748b', fontSize: 12 }}
                tickLine={false}
                axisLine={false}
                width={44}
              />

              <Tooltip content={<CustomTooltip />} />

              <Legend
                verticalAlign="top"
                align="right"
                iconType="circle"
                wrapperStyle={{ paddingBottom: '16px', fontSize: '13px' }}
              />

              <Area
                yAxisId="spend"
                type="monotone"
                dataKey="spend"
                name="Ad Spend ($)"
                stroke="#2563eb"
                strokeWidth={2.25}
                fill="url(#spendAreaFill)"
                activeDot={{ r: 5 }}
              />

              <Area
                yAxisId="conversions"
                type="monotone"
                dataKey="conversions"
                name="Conversions"
                stroke="#0ea5e9"
                strokeWidth={2.25}
                fill="url(#conversionsAreaFill)"
                activeDot={{ r: 5 }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
