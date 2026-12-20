export type NavSectionId = 'overview' | 'campaigns' | 'analytics' | 'settings';

export type ActivePage = 'overview' | 'campaigns';

export type CampaignStatus = 'Active' | 'Paused' | 'Completed';

export type CampaignStatusFilter = 'All' | CampaignStatus;

export type AdvertisingPlatform =
  | 'Google Ads'
  | 'Meta Ads'
  | 'LinkedIn Ads'
  | 'YouTube Ads';

export type CampaignObjective =
  | 'Traffic'
  | 'Leads'
  | 'Sales'
  | 'Brand Awareness';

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
  available: boolean;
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
  platform: AdvertisingPlatform;
  objective: CampaignObjective;
  status: CampaignStatus;
  budget: number;
  spend: number;
  clicks: number;
  conversions: number;
  roas: number;
}

export interface CampaignFormValues {
  name: string;
  platform: AdvertisingPlatform;
  objective: CampaignObjective;
  budget: string;
  status: CampaignStatus;
}

export interface CampaignPayload {
  name: string;
  platform: AdvertisingPlatform;
  objective: CampaignObjective;
  budget: number;
  status: CampaignStatus;
}

export type CampaignFormErrors = Partial<
  Record<keyof CampaignFormValues, string>
>;

export interface NotificationBanner {
  id: string;
  text: string;
  tone: 'success' | 'info';
}
