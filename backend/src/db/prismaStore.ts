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

interface PrismaCampaignRow {
  id: string;
  name: string;
  platform: string;
  objective: string;
  status: string;
  budget: number;
}

interface PrismaDailyPerformanceRow {
  id: string;
  campaignId: string;
  date: string;
  impressions: number;
  clicks: number;
  conversions: number;
  spend: number;
  revenue: number;
}

interface PrismaClientLike {
  campaign: {
    findMany(args?: {
      orderBy?: Array<Record<string, 'asc' | 'desc'>>;
    }): Promise<PrismaCampaignRow[]>;
    findUnique(args: {
      where: { id: string };
    }): Promise<PrismaCampaignRow | null>;
    create(args: {
      data: {
        id: string;
        name: string;
        platform: string;
        objective: string;
        status: string;
        budget: number;
      };
    }): Promise<PrismaCampaignRow>;
    update(args: {
      where: { id: string };
      data: Partial<{
        name: string;
        platform: string;
        objective: string;
        status: string;
        budget: number;
      }>;
    }): Promise<PrismaCampaignRow>;
    delete(args: { where: { id: string } }): Promise<PrismaCampaignRow>;
    count(): Promise<number>;
  };
  dailyPerformance: {
    findMany(args?: {
      where?: {
        campaignId?: string | { in: string[] };
        date?: { gte?: string; lte?: string };
      };
      orderBy?: Record<string, 'asc' | 'desc'>;
    }): Promise<PrismaDailyPerformanceRow[]>;
    findUnique(args: {
      where: { campaignId_date: { campaignId: string; date: string } };
    }): Promise<PrismaDailyPerformanceRow | null>;
    upsert(args: {
      where: { campaignId_date: { campaignId: string; date: string } };
      create: {
        id: string;
        campaignId: string;
        date: string;
        impressions: number;
        clicks: number;
        conversions: number;
        spend: number;
        revenue: number;
      };
      update: {
        impressions: number;
        clicks: number;
        conversions: number;
        spend: number;
        revenue: number;
      };
    }): Promise<PrismaDailyPerformanceRow>;
  };
  appMetadata: {
    findUnique(args: {
      where: { key: string };
    }): Promise<{ key: string; value: string } | null>;
    create(args: {
      data: { key: string; value: string };
    }): Promise<{ key: string; value: string }>;
  };
  $transaction<T>(fn: (tx: PrismaClientLike) => Promise<T>): Promise<T>;
  $queryRawUnsafe(query: string): Promise<unknown>;
  $disconnect(): Promise<void>;
}

export interface PrismaStoreOptions {
  seedDemoData?: boolean;
  databaseUrl?: string;
  clientFactory?: () => Promise<PrismaClientLike>;
}

function mapCampaignBase(row: PrismaCampaignRow): CampaignBaseRecord {
  return {
    id: row.id,
    name: row.name,
    platform: row.platform as AdvertisingPlatform,
    objective: row.objective as CampaignObjective,
    status: row.status as CampaignStatus,
    budget: row.budget,
  };
}

function mapMetricRow(row: PrismaDailyPerformanceRow): DailyPerformanceRecord {
  return {
    id: row.id,
    campaignId: row.campaignId,
    date: row.date,
    impressions: row.impressions,
    clicks: row.clicks,
    conversions: row.conversions,
    spend: row.spend,
    revenue: row.revenue,
  };
}

function generateId(prefix: string): string {
  const uniqueSuffix = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  return `${prefix}-${uniqueSuffix}`;
}

async function loadDefaultPrismaClient(
  databaseUrl?: string,
): Promise<PrismaClientLike> {
  const prismaPkg = '@prisma/client';
  let loaded: unknown;

  try {
    loaded = await import(prismaPkg);
  } catch (error) {
    throw new Error(
      `PostgreSQL storage is enabled, but "@prisma/client" could not be loaded. Run "npm run setup:postgres" (or install Prisma 6 and run "npm run prisma:generate") in backend/. (${error instanceof Error ? error.message : String(error)})`,
    );
  }

  const PrismaClientCtor = (
    loaded as {
      PrismaClient?: new (options?: {
        datasources?: { db?: { url?: string } };
      }) => PrismaClientLike;
    }
  ).PrismaClient;

  if (typeof PrismaClientCtor !== 'function') {
    throw new Error(
      '"@prisma/client" was loaded without a generated PrismaClient constructor. Run "npm run prisma:generate" in backend/.',
    );
  }

  return databaseUrl
    ? new PrismaClientCtor({ datasources: { db: { url: databaseUrl } } })
    : new PrismaClientCtor();
}

export class PrismaCampaignStore implements CampaignStore {
  public readonly driverName = 'prisma-postgres' as const;
  private clientPromise: Promise<PrismaClientLike> | null = null;
  private seededChecked = false;
  private readonly options: PrismaStoreOptions;

  public constructor(options: PrismaStoreOptions = {}) {
    this.options = options;
  }

  private async getClient(): Promise<PrismaClientLike> {
    if (!this.clientPromise) {
      this.clientPromise = (
        this.options.clientFactory
          ? this.options.clientFactory()
          : loadDefaultPrismaClient(this.options.databaseUrl)
      ).catch((error) => {
        this.clientPromise = null;
        throw error;
      });
    }

    const client = await this.clientPromise;

    if (this.options.seedDemoData === true && !this.seededChecked) {
      this.seededChecked = true;
      try {
        await this.seedDemoDataOnce(client);
      } catch (error) {
        this.seededChecked = false;
        throw error;
      }
    }

    return client;
  }

  private async seedDemoDataOnce(client: PrismaClientLike): Promise<void> {
    const existingSeed = await client.appMetadata.findUnique({
      where: { key: DEMO_SEED_KEY },
    });
    if (existingSeed) {
      return;
    }

    const existingCount = await client.campaign.count();
    if (existingCount > 0) {
      return;
    }

    const { campaigns, dailyMetrics } = buildDemoSeedData();

    await client.$transaction(async (tx) => {
      for (const campaign of campaigns) {
        await tx.campaign.create({
          data: {
            id: campaign.id,
            name: campaign.name,
            platform: campaign.platform,
            objective: campaign.objective,
            status: campaign.status,
            budget: campaign.budget,
          },
        });
      }

      for (const metric of dailyMetrics) {
        await tx.dailyPerformance.upsert({
          where: {
            campaignId_date: {
              campaignId: metric.campaignId,
              date: metric.date,
            },
          },
          create: {
            id: metric.id,
            campaignId: metric.campaignId,
            date: metric.date,
            impressions: metric.impressions,
            clicks: metric.clicks,
            conversions: metric.conversions,
            spend: metric.spend,
            revenue: metric.revenue,
          },
          update: {
            impressions: metric.impressions,
            clicks: metric.clicks,
            conversions: metric.conversions,
            spend: metric.spend,
            revenue: metric.revenue,
          },
        });
      }

      await tx.appMetadata.create({
        data: {
          key: DEMO_SEED_KEY,
          value: new Date().toISOString(),
        },
      });
    });
  }

  public async listCampaigns(
    filters?: CampaignListFilters,
  ): Promise<Campaign[]> {
    const client = await this.getClient();
    const [campaignRows, metricRows] = await Promise.all([
      client.campaign.findMany({
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      }),
      client.dailyPerformance.findMany({
        orderBy: { date: 'asc' },
      }),
    ]);

    const baseCampaigns = filterCampaignBaseRecords(
      campaignRows.map(mapCampaignBase),
      filters,
    );

    const metricsByCampaign = new Map<string, DailyPerformanceRecord[]>();
    for (const row of metricRows) {
      const mapped = mapMetricRow(row);
      const list = metricsByCampaign.get(mapped.campaignId);
      if (list) {
        list.push(mapped);
      } else {
        metricsByCampaign.set(mapped.campaignId, [mapped]);
      }
    }

    return baseCampaigns.map((base) =>
      deriveCampaignFromRows(base, metricsByCampaign.get(base.id) ?? []),
    );
  }

  public async getCampaignById(id: string): Promise<Campaign | null> {
    const client = await this.getClient();
    const row = await client.campaign.findUnique({ where: { id } });
    if (!row) {
      return null;
    }

    const metrics = await client.dailyPerformance.findMany({
      where: { campaignId: id },
      orderBy: { date: 'asc' },
    });

    return deriveCampaignFromRows(
      mapCampaignBase(row),
      metrics.map(mapMetricRow),
    );
  }

  public async createCampaign(input: CampaignInput): Promise<Campaign> {
    const client = await this.getClient();
    const id = generateId('cmp');

    const created = await client.campaign.create({
      data: {
        id,
        name: input.name,
        platform: input.platform,
        objective: input.objective,
        status: input.status,
        budget: input.budget,
      },
    });

    return deriveCampaignFromRows(mapCampaignBase(created), []);
  }

  public async updateCampaign(
    id: string,
    input: CampaignInput,
  ): Promise<Campaign | null> {
    const client = await this.getClient();
    const existing = await client.campaign.findUnique({ where: { id } });
    if (!existing) {
      return null;
    }

    const [updatedRow, metrics] = await Promise.all([
      client.campaign.update({
        where: { id },
        data: {
          name: input.name,
          platform: input.platform,
          objective: input.objective,
          status: input.status,
          budget: input.budget,
        },
      }),
      client.dailyPerformance.findMany({
        where: { campaignId: id },
        orderBy: { date: 'asc' },
      }),
    ]);

    return deriveCampaignFromRows(
      mapCampaignBase(updatedRow),
      metrics.map(mapMetricRow),
    );
  }

  public async updateCampaignStatus(
    id: string,
    status: CampaignStatus,
  ): Promise<Campaign | null> {
    const client = await this.getClient();
    const existing = await client.campaign.findUnique({ where: { id } });
    if (!existing) {
      return null;
    }

    const [updatedRow, metrics] = await Promise.all([
      client.campaign.update({
        where: { id },
        data: { status },
      }),
      client.dailyPerformance.findMany({
        where: { campaignId: id },
        orderBy: { date: 'asc' },
      }),
    ]);

    return deriveCampaignFromRows(
      mapCampaignBase(updatedRow),
      metrics.map(mapMetricRow),
    );
  }

  public async deleteCampaign(id: string): Promise<boolean> {
    const client = await this.getClient();
    const existing = await client.campaign.findUnique({ where: { id } });
    if (!existing) {
      return false;
    }

    await client.campaign.delete({ where: { id } });
    return true;
  }

  public async listCampaignPerformance(
    campaignId: string,
    range?: { from?: string; to?: string },
  ): Promise<DailyPerformanceRecord[] | null> {
    const client = await this.getClient();
    const existing = await client.campaign.findUnique({
      where: { id: campaignId },
    });
    if (!existing) {
      return null;
    }

    const rows = await client.dailyPerformance.findMany({
      where: { campaignId },
      orderBy: { date: 'asc' },
    });

    return rows.map(mapMetricRow).filter((row) => {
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
    const client = await this.getClient();
    const row = await client.dailyPerformance.findUnique({
      where: {
        campaignId_date: {
          campaignId,
          date,
        },
      },
    });

    return row ? mapMetricRow(row) : null;
  }

  public async upsertDailyPerformance(
    campaignId: string,
    date: string,
    input: DailyPerformanceInput,
  ): Promise<DailyPerformanceRecord | null> {
    const client = await this.getClient();
    const existing = await client.campaign.findUnique({
      where: { id: campaignId },
    });
    if (!existing) {
      return null;
    }

    const saved = await client.dailyPerformance.upsert({
      where: {
        campaignId_date: {
          campaignId,
          date,
        },
      },
      create: {
        id: `perf-${campaignId}-${date}`,
        campaignId,
        date,
        impressions: input.impressions,
        clicks: input.clicks,
        conversions: input.conversions,
        spend: input.spend,
        revenue: input.revenue,
      },
      update: {
        impressions: input.impressions,
        clicks: input.clicks,
        conversions: input.conversions,
        spend: input.spend,
        revenue: input.revenue,
      },
    });

    return mapMetricRow(saved);
  }

  public async getAnalytics(
    filters: AnalyticsFilters,
  ): Promise<AnalyticsResponse> {
    const client = await this.getClient();
    const campaignRows = await client.campaign.findMany({
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
    });

    const mappedCampaigns = campaignRows.map(mapCampaignBase);
    const matchedCampaigns = filterCampaignBaseRecords(mappedCampaigns, {
      platform: filters.platform ?? undefined,
      status: filters.status ?? undefined,
      search: filters.search,
    });

    if (matchedCampaigns.length === 0) {
      return buildAnalyticsResponse([], [], filters);
    }

    const matchedIds = matchedCampaigns.map((c) => c.id);
    const dateFilter: { gte?: string; lte?: string } = {};
    if (filters.from) {
      dateFilter.gte = filters.from;
    }
    if (filters.to) {
      dateFilter.lte = filters.to;
    }

    const metricRows = await client.dailyPerformance.findMany({
      where: {
        campaignId: matchedIds.length === 1 ? matchedIds[0] : { in: matchedIds },
        ...(filters.from || filters.to ? { date: dateFilter } : {}),
      },
      orderBy: { date: 'asc' },
    });

    return buildAnalyticsResponse(
      matchedCampaigns,
      metricRows.map(mapMetricRow),
      filters,
    );
  }

  public async ping(): Promise<void> {
    const client = await this.getClient();
    await client.$queryRawUnsafe('SELECT 1');
  }

  public async close(): Promise<void> {
    if (!this.clientPromise) {
      return;
    }
    const client = await this.clientPromise;
    await client.$disconnect();
    this.clientPromise = null;
  }
}
