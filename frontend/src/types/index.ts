export type NavSectionId = 'overview' | 'campaigns' | 'analytics' | 'settings';

export type ActivePage = 'overview' | 'campaigns' | 'analytics' | 'settings';

export type CampaignStatus = 'Active' | 'Paused' | 'Completed' | 'Archived';

export type CampaignStatusFilter = 'All' | CampaignStatus;

export type AdvertisingPlatform =
  | 'Google Ads'
  | 'Meta Ads'
  | 'LinkedIn Ads'
  | 'YouTube Ads';

export type PlatformFilter = 'All' | AdvertisingPlatform;

export type CampaignObjective =
  | 'Traffic'
  | 'Leads'
  | 'Sales'
  | 'Brand Awareness';

export type ReportingPeriodPreset = '7d' | '14d' | '30d' | 'all';

export type DatePresetId = ReportingPeriodPreset | 'custom';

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

export interface DashboardMetric {
  id: string;
  label: string;
  value: string;
  icon: MetricIconName;
  supportingText: string;
  trend: MetricTrendDirection;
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

export interface DailyPerformanceInput {
  impressions: number;
  clicks: number;
  conversions: number;
  spend: number;
  revenue: number;
}

export interface DailyPerformanceRecord extends DailyPerformanceInput {
  id: string;
  campaignId: string;
  date: string;
}

export interface DailyPerformanceFormValues {
  impressions: string;
  clicks: string;
  conversions: string;
  spend: string;
  revenue: string;
}

export type DailyPerformanceFormErrors = Partial<
  Record<keyof DailyPerformanceFormValues | 'date', string>
>;

export interface MetricSums {
  impressions: number;
  clicks: number;
  conversions: number;
  spend: number;
  revenue: number;
}

export interface RateMetrics {
  ctr: number;
  cpc: number;
  cpa: number;
  conversionRate: number;
  roas: number;
}

export interface AnalyticsTotals extends MetricSums, RateMetrics {
  campaignCount: number;
  budget: number;
}

export interface AnalyticsDailyPoint extends MetricSums, RateMetrics {
  date: string;
}

export interface AnalyticsCampaignRow extends MetricSums, RateMetrics {
  id: string;
  name: string;
  platform: AdvertisingPlatform;
  objective: CampaignObjective;
  status: CampaignStatus;
  budget: number;
}

export interface AnalyticsPlatformRow extends MetricSums, RateMetrics {
  platform: AdvertisingPlatform;
  campaignCount: number;
  budget: number;
}

export interface AnalyticsStatusRow extends MetricSums, RateMetrics {
  status: CampaignStatus;
  campaignCount: number;
  budget: number;
}

export interface AnalyticsFilters {
  from: string | null;
  to: string | null;
  platform: AdvertisingPlatform | null;
  status: CampaignStatus | null;
  search: string;
}

export interface AnalyticsResponse {
  filters: AnalyticsFilters;
  totals: AnalyticsTotals;
  dailySeries: AnalyticsDailyPoint[];
  perCampaign: AnalyticsCampaignRow[];
  platformBreakdown: AnalyticsPlatformRow[];
  statusBreakdown: AnalyticsStatusRow[];
}

export interface SharedFilters {
  preset: DatePresetId;
  from: string;
  to: string;
  platform: PlatformFilter;
  status: CampaignStatusFilter;
  search: string;
}

export interface AppSettings {
  accountName: string;
  defaultReportingPeriod: ReportingPeriodPreset;
}

export interface BackendHealthStatus {
  status: string;
  message: string;
  storage?: string;
}

export interface NotificationBanner {
  id: string;
  text: string;
  tone: 'success' | 'info' | 'error';
}
