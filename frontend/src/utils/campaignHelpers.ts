import type {
  Campaign,
  CampaignFormErrors,
  CampaignFormValues,
  CampaignPayload,
  CampaignStatusFilter,
  DailyPerformanceFormErrors,
  DailyPerformanceFormValues,
  PlatformFilter,
} from '../types';

export const MAX_PG_INTEGER = 2_147_483_647;
export const MAX_USD_AMOUNT = 1_000_000_000;

function hasAtMostTwoDecimals(value: number): boolean {
  return Math.abs(value * 100 - Math.round(value * 100)) < 1e-6;
}

const currencyFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
});

const currencyDecimalFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const numberFormatter = new Intl.NumberFormat('en-US');

export function formatCurrency(value: number): string {
  return currencyFormatter.format(value);
}

export function formatCurrencyDecimal(value: number): string {
  return currencyDecimalFormatter.format(value);
}

export function formatNumber(value: number): string {
  return numberFormatter.format(value);
}

export function formatPercent(value: number): string {
  return `${value.toFixed(2)}%`;
}

export function formatRoas(value: number): string {
  return `${value.toFixed(2).replace(/\.00$/, '.0')}x`;
}

export function formatShortUtcDate(dateStr: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return dateStr;
  }
  const [y, m, d] = dateStr.split('-').map(Number);
  const utcDate = new Date(Date.UTC(y, m - 1, d));
  return utcDate.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

export function isValidUtcDateString(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const [y, m, d] = value.split('-').map(Number);
  const parsed = new Date(Date.UTC(y, m - 1, d));
  return (
    parsed.getUTCFullYear() === y &&
    parsed.getUTCMonth() === m - 1 &&
    parsed.getUTCDate() === d
  );
}

export function filterCampaigns(
  campaigns: Campaign[],
  searchQuery: string,
  statusFilter: CampaignStatusFilter,
  platformFilter: PlatformFilter = 'All',
): Campaign[] {
  const normalizedQuery = searchQuery.trim().toLowerCase();

  return campaigns.filter((campaign) => {
    const matchesStatus =
      statusFilter === 'All' || campaign.status === statusFilter;
    const matchesPlatform =
      platformFilter === 'All' || campaign.platform === platformFilter;
    const matchesName =
      normalizedQuery === '' ||
      campaign.name.toLowerCase().includes(normalizedQuery);

    return matchesStatus && matchesPlatform && matchesName;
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
    parsedBudget <= 0 ||
    parsedBudget > MAX_USD_AMOUNT ||
    !hasAtMostTwoDecimals(parsedBudget)
  ) {
    errors.budget =
      'Budget must be between $0.01 and $1,000,000,000 (max 2 decimal places).';
  }

  return errors;
}

function validateNonNegativeIntegerInput(
  raw: string,
  label: string,
): string | undefined {
  if (raw.trim().length === 0) {
    return `${label} is required.`;
  }
  const num = Number(raw);
  if (!Number.isInteger(num) || num < 0 || num > MAX_PG_INTEGER) {
    return `${label} must be a whole number between 0 and ${MAX_PG_INTEGER.toLocaleString('en-US')}.`;
  }
  return undefined;
}

function validateNonNegativeNumberInput(
  raw: string,
  label: string,
): string | undefined {
  if (raw.trim().length === 0) {
    return `${label} is required.`;
  }
  const num = Number(raw);
  if (
    !Number.isFinite(num) ||
    num < 0 ||
    num > MAX_USD_AMOUNT ||
    !hasAtMostTwoDecimals(num)
  ) {
    return `${label} must be between $0 and $1,000,000,000 (max 2 decimal places).`;
  }
  return undefined;
}

export function validateDailyPerformanceForm(
  date: string,
  values: DailyPerformanceFormValues,
): DailyPerformanceFormErrors {
  const errors: DailyPerformanceFormErrors = {};

  if (!isValidUtcDateString(date)) {
    errors.date = 'Select a valid YYYY-MM-DD UTC date.';
  }

  const impErr = validateNonNegativeIntegerInput(
    values.impressions,
    'Impressions',
  );
  if (impErr) errors.impressions = impErr;

  const clkErr = validateNonNegativeIntegerInput(values.clicks, 'Clicks');
  if (clkErr) errors.clicks = clkErr;

  const convErr = validateNonNegativeIntegerInput(
    values.conversions,
    'Conversions',
  );
  if (convErr) errors.conversions = convErr;

  const spendErr = validateNonNegativeNumberInput(values.spend, 'Spend');
  if (spendErr) errors.spend = spendErr;

  const revErr = validateNonNegativeNumberInput(values.revenue, 'Revenue');
  if (revErr) errors.revenue = revErr;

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
