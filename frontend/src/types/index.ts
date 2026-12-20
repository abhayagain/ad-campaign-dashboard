export type NavSectionId = 'overview' | 'campaigns' | 'analytics' | 'settings';

export type CampaignStatus = 'Active' | 'Paused' | 'Completed';

export type MetricTrendDirection = 'up' | 'down' | 'neutral';

export type MetricIconName =
  | 'spend'
  | 'impressions'
  | 'clicks'
  | 'conversions'
  | 'roas';

export interface NavItem {
  id: NavSectionId;
  label: string;
  active: boolean;
}

export interface DashboardAccountInfo {
  accountName: string;
  dateRangeLabel: string;
  dataNotice: string;
}

export interface DashboardMetric {
  id: string;
  label: string;
  value: string;
  icon: MetricIconName;
  sampleComparison: string;
  comparisonLabel: string;
  trend: MetricTrendDirection;
}

export interface DailyPerformancePoint {
  date: string;
  spend: number;
  conversions: number;
}

export interface Campaign {
  id: string;
  name: string;
  channel: string;
  status: CampaignStatus;
  budget: number;
  spend: number;
  clicks: number;
  conversions: number;
  roas: number;
}
