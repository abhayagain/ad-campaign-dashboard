import {
  ADVERTISING_PLATFORMS,
  CAMPAIGN_OBJECTIVES,
  CAMPAIGN_STATUSES,
  type AdvertisingPlatform,
  type CampaignInput,
  type CampaignObjective,
  type CampaignStatus,
} from '../types/campaign.js';

export type CampaignValidationResult =
  | { valid: true; data: CampaignInput }
  | { valid: false; errors: Record<string, string> };

function isAllowedValue<T extends string>(
  allowed: readonly T[],
  value: unknown,
): value is T {
  return typeof value === 'string' && allowed.includes(value as T);
}

export function validateCampaignBody(body: unknown): CampaignValidationResult {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    return {
      valid: false,
      errors: {
        body: 'Request body must be a JSON object.',
      },
    };
  }

  const record = body as Record<string, unknown>;
  const errors: Record<string, string> = {};

  if (typeof record.name !== 'string' || record.name.trim().length === 0) {
    errors.name = 'Campaign name is required and cannot be empty.';
  }

  if (!isAllowedValue(ADVERTISING_PLATFORMS, record.platform)) {
    errors.platform = `Platform must be one of: ${ADVERTISING_PLATFORMS.join(', ')}.`;
  }

  if (!isAllowedValue(CAMPAIGN_OBJECTIVES, record.objective)) {
    errors.objective = `Objective must be one of: ${CAMPAIGN_OBJECTIVES.join(', ')}.`;
  }

  if (
    typeof record.budget !== 'number' ||
    !Number.isFinite(record.budget) ||
    record.budget <= 0
  ) {
    errors.budget = 'Budget must be a number greater than zero.';
  }

  if (!isAllowedValue(CAMPAIGN_STATUSES, record.status)) {
    errors.status = `Status must be one of: ${CAMPAIGN_STATUSES.join(', ')}.`;
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    data: {
      name: (record.name as string).trim(),
      platform: record.platform as AdvertisingPlatform,
      objective: record.objective as CampaignObjective,
      budget: record.budget as number,
      status: record.status as CampaignStatus,
    },
  };
}
