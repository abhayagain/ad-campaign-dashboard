import {
  ADVERTISING_PLATFORMS,
  CAMPAIGN_OBJECTIVES,
  CAMPAIGN_STATUSES,
  type AdvertisingPlatform,
  type AnalyticsFilters,
  type CampaignInput,
  type CampaignListFilters,
  type CampaignObjective,
  type CampaignStatus,
  type DailyPerformanceInput,
} from '../types/campaign.js';

export const MAX_PG_INTEGER = 2_147_483_647;
export const MAX_USD_AMOUNT = 1_000_000_000;

export type ValidationResult<T> =
  | { valid: true; data: T }
  | { valid: false; errors: Record<string, string> };

function hasAtMostTwoDecimals(value: number): boolean {
  return Math.abs(value * 100 - Math.round(value * 100)) < 1e-6;
}

function isAllowedValue<T extends string>(
  allowed: readonly T[],
  value: unknown,
): value is T {
  return typeof value === 'string' && allowed.includes(value as T);
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isValidUtcDateString(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const parts = value.split('-');
  const year = Number(parts[0]);
  const month = Number(parts[1]);
  const day = Number(parts[2]);

  const parsed = new Date(Date.UTC(year, month - 1, day));
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

export function validateCampaignBody(
  body: unknown,
): ValidationResult<CampaignInput> {
  if (!isPlainObject(body)) {
    return {
      valid: false,
      errors: {
        body: 'Request body must be a JSON object.',
      },
    };
  }

  const errors: Record<string, string> = {};

  if (typeof body.name !== 'string' || body.name.trim().length === 0) {
    errors.name = 'Campaign name is required and cannot be empty.';
  }

  if (!isAllowedValue(ADVERTISING_PLATFORMS, body.platform)) {
    errors.platform = `Platform must be one of: ${ADVERTISING_PLATFORMS.join(', ')}.`;
  }

  if (!isAllowedValue(CAMPAIGN_OBJECTIVES, body.objective)) {
    errors.objective = `Objective must be one of: ${CAMPAIGN_OBJECTIVES.join(', ')}.`;
  }

  if (
    typeof body.budget !== 'number' ||
    !Number.isFinite(body.budget) ||
    body.budget <= 0 ||
    body.budget > MAX_USD_AMOUNT ||
    !hasAtMostTwoDecimals(body.budget)
  ) {
    errors.budget =
      'Budget must be a number between $0.01 and $1,000,000,000 with at most 2 decimal places.';
  }

  if (!isAllowedValue(CAMPAIGN_STATUSES, body.status)) {
    errors.status = `Status must be one of: ${CAMPAIGN_STATUSES.join(', ')}.`;
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    data: {
      name: (body.name as string).trim(),
      platform: body.platform as AdvertisingPlatform,
      objective: body.objective as CampaignObjective,
      budget: body.budget as number,
      status: body.status as CampaignStatus,
    },
  };
}

export function validateCampaignStatusBody(
  body: unknown,
): ValidationResult<{ status: CampaignStatus }> {
  if (!isPlainObject(body)) {
    return {
      valid: false,
      errors: {
        body: 'Request body must be a JSON object.',
      },
    };
  }

  if (!isAllowedValue(CAMPAIGN_STATUSES, body.status)) {
    return {
      valid: false,
      errors: {
        status: `Status must be one of: ${CAMPAIGN_STATUSES.join(', ')}.`,
      },
    };
  }

  return {
    valid: true,
    data: {
      status: body.status,
    },
  };
}

function validateNonNegativeInt(
  value: unknown,
  label: string,
): string | undefined {
  if (
    typeof value !== 'number' ||
    !Number.isInteger(value) ||
    value < 0 ||
    value > MAX_PG_INTEGER
  ) {
    return `${label} must be a whole number between 0 and ${MAX_PG_INTEGER.toLocaleString('en-US')}.`;
  }
  return undefined;
}

function validateNonNegativeNumber(
  value: unknown,
  label: string,
): string | undefined {
  if (
    typeof value !== 'number' ||
    !Number.isFinite(value) ||
    value < 0 ||
    value > MAX_USD_AMOUNT ||
    !hasAtMostTwoDecimals(value)
  ) {
    return `${label} must be a number between 0 and $1,000,000,000 with at most 2 decimal places.`;
  }
  return undefined;
}

export function validateDailyPerformanceBody(
  body: unknown,
): ValidationResult<DailyPerformanceInput> {
  if (!isPlainObject(body)) {
    return {
      valid: false,
      errors: {
        body: 'Request body must be a JSON object.',
      },
    };
  }

  const errors: Record<string, string> = {};

  const impressionsError = validateNonNegativeInt(
    body.impressions,
    'Impressions',
  );
  if (impressionsError) errors.impressions = impressionsError;

  const clicksError = validateNonNegativeInt(body.clicks, 'Clicks');
  if (clicksError) errors.clicks = clicksError;

  const conversionsError = validateNonNegativeInt(
    body.conversions,
    'Conversions',
  );
  if (conversionsError) errors.conversions = conversionsError;

  const spendError = validateNonNegativeNumber(body.spend, 'Spend');
  if (spendError) errors.spend = spendError;

  const revenueError = validateNonNegativeNumber(body.revenue, 'Revenue');
  if (revenueError) errors.revenue = revenueError;

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    data: {
      impressions: body.impressions as number,
      clicks: body.clicks as number,
      conversions: body.conversions as number,
      spend: body.spend as number,
      revenue: body.revenue as number,
    },
  };
}

function readOptionalQueryString(
  raw: unknown,
  field: string,
  errors: Record<string, string>,
): string | undefined {
  if (raw === undefined) {
    return undefined;
  }
  if (typeof raw !== 'string') {
    errors[field] = `Query parameter "${field}" must be a single string.`;
    return undefined;
  }
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

export function validateCampaignListQuery(
  query: Record<string, unknown>,
): ValidationResult<CampaignListFilters> {
  const errors: Record<string, string> = {};
  const rawPlatform = readOptionalQueryString(query.platform, 'platform', errors);
  const rawStatus = readOptionalQueryString(query.status, 'status', errors);
  const rawSearch = readOptionalQueryString(query.search, 'search', errors);

  let platform: AdvertisingPlatform | undefined;
  if (rawPlatform && rawPlatform !== 'All') {
    if (!isAllowedValue(ADVERTISING_PLATFORMS, rawPlatform)) {
      errors.platform = `Platform must be one of: ${ADVERTISING_PLATFORMS.join(', ')}.`;
    } else {
      platform = rawPlatform;
    }
  }

  let status: CampaignStatus | undefined;
  if (rawStatus && rawStatus !== 'All') {
    if (!isAllowedValue(CAMPAIGN_STATUSES, rawStatus)) {
      errors.status = `Status must be one of: ${CAMPAIGN_STATUSES.join(', ')}.`;
    } else {
      status = rawStatus;
    }
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    data: {
      platform,
      status,
      search: rawSearch,
    },
  };
}

export function validateDateRangeQuery(query: Record<string, unknown>): ValidationResult<{
  from?: string;
  to?: string;
}> {
  const errors: Record<string, string> = {};
  const from = readOptionalQueryString(query.from, 'from', errors);
  const to = readOptionalQueryString(query.to, 'to', errors);

  if (from && !isValidUtcDateString(from)) {
    errors.from = 'Start date "from" must be a valid YYYY-MM-DD UTC date.';
  }
  if (to && !isValidUtcDateString(to)) {
    errors.to = 'End date "to" must be a valid YYYY-MM-DD UTC date.';
  }
  if (from && to && !errors.from && !errors.to && from > to) {
    errors.range = 'Start date "from" cannot be later than end date "to".';
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors };
  }

  return { valid: true, data: { from, to } };
}

export function validateAnalyticsQuery(
  query: Record<string, unknown>,
): ValidationResult<AnalyticsFilters> {
  const errors: Record<string, string> = {};

  const from = readOptionalQueryString(query.from, 'from', errors);
  const to = readOptionalQueryString(query.to, 'to', errors);
  const rawPlatform = readOptionalQueryString(query.platform, 'platform', errors);
  const rawStatus = readOptionalQueryString(query.status, 'status', errors);
  const search = readOptionalQueryString(query.search, 'search', errors) ?? '';

  if (from && !isValidUtcDateString(from)) {
    errors.from = 'Start date "from" must be a valid YYYY-MM-DD UTC date.';
  }

  if (to && !isValidUtcDateString(to)) {
    errors.to = 'End date "to" must be a valid YYYY-MM-DD UTC date.';
  }

  if (from && to && !errors.from && !errors.to && from > to) {
    errors.range = 'Start date "from" cannot be later than end date "to".';
  }

  let platform: AdvertisingPlatform | null = null;
  if (rawPlatform && rawPlatform !== 'All') {
    if (!isAllowedValue(ADVERTISING_PLATFORMS, rawPlatform)) {
      errors.platform = `Platform must be one of: ${ADVERTISING_PLATFORMS.join(', ')}.`;
    } else {
      platform = rawPlatform;
    }
  }

  let status: CampaignStatus | null = null;
  if (rawStatus && rawStatus !== 'All') {
    if (!isAllowedValue(CAMPAIGN_STATUSES, rawStatus)) {
      errors.status = `Status must be one of: ${CAMPAIGN_STATUSES.join(', ')}.`;
    } else {
      status = rawStatus;
    }
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    data: {
      from: from ?? null,
      to: to ?? null,
      platform,
      status,
      search,
    },
  };
}
