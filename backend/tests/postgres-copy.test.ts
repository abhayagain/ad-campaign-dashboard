import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, it } from 'node:test';
import { ensureStagedNativeBinaries } from '../scripts/pg-native.mjs';
import {
  copySnapshotToEmptyTarget,
  readSqliteSnapshot,
  verifyPrismaTargetMatchesSnapshot,
} from '../scripts/sqlite-to-pg-copy.mjs';
import {
  createStoreFromEnv,
  SqliteCampaignStore,
} from '../src/server.js';

describe('PostgreSQL snapshot copy and safety guards', () => {
  const tempDirs: string[] = [];

  afterEach(() => {
    while (tempDirs.length > 0) {
      const dir = tempDirs.pop();
      if (dir) {
        rmSync(dir, { recursive: true, force: true });
      }
    }
  });

  function makeTempDir(prefix: string): string {
    const dir = mkdtempSync(join(tmpdir(), prefix));
    tempDirs.push(dir);
    return dir;
  }

  it('copies SQLite campaigns, daily_performance, and app_metadata in a transaction preserving IDs, dates, and timestamps', async () => {
    const dir = makeTempDir('admetrics-copy-');
    const sqlitePath = join(dir, 'admetrics.db');

    const store = new SqliteCampaignStore(sqlitePath, { seedDemoData: true });
    const created = await store.createCampaign({
      name: 'Custom PG Migration Campaign',
      platform: 'LinkedIn Ads',
      objective: 'Leads',
      budget: 2500.5,
      status: 'Active',
    });
    await store.upsertDailyPerformance(created.id, '2026-12-22', {
      impressions: 1200,
      clicks: 60,
      conversions: 4,
      spend: 125.75,
      revenue: 500.25,
    });
    await store.close();

    const snapshot = readSqliteSnapshot(sqlitePath);
    assert.equal(snapshot.exists, true);
    assert.equal(snapshot.campaigns.length, 7);
    assert.ok(snapshot.dailyMetrics.length > 60);
    assert.equal(snapshot.appMetadata.length, 1);

    // Target store in memory representing PostgreSQL tables
    const targetCampaigns: Array<{
      id: string;
      name: string;
      platform: string;
      objective: string;
      status: string;
      budget: number;
      createdAt: string;
      updatedAt: string;
    }> = [];
    const targetMetrics: Array<{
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
    }> = [];
    const targetMetadata: Array<{
      key: string;
      value: string;
      updatedAt: string;
    }> = [];

    const copyResult = await copySnapshotToEmptyTarget(snapshot, {
      countTargetRows: async () => ({
        campaigns: targetCampaigns.length,
        dailyMetrics: targetMetrics.length,
        appMetadata: targetMetadata.length,
      }),
      runInTransaction: async (fn) => {
        const txCampaigns: typeof targetCampaigns = [];
        const txMetrics: typeof targetMetrics = [];
        const txMeta: typeof targetMetadata = [];

        await fn({
          insertCampaign: async (c) => {
            txCampaigns.push(c);
          },
          insertDailyMetric: async (m) => {
            txMetrics.push(m);
          },
          insertMetadata: async (meta) => {
            txMeta.push(meta);
          },
        });

        targetCampaigns.push(...txCampaigns);
        targetMetrics.push(...txMetrics);
        targetMetadata.push(...txMeta);
      },
    });

    assert.equal(copyResult.copied, true);
    assert.equal(targetCampaigns.length, 7);
    assert.equal(targetMetadata[0].key, 'demo_seed_v1');

    const copiedCustom = targetCampaigns.find((c) => c.id === created.id);
    assert.ok(copiedCustom);
    assert.equal(copiedCustom.createdAt, snapshot.campaigns.find((c) => c.id === created.id)?.createdAt);

    const verified = await verifyPrismaTargetMatchesSnapshot(snapshot, {
      campaign: { findMany: async () => targetCampaigns },
      dailyPerformance: { findMany: async () => targetMetrics },
      appMetadata: { findMany: async () => targetMetadata },
    });
    assert.equal(verified.campaignCount, snapshot.summary.campaignCount);
    assert.equal(verified.totalSpend, snapshot.summary.totalSpend);
    assert.equal(verified.totalRevenue, snapshot.summary.totalRevenue);

    // SQLite source must remain untouched
    const snapshotAfter = readSqliteSnapshot(sqlitePath);
    assert.deepEqual(snapshotAfter.summary, snapshot.summary);
  });

  it('refuses to copy into a non-empty target and detects verification mismatches', async () => {
    const dir = makeTempDir('admetrics-refuse-');
    const sqlitePath = join(dir, 'admetrics.db');
    const store = new SqliteCampaignStore(sqlitePath, { seedDemoData: true });
    await store.close();

    const snapshot = readSqliteSnapshot(sqlitePath);

    await assert.rejects(
      () =>
        copySnapshotToEmptyTarget(snapshot, {
          countTargetRows: async () => ({
            campaigns: 1,
            dailyMetrics: 0,
            appMetadata: 0,
          }),
          runInTransaction: async () => {
            throw new Error('Should not run transaction on non-empty target');
          },
        }),
      /not empty/i,
    );

    await assert.rejects(
      () =>
        verifyPrismaTargetMatchesSnapshot(snapshot, {
          campaign: { findMany: async () => [] },
          dailyPerformance: { findMany: async () => [] },
          appMetadata: { findMany: async () => [] },
        }),
      /verification failed/i,
    );
  });

  it('falls back to SQLite when opt-in marker is absent and honors explicit DATABASE_URL', async () => {
    const dir = makeTempDir('admetrics-store-select-');
    const sqlitePath = join(dir, 'local.db');
    const missingMarkerPath = join(dir, 'missing-marker.json');

    const sqliteStore = createStoreFromEnv({
      databaseUrl: '',
      sqliteDbPath: sqlitePath,
      optInMarkerPath: missingMarkerPath,
      seedDemoData: false,
    });
    assert.equal(sqliteStore.driverName, 'sqlite');
    await sqliteStore.close();

    const markerPath = join(dir, '.admetrics-postgres.local.json');
    writeFileSync(
      markerPath,
      JSON.stringify({
        enabled: true,
        driver: 'local-pg18',
        host: '127.0.0.1',
        port: 55432,
        database: 'admetrics',
        appUser: 'admetrics',
        clusterId: 'admetrics-pg18-test',
        verifiedAt: new Date().toISOString(),
      }),
      'utf8',
    );

    // Explicit external DATABASE_URL takes precedence over local opt-in marker
    const pgStore = createStoreFromEnv({
      databaseUrl: 'postgresql://user:pass@localhost:5432/otherdb',
      optInMarkerPath: markerPath,
    });
    assert.equal(pgStore.driverName, 'prisma-postgres');
    await pgStore.close();
  });

  it('rejects timezone-shifted timestamps during snapshot verification (UTC regression)', async () => {
    const dir = makeTempDir('admetrics-utc-reg-');
    const sqlitePath = join(dir, 'admetrics.db');
    const store = new SqliteCampaignStore(sqlitePath, { seedDemoData: true });
    await store.close();

    const snapshot = readSqliteSnapshot(sqlitePath);
    const shiftIso = (iso: string) =>
      new Date(new Date(iso).getTime() + 330 * 60_000).toISOString();

    await assert.rejects(
      () =>
        verifyPrismaTargetMatchesSnapshot(snapshot, {
          campaign: {
            findMany: async () =>
              snapshot.campaigns.map((c, idx) =>
                idx === 0 ? { ...c, createdAt: shiftIso(c.createdAt) } : c,
              ),
          },
          dailyPerformance: { findMany: async () => snapshot.dailyMetrics },
          appMetadata: { findMany: async () => snapshot.appMetadata },
        }),
      /timestamp mismatch on campaign/i,
    );

    await assert.rejects(
      () =>
        verifyPrismaTargetMatchesSnapshot(snapshot, {
          campaign: { findMany: async () => snapshot.campaigns },
          dailyPerformance: {
            findMany: async () =>
              snapshot.dailyMetrics.map((m, idx) =>
                idx === 0 ? { ...m, updatedAt: shiftIso(m.updatedAt) } : m,
              ),
          },
          appMetadata: { findMany: async () => snapshot.appMetadata },
        }),
      /timestamp mismatch on metric/i,
    );

    await assert.rejects(
      () =>
        verifyPrismaTargetMatchesSnapshot(snapshot, {
          campaign: { findMany: async () => snapshot.campaigns },
          dailyPerformance: { findMany: async () => snapshot.dailyMetrics },
          appMetadata: {
            findMany: async () =>
              snapshot.appMetadata.map((meta) => ({
                ...meta,
                updatedAt: shiftIso(meta.updatedAt),
              })),
          },
        }),
      /timestamp mismatch on app_metadata/i,
    );
  });

  it('stages native PostgreSQL binaries into an ASCII path when backend lives under a Unicode directory', () => {
    const dir = makeTempDir('admetrics-unicode-pg-');
    const unicodeBackend = join(dir, 'ドキュメント', 'backend');
    const pkgDir = join(
      unicodeBackend,
      'node_modules',
      '@embedded-postgres',
      'windows-x64',
    );
    const pkgBinDir = join(pkgDir, 'native', 'bin');
    mkdirSync(pkgBinDir, { recursive: true });

    writeFileSync(
      join(unicodeBackend, 'package.json'),
      JSON.stringify({ name: 'test-backend', type: 'module' }),
      'utf8',
    );
    writeFileSync(
      join(pkgDir, 'package.json'),
      JSON.stringify({
        name: '@embedded-postgres/windows-x64',
        version: '18.4.0-beta.17',
        main: './index.cjs',
      }),
      'utf8',
    );

    for (const exe of ['initdb.exe', 'pg_ctl.exe', 'postgres.exe']) {
      writeFileSync(join(pkgBinDir, exe), 'stub', 'utf8');
    }

    writeFileSync(
      join(pkgDir, 'index.cjs'),
      `const path = require('node:path');
module.exports = {
  initdb: path.join(__dirname, 'native', 'bin', 'initdb.exe'),
  pg_ctl: path.join(__dirname, 'native', 'bin', 'pg_ctl.exe'),
  postgres: path.join(__dirname, 'native', 'bin', 'postgres.exe'),
};
`,
      'utf8',
    );

    const asciiAppRoot = join(dir, 'ascii-pg18');
    const staged = ensureStagedNativeBinaries(unicodeBackend, asciiAppRoot);
    assert.equal(/[^\x00-\x7F]/.test(staged.initdb), false);
    assert.equal(/[^\x00-\x7F]/.test(staged.pgCtl), false);
    assert.equal(/[^\x00-\x7F]/.test(staged.postgres), false);
    assert.equal(existsSync(staged.initdb), true);
    assert.equal(existsSync(staged.pgCtl), true);
    assert.equal(existsSync(staged.postgres), true);
    assert.equal(staged.version, '18.4.0-beta.17');

    // Re-running uses the staged version marker cleanly
    const stagedAgain = ensureStagedNativeBinaries(unicodeBackend, asciiAppRoot);
    assert.deepEqual(stagedAgain, staged);

    // Refuses non-ASCII staging directory when package itself is also non-ASCII
    const unicodeAppRoot = join(dir, 'ドキュメント', 'pg18');
    assert.throws(
      () => ensureStagedNativeBinaries(unicodeBackend, unicodeAppRoot),
      /non-ASCII characters/i,
    );
  });
});
