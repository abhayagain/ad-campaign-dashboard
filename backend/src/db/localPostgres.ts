import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { Socket } from 'node:net';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export interface LocalPostgresOptInMarker {
  enabled: boolean;
  driver: 'local-pg18';
  host: string;
  port: number;
  database: string;
  appUser: string;
  clusterId: string;
  verifiedAt: string;
}

export interface LocalPostgresLocalConfig {
  clusterId: string;
  host: string;
  port: number;
  database: string;
  adminUser: string;
  adminPassword: string;
  appUser: string;
  appPassword: string;
  clusterDir: string;
  logFile: string;
}

export function getBackendRootDir(): string {
  const currentDir = dirname(fileURLToPath(import.meta.url));
  return resolve(currentDir, '..', '..');
}

export function getOptInMarkerPath(backendRoot = getBackendRootDir()): string {
  return resolve(backendRoot, '.admetrics-postgres.local.json');
}

export function getLocalPgAppDir(): string {
  const localAppData =
    process.env.LOCALAPPDATA?.trim() || join(homedir(), 'AppData', 'Local');
  return join(localAppData, 'AdMetrics', 'pg18');
}

export function getLocalPgConfigPath(): string {
  return join(getLocalPgAppDir(), 'config.json');
}

export function readLocalPostgresOptIn(
  markerPath = getOptInMarkerPath(),
): LocalPostgresOptInMarker | null {
  if (!existsSync(markerPath)) {
    return null;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(markerPath, 'utf8'));
  } catch (error) {
    throw new Error(
      `Invalid local PostgreSQL opt-in marker at ${markerPath}. (${error instanceof Error ? error.message : String(error)})`,
    );
  }

  if (
    typeof parsed !== 'object' ||
    parsed === null ||
    (parsed as { enabled?: unknown }).enabled !== true
  ) {
    return null;
  }

  const marker = parsed as Partial<LocalPostgresOptInMarker>;
  if (
    marker.driver !== 'local-pg18' ||
    typeof marker.clusterId !== 'string' ||
    typeof marker.host !== 'string' ||
    typeof marker.port !== 'number' ||
    typeof marker.database !== 'string' ||
    typeof marker.appUser !== 'string'
  ) {
    throw new Error(
      `Local PostgreSQL opt-in marker at ${markerPath} is malformed.`,
    );
  }

  return marker as LocalPostgresOptInMarker;
}

export function readLocalPostgresConfig(
  configPath = getLocalPgConfigPath(),
): LocalPostgresLocalConfig {
  if (!existsSync(configPath)) {
    throw new Error(
      `Local PostgreSQL is enabled, but config file is missing at ${configPath}. Run "npm run setup:postgres" in backend/.`,
    );
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(configPath, 'utf8'));
  } catch {
    throw new Error(
      `Could not parse local PostgreSQL config at ${configPath}.`,
    );
  }

  const cfg = parsed as Partial<LocalPostgresLocalConfig>;
  if (
    typeof cfg.clusterId !== 'string' ||
    typeof cfg.host !== 'string' ||
    typeof cfg.port !== 'number' ||
    typeof cfg.database !== 'string' ||
    typeof cfg.appUser !== 'string' ||
    typeof cfg.appPassword !== 'string' ||
    typeof cfg.clusterDir !== 'string' ||
    typeof cfg.logFile !== 'string'
  ) {
    throw new Error(
      `Local PostgreSQL config at ${configPath} is incomplete. Re-run "npm run setup:postgres".`,
    );
  }

  return cfg as LocalPostgresLocalConfig;
}

export function verifyOwnedClusterDirectory(
  clusterDir: string,
  expectedClusterId: string,
): void {
  const ownershipPath = join(clusterDir, 'admetrics-cluster.json');
  const pgVersionPath = join(clusterDir, 'PG_VERSION');

  if (!existsSync(ownershipPath) || !existsSync(pgVersionPath)) {
    throw new Error(
      `Directory ${clusterDir} is not a recognized AdMetrics PostgreSQL 18 cluster.`,
    );
  }

  const ownership = JSON.parse(readFileSync(ownershipPath, 'utf8')) as {
    clusterId?: unknown;
  };
  if (ownership.clusterId !== expectedClusterId) {
    throw new Error(
      `Cluster ownership mismatch in ${clusterDir}. Refusing to start an unowned PostgreSQL cluster.`,
    );
  }
}

export function probeTcpPort(
  host: string,
  port: number,
  timeoutMs = 1000,
): Promise<boolean> {
  return new Promise((resolvePromise) => {
    const socket = new Socket();
    let settled = false;

    const finish = (open: boolean) => {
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

async function resolveEmbeddedPgCtlPath(): Promise<string> {
  const helperPath = resolve(getBackendRootDir(), 'scripts', 'pg-native.mjs');
  const helper = (await import(pathToFileURL(helperPath).href)) as {
    ensureStagedNativeBinaries: (
      backendDir: string,
      appRoot?: string,
    ) => { pgCtl: string };
  };

  const { pgCtl } = helper.ensureStagedNativeBinaries(
    getBackendRootDir(),
    getLocalPgAppDir(),
  );
  if (!pgCtl || !existsSync(pgCtl)) {
    throw new Error('Could not locate staged native pg_ctl binary.');
  }

  return pgCtl;
}

function isOwnedClusterRunning(
  pgCtlPath: string,
  clusterDir: string,
  appDir: string,
): boolean {
  try {
    execFileSync(pgCtlPath, ['status', '-D', clusterDir], {
      cwd: appDir,
      stdio: 'ignore',
    });
    return true;
  } catch {
    return false;
  }
}

export async function ensureLocalPostgresStarted(
  config: LocalPostgresLocalConfig,
): Promise<void> {
  verifyOwnedClusterDirectory(config.clusterDir, config.clusterId);
  const appDir = getLocalPgAppDir();
  const pgCtlPath = await resolveEmbeddedPgCtlPath();

  const portOpen = await probeTcpPort(config.host, config.port);
  if (portOpen) {
    if (isOwnedClusterRunning(pgCtlPath, config.clusterDir, appDir)) {
      return;
    }
    throw new Error(
      `Port ${config.host}:${config.port} is already in use by another process that is not this AdMetrics PostgreSQL cluster.`,
    );
  }

  try {
    execFileSync(
      pgCtlPath,
      ['start', '-D', config.clusterDir, '-l', config.logFile, '-w'],
      { cwd: appDir, stdio: 'ignore', windowsHide: true },
    );
  } catch (error) {
    throw new Error(
      `Failed to start local PostgreSQL 18 cluster (${error instanceof Error ? error.message : String(error)}). Check log at ${config.logFile}.`,
    );
  }

  const readyAfterStart = await probeTcpPort(config.host, config.port, 3000);
  if (!readyAfterStart) {
    throw new Error(
      `PostgreSQL did not become reachable on ${config.host}:${config.port} after pg_ctl start.`,
    );
  }
}

export function buildLocalPostgresConnectionUrl(
  config: LocalPostgresLocalConfig,
): string {
  const user = encodeURIComponent(config.appUser);
  const password = encodeURIComponent(config.appPassword);
  return `postgresql://${user}:${password}@${config.host}:${config.port}/${config.database}?schema=public`;
}

export async function resolveAndStartLocalPostgresUrl(): Promise<string | null> {
  const marker = readLocalPostgresOptIn();
  if (!marker) {
    return null;
  }

  const config = readLocalPostgresConfig();
  if (config.clusterId !== marker.clusterId) {
    throw new Error(
      'Local PostgreSQL opt-in marker does not match local cluster configuration.',
    );
  }

  await ensureLocalPostgresStarted(config);
  return buildLocalPostgresConnectionUrl(config);
}
