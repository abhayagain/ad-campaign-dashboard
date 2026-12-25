import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import './App.css';
import {
  createCampaign,
  deleteCampaign,
  fetchAnalytics,
  fetchCampaigns,
  fetchHealth,
  updateCampaign,
  updateCampaignStatus,
} from './api/campaignsApi';
import { CampaignInsights } from './components/CampaignInsights';
import { CampaignTable } from './components/CampaignTable';
import { FilterBar } from './components/FilterBar';
import { Header } from './components/Header';
import { MetricCard } from './components/MetricCard';
import { NotificationToast } from './components/NotificationToast';
import { Sidebar } from './components/Sidebar';
import { NAV_ITEMS } from './data/mockData';

const PerformanceChart = lazy(() =>
  import('./components/PerformanceChart').then((module) => ({
    default: module.PerformanceChart,
  })),
);
const CampaignManagementPage = lazy(() =>
  import('./components/CampaignManagementPage').then((module) => ({
    default: module.CampaignManagementPage,
  })),
);
const AnalyticsPage = lazy(() =>
  import('./components/AnalyticsPage').then((module) => ({
    default: module.AnalyticsPage,
  })),
);
const SettingsPage = lazy(() =>
  import('./components/SettingsPage').then((module) => ({
    default: module.SettingsPage,
  })),
);

function SectionLoadingFallback({ message }: { message: string }) {
  return (
    <div className="dashboard-content">
      <div className="panel-card">
        <div className="api-state-box" role="status" aria-live="polite">
          <p className="api-state-title">{message}</p>
          <p className="api-state-subtitle">Preparing workspace view...</p>
        </div>
      </div>
    </div>
  );
}

const PAGE_TITLES: Record<ActivePage, string> = {
  overview: 'AdMetrics — Campaign Overview',
  campaigns: 'AdMetrics — Campaign Management',
  analytics: 'AdMetrics — Campaign Analytics',
  settings: 'AdMetrics — Workspace Settings',
};
import type {
  ActivePage,
  AnalyticsResponse,
  AppSettings,
  BackendHealthStatus,
  Campaign,
  CampaignPayload,
  CampaignStatus,
  DailyPerformanceRecord,
  DashboardMetric,
  NotificationBanner,
  SharedFilters,
} from './types';
import {
  formatCurrency,
  formatCurrencyDecimal,
  formatNumber,
  formatPercent,
  formatRoas,
} from './utils/campaignHelpers';
import {
  createFiltersFromSettings,
  loadSettings,
  resetSettings,
  saveSettings,
} from './utils/settingsStorage';

function getWorkspaceBadgeLabel(
  campaigns: Campaign[],
  fallback: string,
): string {
  const hasDemoSeedData = campaigns.some((campaign) =>
    /^cmp-0[1-6]$/.test(campaign.id),
  );
  return hasDemoSeedData ? 'Includes Demo Seed Data' : fallback;
}

function formatFilterDateRangeLabel(filters: SharedFilters): string {
  if (filters.from && filters.to) {
    return `${filters.from} to ${filters.to} (UTC)`;
  }
  if (filters.from) {
    return `From ${filters.from} (UTC)`;
  }
  if (filters.to) {
    return `Through ${filters.to} (UTC)`;
  }
  return 'All Dates (UTC)';
}

function buildOverviewMetrics(
  analytics: AnalyticsResponse | null,
  isLoading: boolean,
  errorMessage: string | null,
): DashboardMetric[] {
  if (isLoading && !analytics) {
    return [
      {
        id: 'total-spend',
        label: 'Total Spend',
        value: '—',
        icon: 'spend',
        supportingText: 'Loading from API...',
        trend: 'neutral',
      },
      {
        id: 'impressions',
        label: 'Impressions',
        value: '—',
        icon: 'impressions',
        supportingText: 'Loading from API...',
        trend: 'neutral',
      },
      {
        id: 'clicks',
        label: 'Clicks',
        value: '—',
        icon: 'clicks',
        supportingText: 'Loading from API...',
        trend: 'neutral',
      },
      {
        id: 'conversions',
        label: 'Conversions',
        value: '—',
        icon: 'conversions',
        supportingText: 'Loading from API...',
        trend: 'neutral',
      },
      {
        id: 'roas',
        label: 'ROAS',
        value: '—',
        icon: 'roas',
        supportingText: 'Loading from API...',
        trend: 'neutral',
      },
    ];
  }

  if (errorMessage || !analytics) {
    return [
      {
        id: 'total-spend',
        label: 'Total Spend',
        value: '—',
        icon: 'spend',
        supportingText: 'API data unavailable',
        trend: 'neutral',
      },
      {
        id: 'impressions',
        label: 'Impressions',
        value: '—',
        icon: 'impressions',
        supportingText: 'API data unavailable',
        trend: 'neutral',
      },
      {
        id: 'clicks',
        label: 'Clicks',
        value: '—',
        icon: 'clicks',
        supportingText: 'API data unavailable',
        trend: 'neutral',
      },
      {
        id: 'conversions',
        label: 'Conversions',
        value: '—',
        icon: 'conversions',
        supportingText: 'API data unavailable',
        trend: 'neutral',
      },
      {
        id: 'roas',
        label: 'ROAS',
        value: '—',
        icon: 'roas',
        supportingText: 'API data unavailable',
        trend: 'neutral',
      },
    ];
  }

  const { totals } = analytics;
  return [
    {
      id: 'total-spend',
      label: 'Total Spend',
      value: formatCurrencyDecimal(totals.spend),
      icon: 'spend',
      supportingText: `Allocated budget: ${formatCurrency(totals.budget)}`,
      trend: 'up',
    },
    {
      id: 'impressions',
      label: 'Impressions',
      value: formatNumber(totals.impressions),
      icon: 'impressions',
      supportingText: `CTR: ${formatPercent(totals.ctr)}`,
      trend: 'up',
    },
    {
      id: 'clicks',
      label: 'Clicks',
      value: formatNumber(totals.clicks),
      icon: 'clicks',
      supportingText: `Avg CPC: ${formatCurrencyDecimal(totals.cpc)}`,
      trend: 'up',
    },
    {
      id: 'conversions',
      label: 'Conversions',
      value: formatNumber(totals.conversions),
      icon: 'conversions',
      supportingText: `CVR: ${formatPercent(totals.conversionRate)} · CPA: ${formatCurrencyDecimal(totals.cpa)}`,
      trend: 'up',
    },
    {
      id: 'roas',
      label: 'ROAS',
      value: formatRoas(totals.roas),
      icon: 'roas',
      supportingText: `Revenue: ${formatCurrencyDecimal(totals.revenue)}`,
      trend: totals.roas >= 1 ? 'up' : 'neutral',
    },
  ];
}

export function App() {
  const [activePage, setActivePage] = useState<ActivePage>('overview');
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [filters, setFilters] = useState<SharedFilters>(() =>
    createFiltersFromSettings(loadSettings()),
  );

  const [health, setHealth] = useState<BackendHealthStatus | null>(null);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [isLoadingCampaigns, setIsLoadingCampaigns] = useState(true);
  const [campaignsError, setCampaignsError] = useState<string | null>(null);

  const [analytics, setAnalytics] = useState<AnalyticsResponse | null>(null);
  const [isLoadingAnalytics, setIsLoadingAnalytics] = useState(true);
  const [analyticsError, setAnalyticsError] = useState<string | null>(null);

  const [notification, setNotification] = useState<NotificationBanner | null>(
    null,
  );

  const campaignsReqRef = useRef(0);
  const analyticsReqRef = useRef(0);
  const campaignsAbortRef = useRef<AbortController | null>(null);
  const analyticsAbortRef = useRef<AbortController | null>(null);
  const prevSearchRef = useRef(filters.search);

  const isInvalidDateRange =
    filters.from !== '' && filters.to !== '' && filters.from > filters.to;

  const showNotification = useCallback(
    (text: string, tone: NotificationBanner['tone'] = 'success') => {
      setNotification({
        id: `${Date.now()}`,
        text,
        tone,
      });
    },
    [],
  );

  const runFetchHealth = useCallback(async (signal?: AbortSignal) => {
    try {
      const status = await fetchHealth(signal);
      setHealth(status);
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        return;
      }
      setHealth(null);
    }
  }, []);

  const runFetchCampaigns = useCallback(async () => {
    campaignsAbortRef.current?.abort();
    const controller = new AbortController();
    campaignsAbortRef.current = controller;
    const reqId = ++campaignsReqRef.current;

    setIsLoadingCampaigns(true);
    setCampaignsError(null);

    try {
      const data = await fetchCampaigns(controller.signal);
      if (reqId !== campaignsReqRef.current) {
        return;
      }
      setCampaigns(data);
    } catch (error) {
      if (
        controller.signal.aborted ||
        (error instanceof DOMException && error.name === 'AbortError')
      ) {
        return;
      }
      if (reqId !== campaignsReqRef.current) {
        return;
      }
      setCampaigns([]);
      setCampaignsError(
        error instanceof Error ? error.message : 'Failed to load campaigns.',
      );
    } finally {
      if (reqId === campaignsReqRef.current) {
        setIsLoadingCampaigns(false);
      }
    }
  }, []);

  const runFetchAnalytics = useCallback(async (activeFilters: SharedFilters) => {
    if (
      activeFilters.from !== '' &&
      activeFilters.to !== '' &&
      activeFilters.from > activeFilters.to
    ) {
      analyticsAbortRef.current?.abort();
      setIsLoadingAnalytics(false);
      setAnalyticsError('Start date "From" cannot be later than "To".');
      return;
    }

    analyticsAbortRef.current?.abort();
    const controller = new AbortController();
    analyticsAbortRef.current = controller;
    const reqId = ++analyticsReqRef.current;

    setIsLoadingAnalytics(true);
    setAnalyticsError(null);

    try {
      const report = await fetchAnalytics(
        {
          from: activeFilters.from,
          to: activeFilters.to,
          platform: activeFilters.platform,
          status: activeFilters.status,
          search: activeFilters.search,
        },
        controller.signal,
      );
      if (reqId !== analyticsReqRef.current) {
        return;
      }
      setAnalytics(report);
    } catch (error) {
      if (
        controller.signal.aborted ||
        (error instanceof DOMException && error.name === 'AbortError')
      ) {
        return;
      }
      if (reqId !== analyticsReqRef.current) {
        return;
      }
      setAnalytics(null);
      setAnalyticsError(
        error instanceof Error ? error.message : 'Failed to load analytics.',
      );
    } finally {
      if (reqId === analyticsReqRef.current) {
        setIsLoadingAnalytics(false);
      }
    }
  }, []);

  const refreshAllData = useCallback(
    async (activeFilters: SharedFilters) => {
      await Promise.all([
        runFetchCampaigns(),
        runFetchAnalytics(activeFilters),
        runFetchHealth(),
      ]);
    },
    [runFetchAnalytics, runFetchCampaigns, runFetchHealth],
  );

  // Initial campaigns + health load on mount (no synchronous setState inside effect)
  useEffect(() => {
    const controller = new AbortController();
    const reqId = ++campaignsReqRef.current;

    async function loadInitialCampaigns() {
      try {
        const [campaignList, healthStatus] = await Promise.all([
          fetchCampaigns(controller.signal),
          fetchHealth(controller.signal).catch(() => null),
        ]);
        if (reqId !== campaignsReqRef.current) {
          return;
        }
        setCampaigns(campaignList);
        setCampaignsError(null);
        if (healthStatus) {
          setHealth(healthStatus);
        }
      } catch (error) {
        if (
          controller.signal.aborted ||
          (error instanceof DOMException && error.name === 'AbortError')
        ) {
          return;
        }
        if (reqId !== campaignsReqRef.current) {
          return;
        }
        setCampaigns([]);
        setCampaignsError(
          error instanceof Error ? error.message : 'Failed to load campaigns.',
        );
      } finally {
        if (reqId === campaignsReqRef.current) {
          setIsLoadingCampaigns(false);
        }
      }
    }

    void loadInitialCampaigns();

    return () => {
      controller.abort();
    };
  }, []);

  useEffect(() => {
    document.title = PAGE_TITLES[activePage];
  }, [activePage]);

  // Load analytics whenever filters change (debounces search typing, aborts stale requests)
  useEffect(() => {
    if (isInvalidDateRange) {
      return;
    }

    const searchChanged = prevSearchRef.current !== filters.search;
    prevSearchRef.current = filters.search;
    const debounceMs = searchChanged && filters.search !== '' ? 180 : 0;

    const controller = new AbortController();
    analyticsAbortRef.current?.abort();
    analyticsAbortRef.current = controller;
    const reqId = ++analyticsReqRef.current;

    async function loadFilteredAnalytics() {
      try {
        const report = await fetchAnalytics(
          {
            from: filters.from,
            to: filters.to,
            platform: filters.platform,
            status: filters.status,
            search: filters.search,
          },
          controller.signal,
        );
        if (reqId !== analyticsReqRef.current) {
          return;
        }
        setAnalytics(report);
        setAnalyticsError(null);
      } catch (error) {
        if (
          controller.signal.aborted ||
          (error instanceof DOMException && error.name === 'AbortError')
        ) {
          return;
        }
        if (reqId !== analyticsReqRef.current) {
          return;
        }
        setAnalytics(null);
        setAnalyticsError(
          error instanceof Error ? error.message : 'Failed to load analytics.',
        );
      } finally {
        if (reqId === analyticsReqRef.current) {
          setIsLoadingAnalytics(false);
        }
      }
    }

    const timerId = window.setTimeout(() => {
      void loadFilteredAnalytics();
    }, debounceMs);

    return () => {
      window.clearTimeout(timerId);
      controller.abort();
    };
  }, [filters, isInvalidDateRange]);

  useEffect(() => {
    if (!notification) {
      return;
    }

    const timerId = window.setTimeout(() => {
      setNotification(null);
    }, 4500);

    return () => window.clearTimeout(timerId);
  }, [notification]);

  const handleSelectPage = useCallback((page: ActivePage) => {
    setActivePage(page);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const handleFiltersChange = useCallback((nextFilters: SharedFilters) => {
    setFilters(nextFilters);
    const invalidRange =
      nextFilters.from !== '' &&
      nextFilters.to !== '' &&
      nextFilters.from > nextFilters.to;

    if (invalidRange) {
      analyticsAbortRef.current?.abort();
      setIsLoadingAnalytics(false);
      setAnalyticsError('Start date "From" cannot be later than "To".');
    } else {
      setIsLoadingAnalytics(true);
      setAnalyticsError(null);
    }
  }, []);

  const defaultFilters = useMemo(
    () => createFiltersFromSettings(settings),
    [settings],
  );

  const handleResetFilters = useCallback(() => {
    handleFiltersChange(defaultFilters);
  }, [defaultFilters, handleFiltersChange]);

  async function handleCreateCampaign(payload: CampaignPayload): Promise<void> {
    const created = await createCampaign(payload);
    await refreshAllData(filters);
    showNotification(`Created campaign "${created.name}".`, 'success');
  }

  async function handleUpdateCampaign(
    campaignId: string,
    payload: CampaignPayload,
  ): Promise<void> {
    const updated = await updateCampaign(campaignId, payload);
    await refreshAllData(filters);
    showNotification(`Updated campaign "${updated.name}".`, 'success');
  }

  async function handleChangeCampaignStatus(
    campaign: Campaign,
    nextStatus: CampaignStatus,
  ): Promise<void> {
    try {
      const updated = await updateCampaignStatus(campaign.id, nextStatus);
      await refreshAllData(filters);
      showNotification(
        `Campaign "${updated.name}" is now ${updated.status}.`,
        'info',
      );
    } catch (error) {
      showNotification(
        error instanceof Error
          ? error.message
          : 'Failed to update campaign status.',
        'error',
      );
    }
  }

  async function handleDeleteCampaign(campaign: Campaign): Promise<void> {
    await deleteCampaign(campaign.id);
    await refreshAllData(filters);
    showNotification(`Deleted campaign "${campaign.name}".`, 'info');
  }

  async function handlePerformanceSaved(
    campaign: Campaign,
    record: DailyPerformanceRecord,
  ): Promise<void> {
    await refreshAllData(filters);
    showNotification(
      `Saved daily metrics for "${campaign.name}" on ${record.date}.`,
      'success',
    );
  }

  function handleSaveSettings(nextSettings: AppSettings) {
    const saved = saveSettings(nextSettings);
    setSettings(saved);
    const updatedFilters = createFiltersFromSettings(saved);
    handleFiltersChange(updatedFilters);
    showNotification(
      'Workspace settings saved and applied to reporting defaults.',
      'success',
    );
  }

  function handleResetSettings() {
    const defaults = resetSettings();
    setSettings(defaults);
    const updatedFilters = createFiltersFromSettings(defaults);
    handleFiltersChange(updatedFilters);
    showNotification('Settings restored to defaults.', 'info');
  }

  const overviewBadgeLabel = useMemo(
    () => getWorkspaceBadgeLabel(campaigns, 'Workspace Overview'),
    [campaigns],
  );
  const campaignsBadgeLabel = useMemo(
    () => getWorkspaceBadgeLabel(campaigns, 'Campaign Workspace'),
    [campaigns],
  );
  const analyticsBadgeLabel = useMemo(
    () => getWorkspaceBadgeLabel(campaigns, 'Filtered Reporting'),
    [campaigns],
  );
  const dateRangeLabel = useMemo(
    () => formatFilterDateRangeLabel(filters),
    [filters],
  );
  const hasActiveFilters =
    filters.from !== defaultFilters.from ||
    filters.to !== defaultFilters.to ||
    filters.platform !== 'All' ||
    filters.status !== 'All' ||
    filters.search.trim() !== '';

  const overviewMetrics = useMemo(
    () =>
      buildOverviewMetrics(analytics, isLoadingAnalytics, analyticsError),
    [analytics, isLoadingAnalytics, analyticsError],
  );

  return (
    <div className="dashboard-shell">
      <Sidebar
        items={NAV_ITEMS}
        activePage={activePage}
        onSelectPage={handleSelectPage}
        accountName={settings.accountName}
      />

      <main className="dashboard-main">
        <NotificationToast
          notification={notification}
          onDismiss={() => setNotification(null)}
        />

        {activePage === 'overview' && (
          <div className="dashboard-content">
            <Header
              title="Campaign Overview"
              subtitle="Monitor advertising performance across your active and historical campaigns."
              badgeLabel={overviewBadgeLabel}
              dateRangeLabel={dateRangeLabel}
              accountName={settings.accountName}
            />

            <FilterBar
              filters={filters}
              onChange={handleFiltersChange}
              onReset={handleResetFilters}
            />

            <section
              className="metrics-grid"
              aria-label="Key advertising performance metrics"
            >
              {overviewMetrics.map((metric) => (
                <MetricCard key={metric.id} metric={metric} />
              ))}
            </section>

            <CampaignInsights
              allCampaigns={campaigns}
              periodCampaigns={analytics?.perCampaign ?? []}
              isLoading={isLoadingAnalytics}
              errorMessage={analyticsError}
            />

            <Suspense
              fallback={
                <div className="panel-card">
                  <div className="api-state-box" role="status" aria-live="polite">
                    <p className="api-state-title">Loading performance chart...</p>
                  </div>
                </div>
              }
            >
              <PerformanceChart
                data={analytics?.dailySeries ?? []}
                isLoading={isLoadingAnalytics}
                errorMessage={analyticsError}
                onRetry={() => void runFetchAnalytics(filters)}
              />
            </Suspense>

            <CampaignTable
              campaigns={analytics?.perCampaign ?? []}
              isLoading={isLoadingAnalytics}
              errorMessage={analyticsError}
              onRetry={() => void runFetchAnalytics(filters)}
              hasActiveFilters={hasActiveFilters}
              onResetFilters={handleResetFilters}
              onOpenCampaigns={() => handleSelectPage('campaigns')}
            />
          </div>
        )}

        {activePage === 'campaigns' && (
          <Suspense
            fallback={
              <SectionLoadingFallback message="Loading Campaign Management..." />
            }
          >
            <CampaignManagementPage
              campaigns={campaigns}
              accountName={settings.accountName}
              badgeLabel={campaignsBadgeLabel}
              isLoading={isLoadingCampaigns}
              errorMessage={campaignsError}
              onRetry={() => void runFetchCampaigns()}
              onCreateCampaign={handleCreateCampaign}
              onUpdateCampaign={handleUpdateCampaign}
              onChangeStatus={handleChangeCampaignStatus}
              onDeleteCampaign={handleDeleteCampaign}
              onPerformanceSaved={handlePerformanceSaved}
            />
          </Suspense>
        )}

        {activePage === 'analytics' && (
          <Suspense
            fallback={
              <SectionLoadingFallback message="Loading Campaign Analytics..." />
            }
          >
            <AnalyticsPage
              analytics={analytics}
              filters={filters}
              dateRangeLabel={dateRangeLabel}
              accountName={settings.accountName}
              badgeLabel={analyticsBadgeLabel}
              isLoading={isLoadingAnalytics}
              errorMessage={analyticsError}
              onChangeFilters={handleFiltersChange}
              onResetFilters={handleResetFilters}
              onRetry={() => void runFetchAnalytics(filters)}
            />
          </Suspense>
        )}

        {activePage === 'settings' && (
          <Suspense
            fallback={
              <SectionLoadingFallback message="Loading Workspace Settings..." />
            }
          >
            <SettingsPage
              settings={settings}
              health={health}
              onSaveSettings={handleSaveSettings}
              onResetSettings={handleResetSettings}
              onRefreshHealth={() => void runFetchHealth()}
            />
          </Suspense>
        )}
      </main>
    </div>
  );
}

export default App;
