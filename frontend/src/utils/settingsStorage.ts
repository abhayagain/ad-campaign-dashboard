import type {
  AppSettings,
  ReportingPeriodPreset,
  SharedFilters,
} from '../types';

const SETTINGS_STORAGE_KEY = 'admetrics_settings_v1';

export const DEFAULT_SETTINGS: AppSettings = {
  accountName: 'Acme Digital',
  defaultReportingPeriod: '14d',
};

const VALID_PERIODS: readonly ReportingPeriodPreset[] = [
  '7d',
  '14d',
  '30d',
  'all',
];

export function loadSettings(): AppSettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) {
      return { ...DEFAULT_SETTINGS };
    }

    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    const accountName =
      typeof parsed.accountName === 'string' &&
      parsed.accountName.trim().length > 0
        ? parsed.accountName.trim()
        : DEFAULT_SETTINGS.accountName;

    const defaultReportingPeriod =
      typeof parsed.defaultReportingPeriod === 'string' &&
      VALID_PERIODS.includes(
        parsed.defaultReportingPeriod as ReportingPeriodPreset,
      )
        ? (parsed.defaultReportingPeriod as ReportingPeriodPreset)
        : DEFAULT_SETTINGS.defaultReportingPeriod;

    return { accountName, defaultReportingPeriod };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: AppSettings): AppSettings {
  const sanitized: AppSettings = {
    accountName: settings.accountName.trim() || DEFAULT_SETTINGS.accountName,
    defaultReportingPeriod: settings.defaultReportingPeriod,
  };

  try {
    window.localStorage.setItem(
      SETTINGS_STORAGE_KEY,
      JSON.stringify(sanitized),
    );
  } catch {
    // Ignore storage quota / privacy mode errors cleanly
  }

  return sanitized;
}

export function resetSettings(): AppSettings {
  try {
    window.localStorage.removeItem(SETTINGS_STORAGE_KEY);
  } catch {
    // Ignore storage errors cleanly
  }
  return { ...DEFAULT_SETTINGS };
}

export function getTodayUtcDateString(referenceDate = new Date()): string {
  return new Date(
    Date.UTC(
      referenceDate.getUTCFullYear(),
      referenceDate.getUTCMonth(),
      referenceDate.getUTCDate(),
    ),
  )
    .toISOString()
    .slice(0, 10);
}

export function getDateRangeForPreset(
  preset: ReportingPeriodPreset,
  referenceDate = new Date(),
): { from: string; to: string } {
  if (preset === 'all') {
    return { from: '', to: '' };
  }

  const daysMap: Record<Exclude<ReportingPeriodPreset, 'all'>, number> = {
    '7d': 7,
    '14d': 14,
    '30d': 30,
  };

  const endUtcMs = Date.UTC(
    referenceDate.getUTCFullYear(),
    referenceDate.getUTCMonth(),
    referenceDate.getUTCDate(),
  );
  const startUtcMs = endUtcMs - (daysMap[preset] - 1) * 86_400_000;

  return {
    from: new Date(startUtcMs).toISOString().slice(0, 10),
    to: new Date(endUtcMs).toISOString().slice(0, 10),
  };
}

export function createFiltersFromSettings(
  settings: AppSettings,
): SharedFilters {
  const range = getDateRangeForPreset(settings.defaultReportingPeriod);
  return {
    preset: settings.defaultReportingPeriod,
    from: range.from,
    to: range.to,
    platform: 'All',
    status: 'All',
    search: '',
  };
}
