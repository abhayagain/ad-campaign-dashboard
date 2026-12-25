export interface SqliteCampaignRow {
  id: string;
  name: string;
  platform: string;
  objective: string;
  status: string;
  budget: number;
  createdAt: string;
  updatedAt: string;
}

export interface SqliteDailyMetricRow {
  id: string;
  campaignId: string;
  date: string;
  impressions: number;
  clicks: number;
  conversions: number;
  spend: number;
  revenue: number;
  createdAt: string;
  updatedAt: string;
}

export interface SqliteMetadataRow {
  key: string;
  value: string;
  updatedAt: string;
}

export interface SnapshotSummary {
  campaignCount: number;
  metricCount: number;
  metadataCount: number;
  totalBudget: number;
  totalImpressions: number;
  totalClicks: number;
  totalConversions: number;
  totalSpend: number;
  totalRevenue: number;
  campaignIds: string[];
  metricIds: string[];
  metadataKeys: string[];
}

export interface SqliteSnapshot {
  exists: boolean;
  campaigns: SqliteCampaignRow[];
  dailyMetrics: SqliteDailyMetricRow[];
  appMetadata: SqliteMetadataRow[];
  summary: SnapshotSummary;
}

export function summarizeRecords(
  campaigns: Array<{ id: string; budget: number }>,
  dailyMetrics: Array<{
    id: string;
    impressions: number;
    clicks: number;
    conversions: number;
    spend: number;
    revenue: number;
  }>,
  appMetadata: Array<{ key: string }>,
): SnapshotSummary;

export function readSqliteSnapshot(sqlitePath: string): SqliteSnapshot;

export function copySnapshotToEmptyTarget(
  snapshot: SqliteSnapshot,
  targetAdapter: {
    countTargetRows(): Promise<{
      campaigns: number;
      dailyMetrics: number;
      appMetadata: number;
    }>;
    runInTransaction(
      fn: (tx: {
        insertCampaign(c: SqliteCampaignRow): Promise<void>;
        insertDailyMetric(m: SqliteDailyMetricRow): Promise<void>;
        insertMetadata(meta: SqliteMetadataRow): Promise<void>;
      }) => Promise<void>,
    ): Promise<void>;
  },
): Promise<{
  copied: boolean;
  reason?: string;
  campaigns?: number;
  dailyMetrics?: number;
  appMetadata?: number;
}>;

export function verifyPrismaTargetMatchesSnapshot(
  snapshot: SqliteSnapshot,
  prismaClient: {
    campaign: { findMany(): Promise<Array<{ id: string; budget: number }>> };
    dailyPerformance: {
      findMany(): Promise<
        Array<{
          id: string;
          date: string;
          impressions: number;
          clicks: number;
          conversions: number;
          spend: number;
          revenue: number;
        }>
      >;
    };
    appMetadata: { findMany(): Promise<Array<{ key: string }>> };
  },
): Promise<SnapshotSummary>;
