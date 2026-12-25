import type {
  AdvertisingPlatform,
  CampaignObjective,
  CampaignStatusFilter,
  NavItem,
  PlatformFilter,
  ReportingPeriodPreset,
} from '../types';

export const NAV_ITEMS: NavItem[] = [
  { id: 'overview', label: 'Overview', available: true },
  { id: 'campaigns', label: 'Campaigns', available: true },
  { id: 'analytics', label: 'Analytics', available: true },
  { id: 'settings', label: 'Settings', available: true },
];

export const ADVERTISING_PLATFORMS: AdvertisingPlatform[] = [
  'Google Ads',
  'Meta Ads',
  'LinkedIn Ads',
  'YouTube Ads',
];

export const PLATFORM_FILTER_OPTIONS: PlatformFilter[] = [
  'All',
  ...ADVERTISING_PLATFORMS,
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
  'Archived',
];

export const REPORTING_PERIOD_OPTIONS: Array<{
  id: ReportingPeriodPreset;
  label: string;
}> = [
  { id: '7d', label: 'Last 7 Days' },
  { id: '14d', label: 'Last 14 Days' },
  { id: '30d', label: 'Last 30 Days' },
  { id: 'all', label: 'All Time' },
];
