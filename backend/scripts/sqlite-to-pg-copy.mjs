import { existsSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

function roundTo(value, decimals = 2) {
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

export function summarizeRecords(campaigns, dailyMetrics, appMetadata) {
  const campaignIds = campaigns.map((c) => c.id).sort();
  const metricIds = dailyMetrics.map((m) => m.id).sort();
  const metadataKeys = appMetadata.map((m) => m.key).sort();

  let totalBudget = 0;
  for (const c of campaigns) {
    totalBudget = roundTo(totalBudget + Number(c.budget), 2);
  }

  let totalImpressions = 0;
  let totalClicks = 0;
  let totalConversions = 0;
  let totalSpend = 0;
  let totalRevenue = 0;

  for (const m of dailyMetrics) {
    totalImpressions += Number(m.impressions);
    totalClicks += Number(m.clicks);
    totalConversions += Number(m.conversions);
    totalSpend = roundTo(totalSpend + Number(m.spend), 2);
    totalRevenue = roundTo(totalRevenue + Number(m.revenue), 2);
  }

  return {
    campaignCount: campaigns.length,
    metricCount: dailyMetrics.length,
    metadataCount: appMetadata.length,
    totalBudget,
    totalImpressions,
    totalClicks,
    totalConversions,
    totalSpend,
    totalRevenue,
    campaignIds,
    metricIds,
    metadataKeys,
  };
}

export function readSqliteSnapshot(sqlitePath) {
  if (!sqlitePath || !existsSync(sqlitePath)) {
    return {
      exists: false,
      campaigns: [],
      dailyMetrics: [],
      appMetadata: [],
      summary: summarizeRecords([], [], []),
    };
  }

  const db = new DatabaseSync(sqlitePath, { readOnly: true });
  try {
    const tableRows = db
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table'")
      .all();
    const tableNames = new Set(tableRows.map((row) => String(row.name)));

    const campaigns = tableNames.has('campaigns')
      ? db
          .prepare(
            'SELECT id, name, platform, objective, status, budget, created_at, updated_at FROM campaigns ORDER BY id ASC',
          )
          .all()
          .map((row) => ({
            id: String(row.id),
            name: String(row.name),
            platform: String(row.platform),
            objective: String(row.objective),
            status: String(row.status),
            budget: Number(row.budget),
            createdAt: String(row.created_at),
            updatedAt: String(row.updated_at),
          }))
      : [];

    const dailyMetrics = tableNames.has('daily_performance')
      ? db
          .prepare(
            'SELECT id, campaign_id, date, impressions, clicks, conversions, spend, revenue, created_at, updated_at FROM daily_performance ORDER BY id ASC',
          )
          .all()
          .map((row) => ({
            id: String(row.id),
            campaignId: String(row.campaign_id),
            date: String(row.date),
            impressions: Number(row.impressions),
            clicks: Number(row.clicks),
            conversions: Number(row.conversions),
            spend: Number(row.spend),
            revenue: Number(row.revenue),
            createdAt: String(row.created_at),
            updatedAt: String(row.updated_at),
          }))
      : [];

    const appMetadata = tableNames.has('app_metadata')
      ? db
          .prepare(
            'SELECT key, value, updated_at FROM app_metadata ORDER BY key ASC',
          )
          .all()
          .map((row) => ({
            key: String(row.key),
            value: String(row.value),
            updatedAt: String(row.updated_at),
          }))
      : [];

    return {
      exists: true,
      campaigns,
      dailyMetrics,
      appMetadata,
      summary: summarizeRecords(campaigns, dailyMetrics, appMetadata),
    };
  } finally {
    db.close();
  }
}

export async function copySnapshotToEmptyTarget(snapshot, targetAdapter) {
  const counts = await targetAdapter.countTargetRows();

  if (
    counts.campaigns > 0 ||
    counts.dailyMetrics > 0 ||
    counts.appMetadata > 0
  ) {
    throw new Error(
      `Target PostgreSQL database is not empty (campaigns=${counts.campaigns}, daily_performance=${counts.dailyMetrics}, app_metadata=${counts.appMetadata}). Refusing to copy to avoid duplication or overwriting existing data.`,
    );
  }

  if (
    snapshot.campaigns.length === 0 &&
    snapshot.dailyMetrics.length === 0 &&
    snapshot.appMetadata.length === 0
  ) {
    return {
      copied: false,
      reason: snapshot.exists ? 'source-empty' : 'source-missing',
    };
  }

  await targetAdapter.runInTransaction(async (tx) => {
    for (const c of snapshot.campaigns) {
      await tx.insertCampaign(c);
    }
    for (const m of snapshot.dailyMetrics) {
      await tx.insertDailyMetric(m);
    }
    for (const meta of snapshot.appMetadata) {
      await tx.insertMetadata(meta);
    }
  });

  return {
    copied: true,
    campaigns: snapshot.campaigns.length,
    dailyMetrics: snapshot.dailyMetrics.length,
    appMetadata: snapshot.appMetadata.length,
  };
}

export async function verifyPrismaTargetMatchesSnapshot(
  snapshot,
  prismaClient,
) {
  const [pgCampaigns, pgMetrics, pgMetadata] = await Promise.all([
    prismaClient.campaign.findMany(),
    prismaClient.dailyPerformance.findMany(),
    prismaClient.appMetadata.findMany(),
  ]);

  const targetSummary = summarizeRecords(pgCampaigns, pgMetrics, pgMetadata);
  const sourceSummary = snapshot.summary;

  const checks = [
    ['campaignCount', sourceSummary.campaignCount, targetSummary.campaignCount],
    ['metricCount', sourceSummary.metricCount, targetSummary.metricCount],
    ['metadataCount', sourceSummary.metadataCount, targetSummary.metadataCount],
    ['totalBudget', sourceSummary.totalBudget, targetSummary.totalBudget],
    [
      'totalImpressions',
      sourceSummary.totalImpressions,
      targetSummary.totalImpressions,
    ],
    ['totalClicks', sourceSummary.totalClicks, targetSummary.totalClicks],
    [
      'totalConversions',
      sourceSummary.totalConversions,
      targetSummary.totalConversions,
    ],
    ['totalSpend', sourceSummary.totalSpend, targetSummary.totalSpend],
    ['totalRevenue', sourceSummary.totalRevenue, targetSummary.totalRevenue],
  ];

  for (const [label, expected, actual] of checks) {
    if (expected !== actual) {
      throw new Error(
        `PostgreSQL verification failed for ${label}: expected ${expected}, found ${actual}.`,
      );
    }
  }

  if (
    JSON.stringify(sourceSummary.campaignIds) !==
    JSON.stringify(targetSummary.campaignIds)
  ) {
    throw new Error(
      'PostgreSQL verification failed: campaign IDs do not match SQLite snapshot.',
    );
  }

  if (
    JSON.stringify(sourceSummary.metricIds) !==
    JSON.stringify(targetSummary.metricIds)
  ) {
    throw new Error(
      'PostgreSQL verification failed: daily_performance IDs do not match SQLite snapshot.',
    );
  }

  if (
    JSON.stringify(sourceSummary.metadataKeys) !==
    JSON.stringify(targetSummary.metadataKeys)
  ) {
    throw new Error(
      'PostgreSQL verification failed: app_metadata keys do not match SQLite snapshot.',
    );
  }

  // Verify exact dates and UTC timestamps for migrated records
  const toIso = (val) => new Date(val).toISOString();

  const sourceCampaignsById = new Map(
    snapshot.campaigns.map((c) => [c.id, c]),
  );
  for (const pgCampaign of pgCampaigns) {
    const src = sourceCampaignsById.get(pgCampaign.id);
    if (
      !src ||
      toIso(src.createdAt) !== toIso(pgCampaign.createdAt) ||
      toIso(src.updatedAt) !== toIso(pgCampaign.updatedAt)
    ) {
      throw new Error(
        `PostgreSQL verification failed: timestamp mismatch on campaign ${pgCampaign.id}.`,
      );
    }
  }

  const sourceMetricsById = new Map(
    snapshot.dailyMetrics.map((m) => [m.id, m]),
  );
  for (const pgMetric of pgMetrics) {
    const src = sourceMetricsById.get(pgMetric.id);
    if (
      !src ||
      src.date !== pgMetric.date ||
      toIso(src.createdAt) !== toIso(pgMetric.createdAt) ||
      toIso(src.updatedAt) !== toIso(pgMetric.updatedAt)
    ) {
      throw new Error(
        `PostgreSQL verification failed: date or timestamp mismatch on metric ${pgMetric.id}.`,
      );
    }
  }

  const sourceMetaByKey = new Map(
    snapshot.appMetadata.map((m) => [m.key, m]),
  );
  for (const pgMeta of pgMetadata) {
    const src = sourceMetaByKey.get(pgMeta.key);
    if (!src || toIso(src.updatedAt) !== toIso(pgMeta.updatedAt)) {
      throw new Error(
        `PostgreSQL verification failed: timestamp mismatch on app_metadata ${pgMeta.key}.`,
      );
    }
  }

  return targetSummary;
}
