import {
  DollarSign,
  Eye,
  MousePointerClick,
  Target,
  TrendingUp,
} from 'lucide-react';
import type { DashboardMetric, MetricIconName } from '../types';

interface MetricCardProps {
  metric: DashboardMetric;
}

function renderMetricIcon(icon: MetricIconName) {
  switch (icon) {
    case 'spend':
      return <DollarSign size={18} aria-hidden="true" />;
    case 'impressions':
      return <Eye size={18} aria-hidden="true" />;
    case 'clicks':
      return <MousePointerClick size={18} aria-hidden="true" />;
    case 'conversions':
      return <Target size={18} aria-hidden="true" />;
    case 'roas':
      return <TrendingUp size={18} aria-hidden="true" />;
  }
}

export function MetricCard({ metric }: MetricCardProps) {
  return (
    <article className="metric-card">
      <div className="metric-card-top">
        <span className="metric-card-label">{metric.label}</span>
        <span className="metric-card-icon">{renderMetricIcon(metric.icon)}</span>
      </div>

      <div className="metric-card-value">{metric.value}</div>

      <div className="metric-card-footer">
        <span className={`metric-delta metric-delta--${metric.trend}`}>
          {metric.sampleComparison}
        </span>
        <span className="metric-comparison-note">{metric.comparisonLabel}</span>
      </div>
    </article>
  );
}
