import { execFileSync } from 'node:child_process';
import { randomBytes, randomUUID } from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  unlinkSync,
  utimesSync,
  writeFileSync,
} from 'node:fs';
import { createRequire } from 'node:module';
import { Socket } from 'node:net';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ensureStagedNativeBinaries,
  getLocalPgAppRoot,
} from './pg-native.mjs';
import {
  copySnapshotToEmptyTarget,
  readSqliteSnapshot,
  verifyPrismaTargetMatchesSnapshot,
} from './sqlite-to-pg-copy.mjs';

const PG_HOST = '127.0.0.1';
const PG_PORT = 55432;
const PG_DATABASE = 'admetrics';
const PG_ADMIN_USER = 'postgres';
const PG_APP_USER = 'admetrics';

const EXACT_RUNTIME_DEPS = ['@prisma/client@6.19.0', 'pg@8.16.3'];
const EXACT_OPTIONAL_WINDOWS_DEPS = ['@embedded-postgres/windows-x64@18.4.0-beta.17'];
const EXACT_DEV_DEPS = ['prisma@6.19.0'];

const scriptDir = dirname(fileURLToPath(import.meta.url));
const backendDir = resolve(scriptDir, '..');
const optInMarkerPath = resolve(backendDir, '.admetrics-postgres.local.json');

function getLocalAppRoot() {
  return getLocalPgAppRoot();
}

function getNpmInvocation() {
  const npmExecPath = process.env.npm_execpath;
  if (npmExecPath && existsSync(npmExecPath)) {
    return { bin: process.execPath, prefixArgs: [npmExecPath] };
  }

  const fallbackCli = join(
    dirname(process.execPath),
    'node_modules',
    'npm',
    'bin',
    'npm-cli.js',
  );
  if (existsSync(fallbackCli)) {
    return { bin: process.execPath, prefixArgs: [fallbackCli] };
  }

  throw new Error(
    'Unable to locate npm CLI via npm_execpath. Run this command via: npm.cmd --prefix backend run setup:postgres',
  );
}

function hasExternalDatabaseUrlConflict() {
  if (process.env.DATABASE_URL && process.env.DATABASE_URL.trim() !== '') {
    return 'Environment variable DATABASE_URL is already set.';
  }

  const envFilePath = resolve(backendDir, '.env');
  if (existsSync(envFilePath)) {
    const content = readFileSync(envFilePath, 'utf8');
    const lines = content.split(/\r?\n/);
    for (const line of lines) {
      const trimmed = line.trim();
      if (
        trimmed &&
        !trimmed.startsWith('#') &&
        /^DATABASE_URL\s*=/.test(trimmed)
      ) {
        return 'backend/.env already defines DATABASE_URL.';
      }
    }
  }

  return null;
}

function probePort(host, port, timeoutMs = 1000) {
  return new Promise((resolvePromise) => {
    const socket = new Socket();
    let settled = false;

    const finish = (open) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolvePromise(open);
    };

    socket.setTimeout(timeoutMs);
    socket.once('connect', () => finish(true));
    socket.once('timeout', () => finish(false));
    socket.once('error', () => finish(false));
    socket.connect(port, host);
  });
}

function readJsonIfExists(filePath) {
  if (!existsSync(filePath)) {
    return null;
  }
  return JSON.parse(readFileSync(filePath, 'utf8'));
}

function checkClusterDirectoryOwnership(clusterDir, existingConfig) {
  if (!existsSync(clusterDir)) {
    return { exists: false };
  }

  const entries = readdirSync(clusterDir);
  if (entries.length === 0) {
    return { exists: false };
  }

  const ownershipPath = join(clusterDir, 'admetrics-cluster.json');
  const pgVersionPath = join(clusterDir, 'PG_VERSION');

  if (!existsSync(ownershipPath) || !existsSync(pgVersionPath)) {
    throw new Error(
      `Refusing to use ${clusterDir}: directory is non-empty and does not belong to AdMetrics PostgreSQL 18.`,
    );
  }

  const ownership = JSON.parse(readFileSync(ownershipPath, 'utf8'));
  if (
    !existingConfig ||
    ownership.clusterId !== existingConfig.clusterId ||
    ownership.port !== PG_PORT
  ) {
    throw new Error(
      `Refusing to use ${clusterDir}: cluster ownership metadata does not match local config.`,
    );
  }

  return { exists: true, ownership };
}

function ensureInstalledDependencies() {
  const pkgJson = JSON.parse(
    readFileSync(resolve(backendDir, 'package.json'), 'utf8'),
  );
  const deps = pkgJson.dependencies ?? {};
  const optionalDeps = pkgJson.optionalDependencies ?? {};
  const devDeps = pkgJson.devDependencies ?? {};

  const needsRuntime =
    deps['@prisma/client'] !== '6.19.0' ||
    deps.pg !== '8.16.3' ||
    !existsSync(resolve(backendDir, 'node_modules', '@prisma', 'client')) ||
    !existsSync(resolve(backendDir, 'node_modules', 'pg'));

  const needsOptionalWindows =
    optionalDeps['@embedded-postgres/windows-x64'] !== '18.4.0-beta.17' ||
    !existsSync(
      resolve(
        backendDir,
        'node_modules',
        '@embedded-postgres',
        'windows-x64',
      ),
    );

  const needsDev =
    devDeps.prisma !== '6.19.0' ||
    !existsSync(resolve(backendDir, 'node_modules', 'prisma'));

  const { bin, prefixArgs } = getNpmInvocation();

  if (needsRuntime) {
    console.log(
      'Installing exact PostgreSQL runtime packages (@prisma/client, pg)...',
    );
    execFileSync(
      bin,
      [...prefixArgs, 'install', '--save-exact', ...EXACT_RUNTIME_DEPS],
      { cwd: backendDir, stdio: 'inherit' },
    );
  }

  if (needsOptionalWindows) {
    console.log(
      'Installing Windows x64 embedded PostgreSQL binary package...',
    );
    execFileSync(
      bin,
      [
        ...prefixArgs,
        'install',
        '--save-optional',
        '--save-exact',
        ...EXACT_OPTIONAL_WINDOWS_DEPS,
      ],
      { cwd: backendDir, stdio: 'inherit' },
    );
  }

  if (needsDev) {
    console.log('Installing exact Prisma CLI dev dependency (prisma@6.19.0)...');
    execFileSync(
      bin,
      [...prefixArgs, 'install', '--save-dev', '--save-exact', ...EXACT_DEV_DEPS],
      { cwd: backendDir, stdio: 'inherit' },
    );
  }

  console.log('Generating Prisma Client...');
  const prismaCli = resolve(
    backendDir,
    'node_modules',
    'prisma',
    'build',
    'index.js',
  );
  execFileSync(process.execPath, [prismaCli, 'generate'], {
    cwd: backendDir,
    stdio: 'inherit',
  });

  return prismaCli;
}

function resolveNativeBinaries(appRoot) {
  return ensureStagedNativeBinaries(backendDir, appRoot);
}

function escapeSqlLiteral(value) {
  return `'${value.replace(/'/g, "''")}'`;
}

function isPgCtlRunning(pgCtlPath, clusterDir, appRoot) {
  try {
    execFileSync(pgCtlPath, ['status', '-D', clusterDir], {
      cwd: appRoot,
      stdio: 'ignore',
    });
    return true;
  } catch {
    return false;
  }
}

function initCluster(initdbPath, appRoot, clusterDir, adminPassword, clusterId) {
  mkdirSync(appRoot, { recursive: true });
  mkdirSync(clusterDir, { recursive: true });

  const pwFile = join(appRoot, `.initdb-pw-${randomBytes(8).toString('hex')}`);
  writeFileSync(pwFile, `${adminPassword}\n`, { encoding: 'utf8', mode: 0o600 });

  try {
    console.log(
      `Initializing PostgreSQL 18 UTF8 SCRAM cluster under ${clusterDir}...`,
    );
    execFileSync(
      initdbPath,
      [
        '-D',
        clusterDir,
        '-U',
        PG_ADMIN_USER,
        '--auth=scram-sha-256',
        '--auth-local=scram-sha-256',
        '--auth-host=scram-sha-256',
        '-E',
        'UTF8',
        '--no-locale',
        `--pwfile=${pwFile}`,
      ],
      { cwd: appRoot, stdio: 'inherit' },
    );
  } finally {
    if (existsSync(pwFile)) {
      unlinkSync(pwFile);
    }
  }

  const pgConfPath = join(clusterDir, 'postgresql.conf');
  const existingConf = readFileSync(pgConfPath, 'utf8');
  writeFileSync(
    pgConfPath,
    `${existingConf.trimEnd()}\n\n# AdMetrics managed local PostgreSQL settings\nlisten_addresses = '${PG_HOST}'\nport = ${PG_PORT}\npassword_encryption = scram-sha-256\nmax_connections = 50\n`,
    'utf8',
  );

  const pgHbaPath = join(clusterDir, 'pg_hba.conf');
  writeFileSync(
    pgHbaPath,
    `# AdMetrics SCRAM-only local configuration\nhost    all             all             127.0.0.1/32            scram-sha-256\n`,
    'utf8',
  );

  writeFileSync(
    join(clusterDir, 'admetrics-cluster.json'),
    JSON.stringify(
      {
        clusterId,
        host: PG_HOST,
        port: PG_PORT,
        database: PG_DATABASE,
        appUser: PG_APP_USER,
        createdAt: new Date().toISOString(),
      },
      null,
      2,
    ),
    'utf8',
  );
}

async function provisionDatabaseAndRole(Client, config) {
  const adminClient = new Client({
    host: config.host,
    port: config.port,
    user: config.adminUser,
    password: config.adminPassword,
    database: 'postgres',
  });

  await adminClient.connect();
  try {
    const roleCheck = await adminClient.query(
      'SELECT 1 FROM pg_roles WHERE rolname = $1',
      [config.appUser],
    );
    if (roleCheck.rowCount === 0) {
      await adminClient.query(
        `CREATE ROLE "${config.appUser}" WITH LOGIN PASSWORD ${escapeSqlLiteral(config.appPassword)} NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT`,
      );
    }

    const dbCheck = await adminClient.query(
      'SELECT 1 FROM pg_database WHERE datname = $1',
      [config.database],
    );
    if (dbCheck.rowCount === 0) {
      await adminClient.query(
        `CREATE DATABASE "${config.database}" OWNER "${config.appUser}" ENCODING 'UTF8'`,
      );
    }
  } finally {
    await adminClient.end();
  }

  const dbAdminClient = new Client({
    host: config.host,
    port: config.port,
    user: config.adminUser,
    password: config.adminPassword,
    database: config.database,
  });
  await dbAdminClient.connect();
  try {
    await dbAdminClient.query(
      `ALTER SCHEMA public OWNER TO "${config.appUser}"`,
    );
  } finally {
    await dbAdminClient.end();
  }
}

function buildAppConnectionUrl(config) {
  return `postgresql://${encodeURIComponent(config.appUser)}:${encodeURIComponent(config.appPassword)}@${config.host}:${config.port}/${config.database}?schema=public`;
}

async function main() {
  if (process.platform !== 'win32' || process.arch !== 'x64') {
    throw new Error(
      `setup:postgres is configured for Windows x64 (detected ${process.platform} ${process.arch}).`,
    );
  }

  const envConflict = hasExternalDatabaseUrlConflict();
  if (envConflict) {
    throw new Error(
      `${envConflict} Refusing to overwrite an existing DATABASE_URL configuration.`,
    );
  }

  const appRoot = getLocalAppRoot();
  const configPath = join(appRoot, 'config.json');
  const clusterDir = join(appRoot, 'cluster');
  const logFile = join(appRoot, 'postgres.log');

  const existingConfig = readJsonIfExists(configPath);
  const clusterCheck = checkClusterDirectoryOwnership(
    clusterDir,
    existingConfig,
  );

  if (existingConfig && !clusterCheck.exists) {
    throw new Error(
      `Found local config at ${configPath}, but cluster directory ${clusterDir} is missing or empty. Refusing partial state.`,
    );
  }

  const portAlreadyOpen = await probePort(PG_HOST, PG_PORT);
  if (portAlreadyOpen && !clusterCheck.exists) {
    throw new Error(
      `Port ${PG_HOST}:${PG_PORT} is already in use by another process. Stop the conflicting service before running setup:postgres.`,
    );
  }

  const prismaCli = ensureInstalledDependencies();
  const requireFromBackend = createRequire(resolve(backendDir, 'package.json'));
  const { initdb, pgCtl } = resolveNativeBinaries(appRoot);

  const { Client } = requireFromBackend('pg');
  const { PrismaClient } = requireFromBackend('@prisma/client');

  let config = existingConfig;
  if (!clusterCheck.exists) {
    const clusterId = `admetrics-pg18-${randomUUID()}`;
    config = {
      clusterId,
      host: PG_HOST,
      port: PG_PORT,
      database: PG_DATABASE,
      adminUser: PG_ADMIN_USER,
      adminPassword: randomBytes(24).toString('base64url'),
      appUser: PG_APP_USER,
      appPassword: randomBytes(24).toString('base64url'),
      clusterDir,
      logFile,
    };

    initCluster(initdb, appRoot, clusterDir, config.adminPassword, clusterId);
    writeFileSync(configPath, JSON.stringify(config, null, 2), {
      encoding: 'utf8',
      mode: 0o600,
    });
  }

  const runningNow = await probePort(PG_HOST, PG_PORT);
  if (runningNow) {
    if (!isPgCtlRunning(pgCtl, clusterDir, appRoot)) {
      throw new Error(
        `Port ${PG_HOST}:${PG_PORT} is occupied by a process other than this AdMetrics cluster.`,
      );
    }
    console.log(
      `AdMetrics PostgreSQL 18 cluster is already running on ${PG_HOST}:${PG_PORT}.`,
    );
  } else {
    console.log(`Starting PostgreSQL 18 on ${PG_HOST}:${PG_PORT}...`);
    execFileSync(
      pgCtl,
      ['start', '-D', clusterDir, '-l', logFile, '-w'],
      { cwd: appRoot, stdio: 'inherit' },
    );
  }

  await provisionDatabaseAndRole(Client, config);

  const appDatabaseUrl = buildAppConnectionUrl(config);
  console.log('Applying Prisma migrations...');
  execFileSync(process.execPath, [prismaCli, 'migrate', 'deploy'], {
    cwd: backendDir,
    env: { ...process.env, DATABASE_URL: appDatabaseUrl },
    stdio: 'inherit',
  });

  const sqlitePath =
    process.env.SQLITE_DB_PATH?.trim() ||
    resolve(backendDir, 'data', 'admetrics.db');
  const snapshot = readSqliteSnapshot(sqlitePath);

  const pgClient = new Client({ connectionString: appDatabaseUrl });
  await pgClient.connect();
  try {
    const countQuery = await pgClient.query(`
      SELECT
        (SELECT COUNT(*)::int FROM campaigns) AS campaigns,
        (SELECT COUNT(*)::int FROM daily_performance) AS daily_metrics,
        (SELECT COUNT(*)::int FROM app_metadata) AS app_metadata
    `);
    const counts = {
      campaigns: countQuery.rows[0].campaigns,
      dailyMetrics: countQuery.rows[0].daily_metrics,
      appMetadata: countQuery.rows[0].app_metadata,
    };

    const targetIsEmpty =
      counts.campaigns === 0 &&
      counts.dailyMetrics === 0 &&
      counts.appMetadata === 0;

    if (targetIsEmpty) {
      if (snapshot.exists) {
        const copyResult = await copySnapshotToEmptyTarget(snapshot, {
          countTargetRows: async () => counts,
          runInTransaction: async (fn) => {
            await pgClient.query('BEGIN');
            try {
              await fn({
                insertCampaign: async (c) => {
                  await pgClient.query(
                    `INSERT INTO campaigns (id, name, platform, objective, status, budget, created_at, updated_at)
                     VALUES ($1, $2, $3, $4, $5, $6, $7::timestamptz AT TIME ZONE 'UTC', $8::timestamptz AT TIME ZONE 'UTC')`,
                    [
                      c.id,
                      c.name,
                      c.platform,
                      c.objective,
                      c.status,
                      c.budget,
                      new Date(c.createdAt).toISOString(),
                      new Date(c.updatedAt).toISOString(),
                    ],
                  );
                },
                insertDailyMetric: async (m) => {
                  await pgClient.query(
                    `INSERT INTO daily_performance (id, campaign_id, date, impressions, clicks, conversions, spend, revenue, created_at, updated_at)
                     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::timestamptz AT TIME ZONE 'UTC', $10::timestamptz AT TIME ZONE 'UTC')`,
                    [
                      m.id,
                      m.campaignId,
                      m.date,
                      m.impressions,
                      m.clicks,
                      m.conversions,
                      m.spend,
                      m.revenue,
                      new Date(m.createdAt).toISOString(),
                      new Date(m.updatedAt).toISOString(),
                    ],
                  );
                },
                insertMetadata: async (meta) => {
                  await pgClient.query(
                    `INSERT INTO app_metadata (key, value, updated_at)
                     VALUES ($1, $2, $3::timestamptz AT TIME ZONE 'UTC')`,
                    [meta.key, meta.value, new Date(meta.updatedAt).toISOString()],
                  );
                },
              });
              await pgClient.query('COMMIT');
            } catch (err) {
              await pgClient.query('ROLLBACK');
              throw err;
            }
          },
        });
        console.log('SQLite snapshot copy result:', copyResult);
      } else {
        console.log(
          'No local SQLite database file found; PostgreSQL target stays clean with 0 rows.',
        );
      }
    } else if (!existsSync(optInMarkerPath)) {
      throw new Error(
        `Target PostgreSQL database already contains data (campaigns=${counts.campaigns}) without an AdMetrics opt-in marker. Refusing to overwrite.`,
      );
    } else {
      console.log(
        `Target PostgreSQL database already populated (campaigns=${counts.campaigns}, daily_performance=${counts.dailyMetrics}); skipping copy to prevent duplication.`,
      );
    }
  } finally {
    await pgClient.end();
  }

  console.log('Verifying PostgreSQL contents and totals with Prisma...');
  const prisma = new PrismaClient({
    datasources: { db: { url: appDatabaseUrl } },
  });
  try {
    if (snapshot.exists && !existsSync(optInMarkerPath)) {
      const verified = await verifyPrismaTargetMatchesSnapshot(snapshot, prisma);
      console.log(
        `Verified via Prisma: ${verified.campaignCount} campaigns, ${verified.metricCount} daily rows, total spend $${verified.totalSpend}, total revenue $${verified.totalRevenue}.`,
      );
    } else {
      const count = await prisma.campaign.count();
      console.log(`Verified Prisma connection (${count} campaigns present).`);
    }
  } finally {
    await prisma.$disconnect();
  }

  writeFileSync(
    optInMarkerPath,
    `${JSON.stringify(
      {
        enabled: true,
        driver: 'local-pg18',
        host: config.host,
        port: config.port,
        database: config.database,
        appUser: config.appUser,
        clusterId: config.clusterId,
        verifiedAt: new Date().toISOString(),
      },
      null,
      2,
    )}\n`,
    'utf8',
  );

  // Gracefully trigger tsx watch reload if a dev server is already running
  const serverEntryPath = resolve(backendDir, 'src', 'server.ts');
  if (existsSync(serverEntryPath)) {
    const now = new Date();
    utimesSync(serverEntryPath, now, now);
  }

  console.log('\nLocal PostgreSQL 18 setup verified and enabled.');
  console.log(`Cluster location: ${clusterDir}`);
  console.log(`Opt-in marker: ${optInMarkerPath}`);
  console.log(
    'If "npm run dev" (tsx watch) is running, it will reload automatically onto PostgreSQL.',
  );
  console.log(
    'Verify the running API anytime with: npm.cmd --prefix backend run verify:postgres',
  );
}

main().catch((error) => {
  console.error(
    'setup:postgres failed:',
    error instanceof Error ? error.message : String(error),
  );
  process.exit(1);
});
