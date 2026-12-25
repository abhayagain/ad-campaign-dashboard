import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { buildDemoSeedData, DEMO_SEED_KEY } from '../data/demoSeed.js';
import type {
  AdvertisingPlatform,
  AnalyticsFilters,
  AnalyticsResponse,
  Campaign,
  CampaignBaseRecord,
  CampaignInput,
  CampaignListFilters,
  CampaignObjective,
  CampaignStatus,
  DailyPerformanceInput,
  DailyPerformanceRecord,
} from '../types/campaign.js';
import {
  buildAnalyticsResponse,
  deriveCampaignFromRows,
  filterCampaignBaseRecords,
} from '../utils/analytics.js';
import type { CampaignStore } from './campaignStore.js';

export interface SqliteStoreOptions {
  seedDemoData?: boolean;
}

function mapCampaignBaseRow(row: Record<string, unknown>): CampaignBaseRecord {
  return {
    id: String(row.id),
    name: String(row.name),
    platform: String(row.platform) as AdvertisingPlatform,
    objective: String(row.objective) as CampaignObjective,
    status: String(row.status) as CampaignStatus,
    budget: Number(row.budget),
  };
}

function mapDailyMetricRow(
  row: Record<string, unknown>,
): DailyPerformanceRecord {
  return {
    id: String(row.id),
    campaignId: String(row.campaign_id),
    date: String(row.date),
    impressions: Number(row.impressions),
    clicks: Number(row.clicks),
    conversions: Number(row.conversions),
    spend: Number(row.spend),
    revenue: Number(row.revenue),
  };
}

function generateId(prefix: string): string {
  const uniqueSuffix = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  return `${prefix}-${uniqueSuffix}`;
}

export class SqliteCampaignStore implements CampaignStore {
  public readonly driverName = 'sqlite' as const;
  private readonly db: DatabaseSync;

  public constructor(dbPath: string, options: SqliteStoreOptions = {}) {
    if (dbPath !== ':memory:') {
      mkdirSync(dirname(dbPath), { recursive: true });
    }

    this.db = new DatabaseSync(dbPath);
    this.db.exec('PRAGMA foreign_keys = ON;');

    if (dbPath !== ':memory:') {
      this.db.exec('PRAGMA journal_mode = WAL;');
      this.db.exec('PRAGMA busy_timeout = 5000;');
    }

    this.initializeSchema();

    if (options.seedDemoData !== false) {
      this.seedDemoDataOnce();
    }
  }

  private initializeSchema(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS campaigns (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        platform TEXT NOT NULL,
        objective TEXT NOT NULL,
        status TEXT NOT NULL,
        budget REAL NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS daily_performance (
        id TEXT PRIMARY KEY,
        campaign_id TEXT NOT NULL,
        date TEXT NOT NULL,
        impressions INTEGER NOT NULL DEFAULT 0,
        clicks INTEGER NOT NULL DEFAULT 0,
        conversions INTEGER NOT NULL DEFAULT 0,
        spend REAL NOT NULL DEFAULT 0,
        revenue REAL NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        UNIQUE (campaign_id, date),
        FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_daily_performance_date
        ON daily_performance(date);

      CREATE TABLE IF NOT EXISTS app_metadata (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
    `);
  }

  private seedDemoDataOnce(): void {
    const existingSeed = this.db
      .prepare('SELECT value FROM app_metadata WHERE key = ?')
      .get(DEMO_SEED_KEY);

    if (existingSeed) {
      return;
    }

    const countRow = this.db
      .prepare('SELECT COUNT(*) AS count FROM campaigns')
      .get() as Record<string, unknown> | undefined;

    // Never overwrite or reseed a database that already contains user/real data.
    if (Number(countRow?.count ?? 0) > 0) {
      return;
    }

    const { campaigns, dailyMetrics } = buildDemoSeedData();
    const seededAt = new Date(Date.now() - 1000).toISOString();
    const nowIso = new Date().toISOString();

    this.db.exec('BEGIN IMMEDIATE;');
    try {
      const insertCampaign = this.db.prepare(`
        INSERT INTO campaigns (id, name, platform, objective, status, budget, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `);

      for (const campaign of campaigns) {
        insertCampaign.run(
          campaign.id,
          campaign.name,
          campaign.platform,
          campaign.objective,
          campaign.status,
          campaign.budget,
          seededAt,
          seededAt,
        );
      }

      const insertMetric = this.db.prepare(`
        INSERT INTO daily_performance (id, campaign_id, date, impressions, clicks, conversions, spend, revenue, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      for (const metric of dailyMetrics) {
        insertMetric.run(
          metric.id,
          metric.campaignId,
          metric.date,
          metric.impressions,
          metric.clicks,
          metric.conversions,
          metric.spend,
          metric.revenue,
          seededAt,
          seededAt,
        );
      }

      this.db
        .prepare(
          'INSERT INTO app_metadata (key, value, updated_at) VALUES (?, ?, ?)',
        )
        .run(DEMO_SEED_KEY, nowIso, nowIso);

      this.db.exec('COMMIT;');
    } catch (error) {
      this.db.exec('ROLLBACK;');
      throw error;
    }
  }

  private getAllBaseCampaigns(): CampaignBaseRecord[] {
    const rows = this.db
      .prepare(
        'SELECT id, name, platform, objective, status, budget FROM campaigns ORDER BY created_at DESC, rowid ASC',
      )
      .all() as Record<string, unknown>[];

    return rows.map(mapCampaignBaseRow);
  }

  private getBaseCampaignById(id: string): CampaignBaseRecord | null {
    const row = this.db
      .prepare(
        'SELECT id, name, platform, objective, status, budget FROM campaigns WHERE id = ?',
      )
      .get(id) as Record<string, unknown> | undefined;

    return row ? mapCampaignBaseRow(row) : null;
  }

  private getAllDailyMetrics(): DailyPerformanceRecord[] {
    const rows = this.db
      .prepare(
        'SELECT id, campaign_id, date, impressions, clicks, conversions, spend, revenue FROM daily_performance ORDER BY date ASC',
      )
      .all() as Record<string, unknown>[];

    return rows.map(mapDailyMetricRow);
  }

  private getMetricsForCampaign(campaignId: string): DailyPerformanceRecord[] {
    const rows = this.db
      .prepare(
        'SELECT id, campaign_id, date, impressions, clicks, conversions, spend, revenue FROM daily_performance WHERE campaign_id = ? ORDER BY date ASC',
      )
      .all(campaignId) as Record<string, unknown>[];

    return rows.map(mapDailyMetricRow);
  }

  public async listCampaigns(
    filters?: CampaignListFilters,
  ): Promise<Campaign[]> {
    const baseCampaigns = filterCampaignBaseRecords(
      this.getAllBaseCampaigns(),
      filters,
    );
    const allMetrics = this.getAllDailyMetrics();

    const metricsByCampaign = new Map<string, DailyPerformanceRecord[]>();
    for (const metric of allMetrics) {
      const list = metricsByCampaign.get(metric.campaignId);
      if (list) {
        list.push(metric);
      } else {
        metricsByCampaign.set(metric.campaignId, [metric]);
      }
    }

    return baseCampaigns.map((base) =>
      deriveCampaignFromRows(base, metricsByCampaign.get(base.id) ?? []),
    );
  }

  public async getCampaignById(id: string): Promise<Campaign | null> {
    const base = this.getBaseCampaignById(id);
    if (!base) {
      return null;
    }

    return deriveCampaignFromRows(base, this.getMetricsForCampaign(id));
  }

  public async createCampaign(input: CampaignInput): Promise<Campaign> {
    const id = generateId('cmp');
    const nowIso = new Date().toISOString();

    this.db
      .prepare(
        `INSERT INTO campaigns (id, name, platform, objective, status, budget, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        id,
        input.name,
        input.platform,
        input.objective,
        input.status,
        input.budget,
        nowIso,
        nowIso,
      );

    return {
      id,
      name: input.name,
      platform: input.platform,
      objective: input.objective,
      status: input.status,
      budget: input.budget,
      spend: 0,
      clicks: 0,
      conversions: 0,
      roas: 0,
    };
  }

  public async updateCampaign(
    id: string,
    input: CampaignInput,
  ): Promise<Campaign | null> {
    const existing = this.getBaseCampaignById(id);
    if (!existing) {
      return null;
    }

    const nowIso = new Date().toISOString();
    this.db
      .prepare(
        `UPDATE campaigns
         SET name = ?, platform = ?, objective = ?, status = ?, budget = ?, updated_at = ?
         WHERE id = ?`,
      )
      .run(
        input.name,
        input.platform,
        input.objective,
        input.status,
        input.budget,
        nowIso,
        id,
      );

    return this.getCampaignById(id);
  }

  public async updateCampaignStatus(
    id: string,
    status: CampaignStatus,
  ): Promise<Campaign | null> {
    const existing = this.getBaseCampaignById(id);
    if (!existing) {
      return null;
    }

    const nowIso = new Date().toISOString();
    this.db
      .prepare(
        'UPDATE campaigns SET status = ?, updated_at = ? WHERE id = ?',
      )
      .run(status, nowIso, id);

    return this.getCampaignById(id);
  }

  public async deleteCampaign(id: string): Promise<boolean> {
    const result = this.db
      .prepare('DELETE FROM campaigns WHERE id = ?')
      .run(id);
    return Number(result.changes) > 0;
  }

  public async listCampaignPerformance(
    campaignId: string,
    range?: { from?: string; to?: string },
  ): Promise<DailyPerformanceRecord[] | null> {
    const existing = this.getBaseCampaignById(campaignId);
    if (!existing) {
      return null;
    }

    const rows = this.getMetricsForCampaign(campaignId);
    return rows.filter((row) => {
      if (range?.from && row.date < range.from) {
        return false;
      }
      if (range?.to && row.date > range.to) {
        return false;
      }
      return true;
    });
  }

  public async getPerformanceByDate(
    campaignId: string,
    date: string,
  ): Promise<DailyPerformanceRecord | null> {
    const savedRow = this.db
      .prepare(
        'SELECT id, campaign_id, date, impressions, clicks, conversions, spend, revenue FROM daily_performance WHERE campaign_id = ? AND date = ?',
      )
      .get(campaignId, date) as Record<string, unknown> | undefined;

    return savedRow ? mapDailyMetricRow(savedRow) : null;
  }

  public async upsertDailyPerformance(
    campaignId: string,
    date: string,
    input: DailyPerformanceInput,
  ): Promise<DailyPerformanceRecord | null> {
    const existing = this.getBaseCampaignById(campaignId);
    if (!existing) {
      return null;
    }

    const id = `perf-${campaignId}-${date}`;
    const nowIso = new Date().toISOString();

    this.db
      .prepare(
        `INSERT INTO daily_performance (id, campaign_id, date, impressions, clicks, conversions, spend, revenue, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(campaign_id, date) DO UPDATE SET
           impressions = excluded.impressions,
           clicks = excluded.clicks,
           conversions = excluded.conversions,
           spend = excluded.spend,
           revenue = excluded.revenue,
           updated_at = excluded.updated_at`,
      )
      .run(
        id,
        campaignId,
        date,
        input.impressions,
        input.clicks,
        input.conversions,
        input.spend,
        input.revenue,
        nowIso,
        nowIso,
      );

    const savedRow = this.db
      .prepare(
        'SELECT id, campaign_id, date, impressions, clicks, conversions, spend, revenue FROM daily_performance WHERE campaign_id = ? AND date = ?',
      )
      .get(campaignId, date) as Record<string, unknown> | undefined;

    return savedRow ? mapDailyMetricRow(savedRow) : null;
  }

  public async getAnalytics(
    filters: AnalyticsFilters,
  ): Promise<AnalyticsResponse> {
    const matchedCampaigns = filterCampaignBaseRecords(
      this.getAllBaseCampaigns(),
      {
        platform: filters.platform ?? undefined,
        status: filters.status ?? undefined,
        search: filters.search,
      },
    );

    if (matchedCampaigns.length === 0) {
      return buildAnalyticsResponse([], [], filters);
    }

    const conditions: string[] = [];
    const params: string[] = [];

    const placeholders = matchedCampaigns.map(() => '?').join(', ');
    conditions.push(`campaign_id IN (${placeholders})`);
    for (const c of matchedCampaigns) {
      params.push(c.id);
    }

    if (filters.from) {
      conditions.push('date >= ?');
      params.push(filters.from);
    }
    if (filters.to) {
      conditions.push('date <= ?');
      params.push(filters.to);
    }

    const rows = this.db
      .prepare(
        `SELECT id, campaign_id, date, impressions, clicks, conversions, spend, revenue
         FROM daily_performance
         WHERE ${conditions.join(' AND ')}
         ORDER BY date ASC`,
      )
      .all(...params) as Record<string, unknown>[];

    return buildAnalyticsResponse(
      matchedCampaigns,
      rows.map(mapDailyMetricRow),
      filters,
    );
  }

  public async ping(): Promise<void> {
    this.db.prepare('SELECT 1 AS ok').get();
  }

  public async close(): Promise<void> {
    this.db.close();
  }
}
