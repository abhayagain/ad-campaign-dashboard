import type {
  AdvertisingPlatform,
  AnalyticsCampaignRow,
  AnalyticsDailyPoint,
  AnalyticsFilters,
  AnalyticsPlatformRow,
  AnalyticsResponse,
  AnalyticsStatusRow,
  Campaign,
  CampaignBaseRecord,
  CampaignListFilters,
  CampaignStatus,
  DailyPerformanceRecord,
  MetricSums,
  RateMetrics,
} from '../types/campaign.js';

export function roundTo(value: number, decimals = 2): number {
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

export function createEmptySums(): MetricSums {
  return {
    impressions: 0,
    clicks: 0,
    conversions: 0,
    spend: 0,
    revenue: 0,
  };
}

export function addToSums(target: MetricSums, row: MetricSums): void {
  target.impressions += row.impressions;
  target.clicks += row.clicks;
  target.conversions += row.conversions;
  target.spend = roundTo(target.spend + row.spend, 2);
  target.revenue = roundTo(target.revenue + row.revenue, 2);
}

export function computeRateMetrics(sums: MetricSums): RateMetrics {
  const ctr =
    sums.impressions > 0 ? roundTo((sums.clicks / sums.impressions) * 100, 2) : 0;
  const cpc = sums.clicks > 0 ? roundTo(sums.spend / sums.clicks, 2) : 0;
  const cpa =
    sums.conversions > 0 ? roundTo(sums.spend / sums.conversions, 2) : 0;
  const conversionRate =
    sums.clicks > 0 ? roundTo((sums.conversions / sums.clicks) * 100, 2) : 0;
  const roas = sums.spend > 0 ? roundTo(sums.revenue / sums.spend, 2) : 0;

  return { ctr, cpc, cpa, conversionRate, roas };
}

export function deriveCampaignFromRows(
  base: CampaignBaseRecord,
  rows: readonly DailyPerformanceRecord[],
): Campaign {
  const sums = createEmptySums();
  for (const row of rows) {
    addToSums(sums, row);
  }

  const rates = computeRateMetrics(sums);

  return {
    ...base,
    spend: sums.spend,
    clicks: sums.clicks,
    conversions: sums.conversions,
    roas: rates.roas,
  };
}

export function filterCampaignBaseRecords(
  campaigns: readonly CampaignBaseRecord[],
  filters?: CampaignListFilters,
): CampaignBaseRecord[] {
  if (!filters) {
    return [...campaigns];
  }

  const normalizedSearch = (filters.search ?? '').trim().toLowerCase();

  return campaigns.filter((campaign) => {
    if (filters.platform && campaign.platform !== filters.platform) {
      return false;
    }
    if (filters.status && campaign.status !== filters.status) {
      return false;
    }
    if (
      normalizedSearch !== '' &&
      !campaign.name.toLowerCase().includes(normalizedSearch)
    ) {
      return false;
    }
    return true;
  });
}

export function buildAnalyticsResponse(
  allCampaigns: readonly CampaignBaseRecord[],
  allDailyRows: readonly DailyPerformanceRecord[],
  filters: AnalyticsFilters,
): AnalyticsResponse {
  const matchedCampaigns = filterCampaignBaseRecords(allCampaigns, {
    platform: filters.platform ?? undefined,
    status: filters.status ?? undefined,
    search: filters.search,
  });

  const matchedIds = new Set(matchedCampaigns.map((campaign) => campaign.id));

  const filteredRows = allDailyRows.filter((row) => {
    if (!matchedIds.has(row.campaignId)) {
      return false;
    }
    if (filters.from && row.date < filters.from) {
      return false;
    }
    if (filters.to && row.date > filters.to) {
      return false;
    }
    return true;
  });

  const totalSums = createEmptySums();
  let totalBudget = 0;

  const perCampaignSums = new Map<string, MetricSums>();
  for (const campaign of matchedCampaigns) {
    totalBudget = roundTo(totalBudget + campaign.budget, 2);
    perCampaignSums.set(campaign.id, createEmptySums());
  }

  const dailyMap = new Map<string, MetricSums>();

  for (const row of filteredRows) {
    addToSums(totalSums, row);

    const campaignSums = perCampaignSums.get(row.campaignId);
    if (campaignSums) {
      addToSums(campaignSums, row);
    }

    let daySums = dailyMap.get(row.date);
    if (!daySums) {
      daySums = createEmptySums();
      dailyMap.set(row.date, daySums);
    }
    addToSums(daySums, row);
  }

  const dailySeries: AnalyticsDailyPoint[] = Array.from(dailyMap.entries())
    .sort(([dateA], [dateB]) => dateA.localeCompare(dateB))
    .map(([date, sums]) => ({
      date,
      ...sums,
      ...computeRateMetrics(sums),
    }));

  const platformMap = new Map<
    AdvertisingPlatform,
    { campaignCount: number; budget: number; sums: MetricSums }
  >();
  const statusMap = new Map<
    CampaignStatus,
    { campaignCount: number; budget: number; sums: MetricSums }
  >();

  const perCampaign: AnalyticsCampaignRow[] = matchedCampaigns.map(
    (campaign) => {
      const sums = perCampaignSums.get(campaign.id) ?? createEmptySums();

      let platformBucket = platformMap.get(campaign.platform);
      if (!platformBucket) {
        platformBucket = {
          campaignCount: 0,
          budget: 0,
          sums: createEmptySums(),
        };
        platformMap.set(campaign.platform, platformBucket);
      }
      platformBucket.campaignCount += 1;
      platformBucket.budget = roundTo(
        platformBucket.budget + campaign.budget,
        2,
      );
      addToSums(platformBucket.sums, sums);

      let statusBucket = statusMap.get(campaign.status);
      if (!statusBucket) {
        statusBucket = {
          campaignCount: 0,
          budget: 0,
          sums: createEmptySums(),
        };
        statusMap.set(campaign.status, statusBucket);
      }
      statusBucket.campaignCount += 1;
      statusBucket.budget = roundTo(statusBucket.budget + campaign.budget, 2);
      addToSums(statusBucket.sums, sums);

      return {
        ...campaign,
        ...sums,
        ...computeRateMetrics(sums),
      };
    },
  );

  const platformBreakdown: AnalyticsPlatformRow[] = Array.from(
    platformMap.entries(),
  ).map(([platform, bucket]) => ({
    platform,
    campaignCount: bucket.campaignCount,
    budget: bucket.budget,
    ...bucket.sums,
    ...computeRateMetrics(bucket.sums),
  }));

  const statusBreakdown: AnalyticsStatusRow[] = Array.from(
    statusMap.entries(),
  ).map(([status, bucket]) => ({
    status,
    campaignCount: bucket.campaignCount,
    budget: bucket.budget,
    ...bucket.sums,
    ...computeRateMetrics(bucket.sums),
  }));

  return {
    filters,
    totals: {
      campaignCount: matchedCampaigns.length,
      budget: totalBudget,
      ...totalSums,
      ...computeRateMetrics(totalSums),
    },
    dailySeries,
    perCampaign,
    platformBreakdown,
    statusBreakdown,
  };
}
