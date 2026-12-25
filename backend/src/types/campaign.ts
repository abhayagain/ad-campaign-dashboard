export const ADVERTISING_PLATFORMS = [
  'Google Ads',
  'Meta Ads',
  'LinkedIn Ads',
  'YouTube Ads',
] as const;

export const CAMPAIGN_OBJECTIVES = [
  'Traffic',
  'Leads',
  'Sales',
  'Brand Awareness',
] as const;

export const CAMPAIGN_STATUSES = [
  'Active',
  'Paused',
  'Completed',
  'Archived',
] as const;

export type AdvertisingPlatform = (typeof ADVERTISING_PLATFORMS)[number];

export type CampaignObjective = (typeof CAMPAIGN_OBJECTIVES)[number];

export type CampaignStatus = (typeof CAMPAIGN_STATUSES)[number];

export interface CampaignBaseRecord {
  id: string;
  name: string;
  platform: AdvertisingPlatform;
  objective: CampaignObjective;
  status: CampaignStatus;
  budget: number;
}

export interface Campaign extends CampaignBaseRecord {
  spend: number;
  clicks: number;
  conversions: number;
  roas: number;
}

export interface CampaignInput {
  name: string;
  platform: AdvertisingPlatform;
  objective: CampaignObjective;
  budget: number;
  status: CampaignStatus;
}

export interface CampaignListFilters {
  platform?: AdvertisingPlatform;
  status?: CampaignStatus;
  search?: string;
}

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

export interface AnalyticsCampaignRow
  extends CampaignBaseRecord, MetricSums, RateMetrics {}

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
