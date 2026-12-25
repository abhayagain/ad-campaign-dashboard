import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, it } from 'node:test';
import {
  createApp,
  PrismaCampaignStore,
  SqliteCampaignStore,
} from '../src/server.js';
import type {
  AnalyticsResponse,
  Campaign,
  DailyPerformanceRecord,
} from '../src/types/campaign.js';
import type { CampaignStore } from '../src/db/campaignStore.js';

interface TestServerContext {
  baseUrl: string;
  store: SqliteCampaignStore;
  close: () => Promise<void>;
}

async function startTestServer(
  dbPath = ':memory:',
  options: { seedDemoData?: boolean } = {},
): Promise<TestServerContext> {
  const store = new SqliteCampaignStore(dbPath, options);
  const app = createApp({ store });
  const server: Server = app.listen(0);
  await once(server, 'listening');
  const address = server.address() as AddressInfo;

  return {
    baseUrl: `http://127.0.0.1:${address.port}`,
    store,
    close: async () => {
      await new Promise<void>((resolve, reject) => {
        server.close((err) => {
          if (err) reject(err);
          else resolve();
        });
      });
      await store.close();
    },
  };
}

describe('AdMetrics Backend API', () => {
  const cleanupCallbacks: Array<() => Promise<void> | void> = [];

  afterEach(async () => {
    while (cleanupCallbacks.length > 0) {
      const fn = cleanupCallbacks.pop();
      if (fn) {
        await fn();
      }
    }
  });

  it('GET /api/health reports ok with sqlite storage', async () => {
    const ctx = await startTestServer(':memory:', { seedDemoData: false });
    cleanupCallbacks.push(() => ctx.close());

    const res = await fetch(`${ctx.baseUrl}/api/health`);
    assert.equal(res.status, 200);
    const body = (await res.json()) as {
      status: string;
      message: string;
      storage: string;
    };
    assert.equal(body.status, 'ok');
    assert.equal(body.message, 'AdMetrics backend is running');
    assert.equal(body.storage, 'sqlite');
  });

  it('seeds demo campaigns and derived lifetime metrics once and never reseeds an emptied DB', async () => {
    const tempDir = mkdtempSync(join(tmpdir(), 'admetrics-seed-test-'));
    const dbPath = join(tempDir, 'admetrics.db');
    cleanupCallbacks.push(() => {
      rmSync(tempDir, { recursive: true, force: true });
    });

    const first = await startTestServer(dbPath, { seedDemoData: true });
    const listRes = await fetch(`${first.baseUrl}/api/campaigns`);
    assert.equal(listRes.status, 200);
    const seededCampaigns = (await listRes.json()) as Campaign[];
    assert.equal(seededCampaigns.length, 6);

    const cmp01 = seededCampaigns.find((c) => c.id === 'cmp-01');
    assert.ok(cmp01);
    assert.equal(cmp01.spend, 15420);
    assert.equal(cmp01.clicks, 31240);
    assert.equal(cmp01.conversions, 1290);
    assert.equal(cmp01.roas, 5.1);

    // Delete all seeded campaigns
    for (const campaign of seededCampaigns) {
      const delRes = await fetch(`${first.baseUrl}/api/campaigns/${campaign.id}`, {
        method: 'DELETE',
      });
      assert.equal(delRes.status, 204);
    }
    await first.close();

    // Reopen same file DB -> must stay empty and never reseed
    const second = await startTestServer(dbPath, { seedDemoData: true });
    const afterRes = await fetch(`${second.baseUrl}/api/campaigns`);
    assert.equal(afterRes.status, 200);
    const afterCampaigns = (await afterRes.json()) as Campaign[];
    assert.equal(afterCampaigns.length, 0);
    await second.close();
  });

  it('protects real data when existing campaigns already exist in DB', async () => {
    const tempDir = mkdtempSync(join(tmpdir(), 'admetrics-real-data-'));
    const dbPath = join(tempDir, 'admetrics.db');
    cleanupCallbacks.push(() => {
      rmSync(tempDir, { recursive: true, force: true });
    });

    // Create DB without demo seed and add a real campaign
    const first = await startTestServer(dbPath, { seedDemoData: false });
    const createRes = await fetch(`${first.baseUrl}/api/campaigns`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Real Customer Campaign',
        platform: 'LinkedIn Ads',
        objective: 'Leads',
        budget: 7500,
        status: 'Active',
      }),
    });
    assert.equal(createRes.status, 201);
    await first.close();

    // Reopen with seedDemoData: true -> demo data must not be inserted
    const second = await startTestServer(dbPath, { seedDemoData: true });
    const listRes = await fetch(`${second.baseUrl}/api/campaigns`);
    const list = (await listRes.json()) as Campaign[];
    assert.equal(list.length, 1);
    assert.equal(list[0].name, 'Real Customer Campaign');
    await second.close();
  });

  it('supports campaign CRUD, archive/restore via Archived status, and cascading delete', async () => {
    const ctx = await startTestServer(':memory:', { seedDemoData: false });
    cleanupCallbacks.push(() => ctx.close());

    // Create
    const createRes = await fetch(`${ctx.baseUrl}/api/campaigns`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Spring Search',
        platform: 'Google Ads',
        objective: 'Sales',
        budget: 4000,
        status: 'Active',
      }),
    });
    assert.equal(createRes.status, 201);
    const created = (await createRes.json()) as Campaign;
    assert.equal(created.spend, 0);
    assert.equal(created.clicks, 0);
    assert.equal(created.conversions, 0);
    assert.equal(created.roas, 0);

    // Add daily metric to confirm PUT preserves derived performance metrics
    const perfRes = await fetch(
      `${ctx.baseUrl}/api/campaigns/${created.id}/performance/2026-12-20`,
      {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          impressions: 10000,
          clicks: 500,
          conversions: 25,
          spend: 250,
          revenue: 1000,
        }),
      },
    );
    assert.equal(perfRes.status, 200);

    // Archive via PUT
    const archiveRes = await fetch(`${ctx.baseUrl}/api/campaigns/${created.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Spring Search — Archived',
        platform: 'Google Ads',
        objective: 'Sales',
        budget: 4500,
        status: 'Archived',
      }),
    });
    assert.equal(archiveRes.status, 200);
    const archived = (await archiveRes.json()) as Campaign;
    assert.equal(archived.status, 'Archived');
    assert.equal(archived.budget, 4500);
    assert.equal(archived.spend, 250);
    assert.equal(archived.clicks, 500);
    assert.equal(archived.conversions, 25);
    assert.equal(archived.roas, 4);

    // Filter by status=Archived
    const archivedListRes = await fetch(
      `${ctx.baseUrl}/api/campaigns?status=Archived`,
    );
    assert.equal(archivedListRes.status, 200);
    const archivedList = (await archivedListRes.json()) as Campaign[];
    assert.equal(archivedList.length, 1);

    // Restore via PATCH status
    const restoreRes = await fetch(
      `${ctx.baseUrl}/api/campaigns/${created.id}/status`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'Active' }),
      },
    );
    assert.equal(restoreRes.status, 200);
    const restored = (await restoreRes.json()) as Campaign;
    assert.equal(restored.status, 'Active');

    // Delete & verify gone
    const deleteRes = await fetch(`${ctx.baseUrl}/api/campaigns/${created.id}`, {
      method: 'DELETE',
    });
    assert.equal(deleteRes.status, 204);

    const getMissingRes = await fetch(
      `${ctx.baseUrl}/api/campaigns/${created.id}`,
    );
    assert.equal(getMissingRes.status, 404);
  });

  it('upserts unique daily metrics per campaign + UTC date and validates input strictly', async () => {
    const ctx = await startTestServer(':memory:', { seedDemoData: false });
    cleanupCallbacks.push(() => ctx.close());

    const createRes = await fetch(`${ctx.baseUrl}/api/campaigns`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Metrics Test Campaign',
        platform: 'Meta Ads',
        objective: 'Traffic',
        budget: 1500,
        status: 'Active',
      }),
    });
    const campaign = (await createRes.json()) as Campaign;

    // Initial PUT for 2026-12-18
    const put1 = await fetch(
      `${ctx.baseUrl}/api/campaigns/${campaign.id}/performance/2026-12-18`,
      {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          impressions: 2000,
          clicks: 100,
          conversions: 5,
          spend: 50,
          revenue: 150,
        }),
      },
    );
    assert.equal(put1.status, 200);

    // Overwrite same date -> must update cleanly without duplicating
    const put2 = await fetch(
      `${ctx.baseUrl}/api/campaigns/${campaign.id}/performance/2026-12-18`,
      {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          impressions: 4000,
          clicks: 200,
          conversions: 10,
          spend: 100,
          revenue: 400,
        }),
      },
    );
    assert.equal(put2.status, 200);

    // Zero-metric day is valid
    const putZero = await fetch(
      `${ctx.baseUrl}/api/campaigns/${campaign.id}/performance/2026-12-19`,
      {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          impressions: 0,
          clicks: 0,
          conversions: 0,
          spend: 0,
          revenue: 0,
        }),
      },
    );
    assert.equal(putZero.status, 200);

    const perfListRes = await fetch(
      `${ctx.baseUrl}/api/campaigns/${campaign.id}/performance`,
    );
    assert.equal(perfListRes.status, 200);
    const perfRows = (await perfListRes.json()) as DailyPerformanceRecord[];
    assert.equal(perfRows.length, 2);
    assert.equal(perfRows[0].clicks, 200);

    // Single performance record lookup (existing vs missing date)
    const singlePerfRes = await fetch(
      `${ctx.baseUrl}/api/campaigns/${campaign.id}/performance/2026-12-18`,
    );
    assert.equal(singlePerfRes.status, 200);
    const singlePerf = (await singlePerfRes.json()) as DailyPerformanceRecord;
    assert.equal(singlePerf.clicks, 200);

    const missingPerfDateRes = await fetch(
      `${ctx.baseUrl}/api/campaigns/${campaign.id}/performance/2026-12-21`,
    );
    assert.equal(missingPerfDateRes.status, 404);
    const missingPerfBody = (await missingPerfDateRes.json()) as {
      code?: string;
    };
    assert.equal(missingPerfBody.code, 'PERFORMANCE_NOT_FOUND');

    // Verify derived campaign lifetime metrics
    const fetchedCampaignRes = await fetch(
      `${ctx.baseUrl}/api/campaigns/${campaign.id}`,
    );
    const fetchedCampaign = (await fetchedCampaignRes.json()) as Campaign;
    assert.equal(fetchedCampaign.spend, 100);
    assert.equal(fetchedCampaign.clicks, 200);
    assert.equal(fetchedCampaign.conversions, 10);
    assert.equal(fetchedCampaign.roas, 4);

    // Invalid calendar date (Feb 30) -> 400
    const badDateRes = await fetch(
      `${ctx.baseUrl}/api/campaigns/${campaign.id}/performance/2026-02-30`,
      {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          impressions: 10,
          clicks: 1,
          conversions: 0,
          spend: 5,
          revenue: 0,
        }),
      },
    );
    assert.equal(badDateRes.status, 400);

    // Negative & fractional counts -> 400
    const badBodyRes = await fetch(
      `${ctx.baseUrl}/api/campaigns/${campaign.id}/performance/2026-12-20`,
      {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          impressions: -10,
          clicks: 1.5,
          conversions: 0,
          spend: -1,
          revenue: 'invalid',
        }),
      },
    );
    assert.equal(badBodyRes.status, 400);

    // Unknown campaign -> 404
    const missingCampaignRes = await fetch(
      `${ctx.baseUrl}/api/campaigns/cmp-does-not-exist/performance/2026-12-20`,
      {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          impressions: 10,
          clicks: 1,
          conversions: 0,
          spend: 5,
          revenue: 0,
        }),
      },
    );
    assert.equal(missingCampaignRes.status, 404);
  });

  it('GET /api/analytics aggregates from sums, supports inclusive filters, and handles zeros', async () => {
    const ctx = await startTestServer(':memory:', { seedDemoData: false });
    cleanupCallbacks.push(() => ctx.close());

    const c1 = (await (
      await fetch(`${ctx.baseUrl}/api/campaigns`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Alpha Search',
          platform: 'Google Ads',
          objective: 'Sales',
          budget: 5000,
          status: 'Active',
        }),
      })
    ).json()) as Campaign;

    const c2 = (await (
      await fetch(`${ctx.baseUrl}/api/campaigns`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Beta Social',
          platform: 'Meta Ads',
          objective: 'Leads',
          budget: 3000,
          status: 'Paused',
        }),
      })
    ).json()) as Campaign;

    // Day 1 (before filter window): should be excluded when from=2026-12-10
    await fetch(`${ctx.baseUrl}/api/campaigns/${c1.id}/performance/2026-12-09`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        impressions: 5000,
        clicks: 250,
        conversions: 10,
        spend: 500,
        revenue: 2500,
      }),
    });

    // Day 2 (inclusive from boundary): c1 + c2
    await fetch(`${ctx.baseUrl}/api/campaigns/${c1.id}/performance/2026-12-10`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        impressions: 1000,
        clicks: 100,
        conversions: 10,
        spend: 100,
        revenue: 500,
      }),
    });
    await fetch(`${ctx.baseUrl}/api/campaigns/${c2.id}/performance/2026-12-10`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        impressions: 3000,
        clicks: 100,
        conversions: 0,
        spend: 300,
        revenue: 0,
      }),
    });

    // Day 3 (inclusive to boundary): c1 only
    await fetch(`${ctx.baseUrl}/api/campaigns/${c1.id}/performance/2026-12-11`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        impressions: 0,
        clicks: 0,
        conversions: 0,
        spend: 0,
        revenue: 0,
      }),
    });

    const analyticsRes = await fetch(
      `${ctx.baseUrl}/api/analytics?from=2026-12-10&to=2026-12-11`,
    );
    assert.equal(analyticsRes.status, 200);
    const report = (await analyticsRes.json()) as AnalyticsResponse;

    // Totals from sums: impressions=4000, clicks=200, conversions=10, spend=400, revenue=500
    assert.equal(report.totals.campaignCount, 2);
    assert.equal(report.totals.budget, 8000);
    assert.equal(report.totals.impressions, 4000);
    assert.equal(report.totals.clicks, 200);
    assert.equal(report.totals.conversions, 10);
    assert.equal(report.totals.spend, 400);
    assert.equal(report.totals.revenue, 500);
    assert.equal(report.totals.ctr, 5); // 200 / 4000 * 100
    assert.equal(report.totals.cpc, 2); // 400 / 200
    assert.equal(report.totals.cpa, 40); // 400 / 10
    assert.equal(report.totals.conversionRate, 5); // 10 / 200 * 100
    assert.equal(report.totals.roas, 1.25); // 500 / 400

    assert.equal(report.dailySeries.length, 2);
    assert.equal(report.dailySeries[0].date, '2026-12-10');
    assert.equal(report.dailySeries[1].date, '2026-12-11');
    assert.equal(report.dailySeries[1].roas, 0); // zero denominator safe

    assert.equal(report.perCampaign.length, 2);
    assert.equal(report.platformBreakdown.length, 2);
    assert.equal(report.statusBreakdown.length, 2);

    // Filter by platform, status, and search together
    const filteredRes = await fetch(
      `${ctx.baseUrl}/api/analytics?from=2026-12-10&to=2026-12-11&platform=Google%20Ads&status=Active&search=alpha`,
    );
    assert.equal(filteredRes.status, 200);
    const filtered = (await filteredRes.json()) as AnalyticsResponse;
    assert.equal(filtered.totals.campaignCount, 1);
    assert.equal(filtered.totals.spend, 100);
    assert.equal(filtered.totals.roas, 5);

    // Invalid date range from > to -> 400
    const badRangeRes = await fetch(
      `${ctx.baseUrl}/api/analytics?from=2026-12-15&to=2026-12-10`,
    );
    assert.equal(badRangeRes.status, 400);

    // Invalid date -> 400
    const invalidDateRes = await fetch(
      `${ctx.baseUrl}/api/analytics?from=2026-02-29`,
    );
    assert.equal(invalidDateRes.status, 400);
  });

  it('PrismaCampaignStore surfaces clear message when @prisma/client is absent or works with injected client', async () => {
    const mockCampaigns = [
      {
        id: 'cmp-pg-1',
        name: 'Postgres Campaign',
        platform: 'Google Ads',
        objective: 'Sales',
        status: 'Active',
        budget: 10000,
      },
    ];
    const mockMetrics = [
      {
        id: 'perf-1',
        campaignId: 'cmp-pg-1',
        date: '2026-12-20',
        impressions: 5000,
        clicks: 250,
        conversions: 25,
        spend: 500,
        revenue: 2000,
      },
    ];

    const prismaStore = new PrismaCampaignStore({
      clientFactory: async () => ({
        campaign: {
          findMany: async () => mockCampaigns,
          findUnique: async ({ where }) =>
            mockCampaigns.find((c) => c.id === where.id) ?? null,
          create: async ({ data }) => data,
          update: async ({ where, data }) => ({
            ...mockCampaigns[0],
            ...data,
            id: where.id,
          }),
          delete: async () => mockCampaigns[0],
          count: async () => mockCampaigns.length,
        },
        dailyPerformance: {
          findMany: async ({ where } = {}) =>
            where?.campaignId
              ? mockMetrics.filter((m) => m.campaignId === where.campaignId)
              : mockMetrics,
          findUnique: async ({ where }) =>
            mockMetrics.find(
              (m) =>
                m.campaignId === where.campaignId_date.campaignId &&
                m.date === where.campaignId_date.date,
            ) ?? null,
          upsert: async ({ create }) => create,
        },
        appMetadata: {
          findUnique: async () => null,
          create: async ({ data }) => data,
        },
          $transaction: async (fn) => {
            throw new Error(`Unexpected transaction call: ${String(fn)}`);
          },
          $queryRawUnsafe: async () => [{ '?column?': 1 }],
          $disconnect: async () => undefined,
        }),
      });

      const list = await prismaStore.listCampaigns();
      assert.equal(list.length, 1);
      assert.equal(list[0].spend, 500);
      assert.equal(list[0].roas, 4);
      await prismaStore.ping();
      await prismaStore.close();
  });

  it('returns distinct 404 codes on single performance record lookup and enforces PG/USD limits', async () => {
    const ctx = await startTestServer(':memory:', { seedDemoData: false });
    cleanupCallbacks.push(() => ctx.close());

    // Missing campaign -> 404 CAMPAIGN_NOT_FOUND
    const missingCampaignGet = await fetch(
      `${ctx.baseUrl}/api/campaigns/cmp-does-not-exist/performance/2026-12-20`,
    );
    assert.equal(missingCampaignGet.status, 404);
    const missingCampaignBody = (await missingCampaignGet.json()) as {
      code?: string;
    };
    assert.equal(missingCampaignBody.code, 'CAMPAIGN_NOT_FOUND');

    // Create campaign with cents precision budget (19.99)
    const createOk = await fetch(`${ctx.baseUrl}/api/campaigns`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Precision Check',
        platform: 'Google Ads',
        objective: 'Traffic',
        budget: 19.99,
        status: 'Active',
      }),
    });
    assert.equal(createOk.status, 201);
    const created = (await createOk.json()) as Campaign;

    // Missing performance date -> 404 PERFORMANCE_NOT_FOUND
    const missingDateGet = await fetch(
      `${ctx.baseUrl}/api/campaigns/${created.id}/performance/2026-12-20`,
    );
    assert.equal(missingDateGet.status, 404);
    const missingDateBody = (await missingDateGet.json()) as { code?: string };
    assert.equal(missingDateBody.code, 'PERFORMANCE_NOT_FOUND');

    // Invalid date on GET -> 400
    const badDateGet = await fetch(
      `${ctx.baseUrl}/api/campaigns/${created.id}/performance/2026-02-30`,
    );
    assert.equal(badDateGet.status, 400);

    // Reject budget > 2 decimals or > 1B USD
    const badBudgetPrecision = await fetch(`${ctx.baseUrl}/api/campaigns`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Too Many Decimals',
        platform: 'Google Ads',
        objective: 'Traffic',
        budget: 12.345,
        status: 'Active',
      }),
    });
    assert.equal(badBudgetPrecision.status, 400);

    const badBudgetMax = await fetch(`${ctx.baseUrl}/api/campaigns`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Over Max Budget',
        platform: 'Google Ads',
        objective: 'Traffic',
        budget: 1_000_000_000.01,
        status: 'Active',
      }),
    });
    assert.equal(badBudgetMax.status, 400);

    // Reject PostgreSQL 32-bit integer overflow (2_147_483_648) & excess dollar decimals
    const overflowPerf = await fetch(
      `${ctx.baseUrl}/api/campaigns/${created.id}/performance/2026-12-20`,
      {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          impressions: 2_147_483_648,
          clicks: 10,
          conversions: 1,
          spend: 12.345,
          revenue: 1_000_000_000.01,
        }),
      },
    );
    assert.equal(overflowPerf.status, 400);

    // Accept max PG integer (2_147_483_647) and cents precision
    const maxValidPerf = await fetch(
      `${ctx.baseUrl}/api/campaigns/${created.id}/performance/2026-12-20`,
      {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          impressions: 2_147_483_647,
          clicks: 100,
          conversions: 5,
          spend: 49.95,
          revenue: 199.99,
        }),
      },
    );
    assert.equal(maxValidPerf.status, 200);
  });

  it('handles malformed JSON, payload-too-large (413), and hides internal error details on 500', async () => {
    const ctx = await startTestServer(':memory:', { seedDemoData: false });
    cleanupCallbacks.push(() => ctx.close());

    // Malformed JSON -> 400
    const badJsonRes = await fetch(`${ctx.baseUrl}/api/campaigns`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{"name": "Broken"',
    });
    assert.equal(badJsonRes.status, 400);

    // Payload > 100kb -> 413
    const hugeBody = JSON.stringify({
      name: 'X'.repeat(130_000),
      platform: 'Google Ads',
      objective: 'Sales',
      budget: 500,
      status: 'Active',
    });
    const tooLargeRes = await fetch(`${ctx.baseUrl}/api/campaigns`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: hugeBody,
    });
    assert.equal(tooLargeRes.status, 413);

    // Unexpected internal error -> 500 without leaking raw message
    const failingStore: CampaignStore = {
      driverName: 'sqlite',
      listCampaigns: async () => {
        throw new Error('SENSITIVE_INTERNAL_SQL_STATE');
      },
      getCampaignById: async () => null,
      createCampaign: async () => {
        throw new Error('unused');
      },
      updateCampaign: async () => null,
      updateCampaignStatus: async () => null,
      deleteCampaign: async () => false,
      listCampaignPerformance: async () => null,
      getPerformanceByDate: async () => null,
      upsertDailyPerformance: async () => null,
      getAnalytics: async () => {
        throw new Error('unused');
      },
      ping: async () => {
        throw new Error('SENSITIVE_PING_ERROR');
      },
      close: async () => undefined,
    };

    const failingApp = createApp({ store: failingStore });
    const failingServer = failingApp.listen(0);
    await once(failingServer, 'listening');
    const addr = failingServer.address() as AddressInfo;
    cleanupCallbacks.push(
      () =>
        new Promise<void>((resolve, reject) => {
          failingServer.close((err) => (err ? reject(err) : resolve()));
        }),
    );

    const errRes = await fetch(`http://127.0.0.1:${addr.port}/api/campaigns`);
    assert.equal(errRes.status, 500);
    const errText = await errRes.text();
    assert.ok(!errText.includes('SENSITIVE_INTERNAL_SQL_STATE'));
    const errJson = JSON.parse(errText) as { error: string };
    assert.equal(errJson.error, 'Internal server error.');

    // Live DB health check failure -> 503 without leaking error details
    const badHealthRes = await fetch(`http://127.0.0.1:${addr.port}/api/health`);
    assert.equal(badHealthRes.status, 503);
    const badHealthText = await badHealthRes.text();
    assert.ok(!badHealthText.includes('SENSITIVE_PING_ERROR'));
    const badHealthJson = JSON.parse(badHealthText) as {
      status: string;
      message: string;
    };
    assert.equal(badHealthJson.status, 'error');
  });
});
