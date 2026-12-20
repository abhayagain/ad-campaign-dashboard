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

export const CAMPAIGN_STATUSES = ['Active', 'Paused', 'Completed'] as const;

export type AdvertisingPlatform = (typeof ADVERTISING_PLATFORMS)[number];

export type CampaignObjective = (typeof CAMPAIGN_OBJECTIVES)[number];

export type CampaignStatus = (typeof CAMPAIGN_STATUSES)[number];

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

export interface CampaignInput {
  name: string;
  platform: AdvertisingPlatform;
  objective: CampaignObjective;
  budget: number;
  status: CampaignStatus;
}
