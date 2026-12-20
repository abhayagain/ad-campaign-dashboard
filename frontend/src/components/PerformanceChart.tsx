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
import type { DailyPerformancePoint } from '../types';

interface PerformanceChartProps {
  data: DailyPerformancePoint[];
}

interface ChartTooltipPayloadItem {
  dataKey?: string;
  name?: string;
  value?: number;
  color?: string;
}

interface CustomTooltipProps {
  active?: boolean;
  label?: string;
  payload?: ChartTooltipPayloadItem[];
}

const currencyFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
});

const numberFormatter = new Intl.NumberFormat('en-US');

function CustomTooltip({ active, label, payload }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) {
    return null;
  }

  return (
    <div className="chart-tooltip">
      <div className="chart-tooltip-date">{label} (Sample)</div>
      <div className="chart-tooltip-rows">
        {payload.map((entry) => {
          const isSpend = entry.dataKey === 'spend';
          const formattedValue =
            typeof entry.value === 'number'
              ? isSpend
                ? currencyFormatter.format(entry.value)
                : numberFormatter.format(entry.value)
              : '—';

          return (
            <div key={entry.dataKey} className="chart-tooltip-row">
              <span className="chart-tooltip-series">
                <span
                  className="chart-tooltip-dot"
                  style={{ backgroundColor: entry.color ?? '#2563eb' }}
                />
                {entry.name}
              </span>
              <span className="chart-tooltip-val">{formattedValue}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function PerformanceChart({ data }: PerformanceChartProps) {
  return (
    <section className="panel-card" aria-labelledby="performance-chart-title">
      <div className="panel-header">
        <div>
          <div className="panel-title-row">
            <h2 id="performance-chart-title" className="panel-title">
              Daily Spend &amp; Conversions
            </h2>
            <span className="sample-pill">Sample Data</span>
          </div>
          <p className="panel-subtitle">
            Illustrative daily advertising spend (USD) and conversion volume
            across the 14-day preview window.
          </p>
        </div>
      </div>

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
              tick={{ fill: '#64748b', fontSize: 12 }}
              tickLine={false}
              axisLine={{ stroke: '#cbd5e1' }}
              dy={6}
            />

            <YAxis
              yAxisId="spend"
              tickFormatter={(value: number) =>
                `$${(value / 1000).toFixed(1)}k`
              }
              tick={{ fill: '#64748b', fontSize: 12 }}
              tickLine={false}
              axisLine={false}
              width={54}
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
    </section>
  );
}
