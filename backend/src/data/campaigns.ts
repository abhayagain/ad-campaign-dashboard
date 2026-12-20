import type { Campaign, CampaignInput } from '../types/campaign.js';

export const campaigns: Campaign[] = [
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

export function createCampaign(input: CampaignInput): Campaign {
  const uniqueSuffix = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

  const newCampaign: Campaign = {
    id: `cmp-${uniqueSuffix}`,
    name: input.name,
    platform: input.platform,
    objective: input.objective,
    status: input.status,
    budget: input.budget,
    spend: 0,
    clicks: 0,
    conversions: 0,
    roas: 0,
  };

  campaigns.unshift(newCampaign);
  return newCampaign;
}

export function findCampaignById(id: string): Campaign | undefined {
  return campaigns.find((campaign) => campaign.id === id);
}

export function updateCampaignById(
  id: string,
  input: CampaignInput,
): Campaign | null {
  const index = campaigns.findIndex((campaign) => campaign.id === id);
  if (index === -1) {
    return null;
  }

  const existing = campaigns[index];
  const updatedCampaign: Campaign = {
    ...existing,
    name: input.name,
    platform: input.platform,
    objective: input.objective,
    budget: input.budget,
    status: input.status,
  };

  campaigns[index] = updatedCampaign;
  return updatedCampaign;
}

export function deleteCampaignById(id: string): boolean {
  const index = campaigns.findIndex((campaign) => campaign.id === id);
  if (index === -1) {
    return false;
  }

  campaigns.splice(index, 1);
  return true;
}
