import type {
  AnalyticsResponse,
  BackendHealthStatus,
  Campaign,
  CampaignPayload,
  CampaignStatus,
  CampaignStatusFilter,
  DailyPerformanceInput,
  DailyPerformanceRecord,
  PlatformFilter,
} from '../types';

const CAMPAIGNS_ENDPOINT = '/api/campaigns';
const ANALYTICS_ENDPOINT = '/api/analytics';
const HEALTH_ENDPOINT = '/api/health';

interface ApiErrorPayload {
  code?: unknown;
  error?: unknown;
  errors?: unknown;
}

async function parseErrorBody(
  response: Response,
  fallbackMessage: string,
): Promise<{ message: string; code?: string }> {
  try {
    const rawText = await response.text();
    if (!rawText) {
      return {
        message:
          response.status >= 500
            ? 'Could not reach the backend server. Ensure the Express API is running on port 3001.'
            : fallbackMessage,
      };
    }

    const parsed = JSON.parse(rawText) as ApiErrorPayload;
    const code = typeof parsed.code === 'string' ? parsed.code : undefined;

    if (
      parsed.errors &&
      typeof parsed.errors === 'object' &&
      !Array.isArray(parsed.errors)
    ) {
      const fieldMessages = Object.values(parsed.errors).filter(
        (value): value is string =>
          typeof value === 'string' && value.length > 0,
      );
      if (fieldMessages.length > 0) {
        return { message: fieldMessages.join(' '), code };
      }
    }

    if (typeof parsed.error === 'string' && parsed.error.length > 0) {
      return { message: parsed.error, code };
    }
  } catch {
    if (response.status >= 500) {
      return {
        message:
          'Could not reach the backend server. Ensure the Express API is running on port 3001.',
      };
    }
  }

  return { message: `${fallbackMessage} (HTTP ${response.status})` };
}

async function sendJsonRequest<TResponse>(
  url: string,
  options: RequestInit,
  fallbackError: string,
): Promise<TResponse> {
  let response: Response;

  try {
    response = await fetch(url, options);
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw error;
    }
    throw new Error(
      'Unable to connect to the backend API. Check that the Express server is running on port 3001.',
    );
  }

  if (!response.ok) {
    const { message } = await parseErrorBody(response, fallbackError);
    throw new Error(message);
  }

  if (response.status === 204) {
    return undefined as TResponse;
  }

  return (await response.json()) as TResponse;
}

export function fetchHealth(
  signal?: AbortSignal,
): Promise<BackendHealthStatus> {
  return sendJsonRequest<BackendHealthStatus>(
    HEALTH_ENDPOINT,
    { method: 'GET', signal },
    'Failed to check backend health',
  );
}

export function fetchCampaigns(signal?: AbortSignal): Promise<Campaign[]> {
  return sendJsonRequest<Campaign[]>(
    CAMPAIGNS_ENDPOINT,
    { method: 'GET', signal },
    'Failed to load campaigns',
  );
}

export function createCampaign(payload: CampaignPayload): Promise<Campaign> {
  return sendJsonRequest<Campaign>(
    CAMPAIGNS_ENDPOINT,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    'Failed to create campaign',
  );
}

export function updateCampaign(
  campaignId: string,
  payload: CampaignPayload,
): Promise<Campaign> {
  return sendJsonRequest<Campaign>(
    `${CAMPAIGNS_ENDPOINT}/${encodeURIComponent(campaignId)}`,
    {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    'Failed to update campaign',
  );
}

export function updateCampaignStatus(
  campaignId: string,
  status: CampaignStatus,
): Promise<Campaign> {
  return sendJsonRequest<Campaign>(
    `${CAMPAIGNS_ENDPOINT}/${encodeURIComponent(campaignId)}/status`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    },
    'Failed to update campaign status',
  );
}

export function deleteCampaign(campaignId: string): Promise<void> {
  return sendJsonRequest<void>(
    `${CAMPAIGNS_ENDPOINT}/${encodeURIComponent(campaignId)}`,
    { method: 'DELETE' },
    'Failed to delete campaign',
  );
}

export async function fetchCampaignPerformanceByDate(
  campaignId: string,
  date: string,
  signal?: AbortSignal,
): Promise<DailyPerformanceRecord | null> {
  let response: Response;

  try {
    response = await fetch(
      `${CAMPAIGNS_ENDPOINT}/${encodeURIComponent(campaignId)}/performance/${encodeURIComponent(date)}`,
      { method: 'GET', signal },
    );
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw error;
    }
    throw new Error(
      'Unable to connect to the backend API. Check that the Express server is running on port 3001.',
    );
  }

  if (response.status === 404) {
    const parsed = await parseErrorBody(
      response,
      'Performance record not found',
    );
    if (parsed.code === 'PERFORMANCE_NOT_FOUND') {
      return null;
    }
    throw new Error(parsed.message);
  }

  if (!response.ok) {
    const { message } = await parseErrorBody(
      response,
      'Failed to load daily performance record',
    );
    throw new Error(message);
  }

  return (await response.json()) as DailyPerformanceRecord;
}

export function upsertCampaignPerformance(
  campaignId: string,
  date: string,
  payload: DailyPerformanceInput,
): Promise<DailyPerformanceRecord> {
  return sendJsonRequest<DailyPerformanceRecord>(
    `${CAMPAIGNS_ENDPOINT}/${encodeURIComponent(campaignId)}/performance/${encodeURIComponent(date)}`,
    {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    'Failed to save daily performance metrics',
  );
}

export interface AnalyticsQueryInput {
  from?: string;
  to?: string;
  platform?: PlatformFilter;
  status?: CampaignStatusFilter;
  search?: string;
}

export function fetchAnalytics(
  filters: AnalyticsQueryInput,
  signal?: AbortSignal,
): Promise<AnalyticsResponse> {
  const params = new URLSearchParams();

  if (filters.from) {
    params.set('from', filters.from);
  }
  if (filters.to) {
    params.set('to', filters.to);
  }
  if (filters.platform && filters.platform !== 'All') {
    params.set('platform', filters.platform);
  }
  if (filters.status && filters.status !== 'All') {
    params.set('status', filters.status);
  }
  if (filters.search && filters.search.trim() !== '') {
    params.set('search', filters.search.trim());
  }

  const queryString = params.toString();
  const url = queryString
    ? `${ANALYTICS_ENDPOINT}?${queryString}`
    : ANALYTICS_ENDPOINT;

  return sendJsonRequest<AnalyticsResponse>(
    url,
    { method: 'GET', signal },
    'Failed to load analytics report',
  );
}
