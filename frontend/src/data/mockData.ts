import type {
  AdvertisingPlatform,
  Campaign,
  CampaignObjective,
  CampaignStatusFilter,
  DailyPerformancePoint,
  DashboardAccountInfo,
  DashboardMetric,
  NavItem,
} from '../types';

export const NAV_ITEMS: NavItem[] = [
  { id: 'overview', label: 'Overview', available: true },
  { id: 'campaigns', label: 'Campaigns', available: true },
  { id: 'analytics', label: 'Analytics', available: false },
  { id: 'settings', label: 'Settings', available: false },
];

export const ADVERTISING_PLATFORMS: AdvertisingPlatform[] = [
  'Google Ads',
  'Meta Ads',
  'LinkedIn Ads',
  'YouTube Ads',
];

export const CAMPAIGN_OBJECTIVES: CampaignObjective[] = [
  'Traffic',
  'Leads',
  'Sales',
  'Brand Awareness',
];

export const STATUS_FILTER_OPTIONS: CampaignStatusFilter[] = [
  'All',
  'Active',
  'Paused',
  'Completed',
];

export const SAMPLE_ACCOUNT_INFO: DashboardAccountInfo = {
  accountName: 'Acme Digital',
  dateRangeLabel: 'Dec 1 – Dec 14, 2026',
  dataNotice: 'Sample dataset for UI preview',
};

export const SAMPLE_METRICS: DashboardMetric[] = [
  {
    id: 'total-spend',
    label: 'Total Spend',
    value: '$48,250',
    icon: 'spend',
    sampleComparison: '+8.4%',
    comparisonLabel: 'Sample comparison vs. prior 14 days',
    trend: 'up',
  },
  {
    id: 'impressions',
    label: 'Impressions',
    value: '2,840,000',
    icon: 'impressions',
    sampleComparison: '+12.1%',
    comparisonLabel: 'Sample comparison vs. prior 14 days',
    trend: 'up',
  },
  {
    id: 'clicks',
    label: 'Clicks',
    value: '94,620',
    icon: 'clicks',
    sampleComparison: '+6.7%',
    comparisonLabel: 'Sample comparison vs. prior 14 days',
    trend: 'up',
  },
  {
    id: 'conversions',
    label: 'Conversions',
    value: '3,418',
    icon: 'conversions',
    sampleComparison: '+14.2%',
    comparisonLabel: 'Sample comparison vs. prior 14 days',
    trend: 'up',
  },
  {
    id: 'roas',
    label: 'ROAS',
    value: '4.2x',
    icon: 'roas',
    sampleComparison: '+0.3x',
    comparisonLabel: 'Sample comparison vs. prior 14 days',
    trend: 'up',
  },
];

export const SAMPLE_DAILY_PERFORMANCE: DailyPerformancePoint[] = [
  { date: 'Dec 1', spend: 2950, conversions: 198 },
  { date: 'Dec 2', spend: 3120, conversions: 212 },
  { date: 'Dec 3', spend: 3040, conversions: 205 },
  { date: 'Dec 4', spend: 3380, conversions: 234 },
  { date: 'Dec 5', spend: 3610, conversions: 256 },
  { date: 'Dec 6', spend: 3490, conversions: 241 },
  { date: 'Dec 7', spend: 3250, conversions: 224 },
  { date: 'Dec 8', spend: 3420, conversions: 248 },
  { date: 'Dec 9', spend: 3580, conversions: 263 },
  { date: 'Dec 10', spend: 3710, conversions: 274 },
  { date: 'Dec 11', spend: 3640, conversions: 268 },
  { date: 'Dec 12', spend: 3890, conversions: 289 },
  { date: 'Dec 13', spend: 3520, conversions: 251 },
  { date: 'Dec 14', spend: 3650, conversions: 255 },
];

export const SAMPLE_CAMPAIGNS: Campaign[] = [
  {
    id: 'cmp-01',
    name: 'Holiday Search — High Intent',
    platform: 'Google Ads',
    objective: 'Sales',
    status: 'Active',
    budget: 18000,
    spend: 15420,
    clicks: 31240,
    conversions: 1290,
    roas: 5.1,
  },
  {
    id: 'cmp-02',
    name: 'Q4 Product Retargeting',
    platform: 'Meta Ads',
    objective: 'Sales',
    status: 'Active',
    budget: 12000,
    spend: 10850,
    clicks: 24180,
    conversions: 945,
    roas: 4.6,
  },
  {
    id: 'cmp-03',
    name: 'Enterprise Lead Generation',
    platform: 'LinkedIn Ads',
    objective: 'Leads',
    status: 'Active',
    budget: 10500,
    spend: 8740,
    clicks: 11890,
    conversions: 412,
    roas: 3.4,
  },
  {
    id: 'cmp-04',
    name: 'Winter Brand Awareness Video',
    platform: 'YouTube Ads',
    objective: 'Brand Awareness',
    status: 'Paused',
    budget: 8000,
    spend: 5310,
    clicks: 14650,
    conversions: 286,
    roas: 2.5,
  },
  {
    id: 'cmp-05',
    name: 'Black Friday Flash Promotion',
    platform: 'Google Ads',
    objective: 'Sales',
    status: 'Completed',
    budget: 6000,
    spend: 5980,
    clicks: 9420,
    conversions: 398,
    roas: 4.9,
  },
  {
    id: 'cmp-06',
    name: 'Lookalike Prospecting — US',
    platform: 'Meta Ads',
    objective: 'Traffic',
    status: 'Paused',
    budget: 4500,
    spend: 1950,
    clicks: 3240,
    conversions: 87,
    roas: 2.8,
  },
];
