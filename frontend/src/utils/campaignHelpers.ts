import type {
  Campaign,
  CampaignFormErrors,
  CampaignFormValues,
  CampaignPayload,
  CampaignStatusFilter,
} from '../types';

const currencyFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
});

const numberFormatter = new Intl.NumberFormat('en-US');

export function formatCurrency(value: number): string {
  return currencyFormatter.format(value);
}

export function formatNumber(value: number): string {
  return numberFormatter.format(value);
}

export function formatRoas(value: number): string {
  return `${value.toFixed(1)}x`;
}

export function filterCampaigns(
  campaigns: Campaign[],
  searchQuery: string,
  statusFilter: CampaignStatusFilter,
): Campaign[] {
  const normalizedQuery = searchQuery.trim().toLowerCase();

  return campaigns.filter((campaign) => {
    const matchesStatus =
      statusFilter === 'All' || campaign.status === statusFilter;
    const matchesName =
      normalizedQuery === '' ||
      campaign.name.toLowerCase().includes(normalizedQuery);

    return matchesStatus && matchesName;
  });
}

export function validateCampaignForm(
  values: CampaignFormValues,
): CampaignFormErrors {
  const errors: CampaignFormErrors = {};

  if (values.name.trim().length === 0) {
    errors.name = 'Campaign name is required.';
  }

  const parsedBudget = Number(values.budget);
  if (
    values.budget.trim().length === 0 ||
    !Number.isFinite(parsedBudget) ||
    parsedBudget <= 0
  ) {
    errors.budget = 'Daily budget must be greater than zero.';
  }

  return errors;
}

export function createCampaignRecord(payload: CampaignPayload): Campaign {
  const uniqueSuffix = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

  return {
    id: `cmp-${uniqueSuffix}`,
    name: payload.name.trim(),
    platform: payload.platform,
    objective: payload.objective,
    status: payload.status,
    budget: payload.budget,
    spend: 0,
    clicks: 0,
    conversions: 0,
    roas: 0,
  };
}

export function updateCampaignRecord(
  campaigns: Campaign[],
  campaignId: string,
  payload: CampaignPayload,
): Campaign[] {
  return campaigns.map((campaign) => {
    if (campaign.id !== campaignId) {
      return campaign;
    }

    // Preserve existing performance metrics while updating configuration fields.
    return {
      ...campaign,
      name: payload.name.trim(),
      platform: payload.platform,
      objective: payload.objective,
      budget: payload.budget,
      status: payload.status,
    };
  });
}

export function toggleCampaignPauseResume(
  campaigns: Campaign[],
  campaignId: string,
): Campaign[] {
  return campaigns.map((campaign) => {
    if (campaign.id !== campaignId || campaign.status === 'Completed') {
      return campaign;
    }

    return {
      ...campaign,
      status: campaign.status === 'Active' ? 'Paused' : 'Active',
    };
  });
}

export function deleteCampaignRecord(
  campaigns: Campaign[],
  campaignId: string,
): Campaign[] {
  return campaigns.filter((campaign) => campaign.id !== campaignId);
}
