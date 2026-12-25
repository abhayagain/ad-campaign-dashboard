import { resolve } from 'node:path';
import type { CampaignStore } from './campaignStore.js';
import {
  getBackendRootDir,
  getOptInMarkerPath,
  readLocalPostgresOptIn,
  resolveAndStartLocalPostgresUrl,
} from './localPostgres.js';
import { PrismaCampaignStore } from './prismaStore.js';
import { SqliteCampaignStore } from './sqliteStore.js';

function validateExternalDatabaseUrl(databaseUrl: string): void {
  if (
    !databaseUrl.startsWith('postgresql://') &&
    !databaseUrl.startsWith('postgres://')
  ) {
    throw new Error(
      'DATABASE_URL must start with "postgresql://" or "postgres://" when using the Prisma PostgreSQL adapter.',
    );
  }
}

function getDefaultSqlitePath(): string {
  return (
    process.env.SQLITE_DB_PATH?.trim() ||
    resolve(getBackendRootDir(), 'data', 'admetrics.db')
  );
}

export interface StoreSelectionOptions {
  databaseUrl?: string;
  sqliteDbPath?: string;
  optInMarkerPath?: string;
  seedDemoData?: boolean;
}

export function createStoreFromEnv(
  options: StoreSelectionOptions = {},
): CampaignStore {
  const databaseUrl = (
    options.databaseUrl ??
    process.env.DATABASE_URL ??
    ''
  ).trim();

  if (databaseUrl) {
    validateExternalDatabaseUrl(databaseUrl);
    return new PrismaCampaignStore({
      databaseUrl,
      seedDemoData:
        options.seedDemoData ?? process.env.SEED_DEMO_DATA === 'true',
    });
  }

  const markerPath = options.optInMarkerPath ?? getOptInMarkerPath();
  const marker = readLocalPostgresOptIn(markerPath);
  if (marker) {
    throw new Error(
      'Local PostgreSQL opt-in is enabled. Use initializeStoreFromEnv() so the local PostgreSQL server can be verified and started.',
    );
  }

  const sqlitePath = options.sqliteDbPath ?? getDefaultSqlitePath();
  return new SqliteCampaignStore(sqlitePath, {
    seedDemoData: options.seedDemoData ?? process.env.SEED_DEMO_DATA !== 'false',
  });
}

export async function initializeStoreFromEnv(): Promise<CampaignStore> {
  const externalDatabaseUrl = process.env.DATABASE_URL?.trim();

  if (externalDatabaseUrl) {
    validateExternalDatabaseUrl(externalDatabaseUrl);
    return new PrismaCampaignStore({
      databaseUrl: externalDatabaseUrl,
      seedDemoData: process.env.SEED_DEMO_DATA === 'true',
    });
  }

  const localPgUrl = await resolveAndStartLocalPostgresUrl();
  if (localPgUrl) {
    return new PrismaCampaignStore({
      databaseUrl: localPgUrl,
      seedDemoData: false,
    });
  }

  return new SqliteCampaignStore(getDefaultSqlitePath(), {
    seedDemoData: process.env.SEED_DEMO_DATA !== 'false',
  });
}
