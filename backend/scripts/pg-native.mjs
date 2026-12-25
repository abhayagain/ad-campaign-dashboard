import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';

const EMBEDDED_PG_PKG = '@embedded-postgres/windows-x64';
const STAGED_VERSION_FILE = '.admetrics-native-version.json';

export function getLocalPgAppRoot() {
  const localAppData =
    process.env.LOCALAPPDATA?.trim() || join(homedir(), 'AppData', 'Local');
  return join(localAppData, 'AdMetrics', 'pg18');
}

function hasNonAscii(value) {
  return /[^\x00-\x7F]/.test(value);
}

function resolvePackageNativeInfo(backendDir) {
  const requireFromBackend = createRequire(resolve(backendDir, 'package.json'));

  let mod;
  try {
    mod = requireFromBackend(EMBEDDED_PG_PKG);
  } catch (error) {
    throw new Error(
      `Could not load "${EMBEDDED_PG_PKG}". Run "npm run setup:postgres" in backend/. (${error instanceof Error ? error.message : String(error)})`,
    );
  }

  const exportsObj =
    mod && mod.default && typeof mod.default === 'object'
      ? { ...mod.default, ...mod }
      : mod;

  const initdb = exportsObj?.initdb;
  const pgCtl = exportsObj?.pg_ctl;
  const postgres = exportsObj?.postgres;

  if (
    !initdb ||
    !pgCtl ||
    !postgres ||
    !existsSync(initdb) ||
    !existsSync(pgCtl) ||
    !existsSync(postgres)
  ) {
    throw new Error(
      `Native PostgreSQL 18 binaries (initdb, pg_ctl, postgres) were not found in ${EMBEDDED_PG_PKG}.`,
    );
  }

  const pkgNativeDir = resolve(dirname(initdb), '..');
  const pkgJsonPath = resolve(pkgNativeDir, '..', 'package.json');
  let version = 'unknown';
  if (existsSync(pkgJsonPath)) {
    try {
      const pkgJson = JSON.parse(readFileSync(pkgJsonPath, 'utf8'));
      if (typeof pkgJson?.version === 'string') {
        version = pkgJson.version;
      }
    } catch {
      version = 'unknown';
    }
  }

  return {
    version,
    pkgNativeDir,
    initdb,
    pgCtl,
    postgres,
  };
}

function getStagedBinaryPaths(nativeDir) {
  return {
    nativeDir,
    initdb: join(nativeDir, 'bin', 'initdb.exe'),
    pgCtl: join(nativeDir, 'bin', 'pg_ctl.exe'),
    postgres: join(nativeDir, 'bin', 'postgres.exe'),
  };
}

function isStagedVersionCurrent(nativeDir, expectedVersion) {
  const markerPath = join(nativeDir, STAGED_VERSION_FILE);
  if (!existsSync(markerPath)) {
    return false;
  }

  try {
    const marker = JSON.parse(readFileSync(markerPath, 'utf8'));
    if (marker?.version !== expectedVersion) {
      return false;
    }
  } catch {
    return false;
  }

  const paths = getStagedBinaryPaths(nativeDir);
  return (
    existsSync(paths.initdb) &&
    existsSync(paths.pgCtl) &&
    existsSync(paths.postgres)
  );
}

/**
 * Stages PostgreSQL 18 native binaries under %LOCALAPPDATA%\AdMetrics\pg18\native
 * so Windows ANSI C PostgreSQL executables never run from non-ASCII or OneDrive paths.
 */
export function ensureStagedNativeBinaries(
  backendDir,
  appRoot = getLocalPgAppRoot(),
) {
  const info = resolvePackageNativeInfo(backendDir);

  if (hasNonAscii(appRoot)) {
    if (!hasNonAscii(info.pkgNativeDir)) {
      return {
        nativeDir: info.pkgNativeDir,
        initdb: info.initdb,
        pgCtl: info.pgCtl,
        postgres: info.postgres,
        version: info.version,
      };
    }
    throw new Error(
      `Local PostgreSQL staging path "${appRoot}" contains non-ASCII characters, which Windows PostgreSQL binaries do not support.`,
    );
  }

  const stagedNativeDir = join(appRoot, 'native');
  if (isStagedVersionCurrent(stagedNativeDir, info.version)) {
    return {
      ...getStagedBinaryPaths(stagedNativeDir),
      version: info.version,
    };
  }

  mkdirSync(appRoot, { recursive: true });
  const stagingTmpDir = join(appRoot, 'native.staging');
  rmSync(stagingTmpDir, { recursive: true, force: true });
  cpSync(info.pkgNativeDir, stagingTmpDir, {
    recursive: true,
    force: true,
    dereference: true,
  });
  writeFileSync(
    join(stagingTmpDir, STAGED_VERSION_FILE),
    JSON.stringify(
      {
        package: EMBEDDED_PG_PKG,
        version: info.version,
        stagedAt: new Date().toISOString(),
      },
      null,
      2,
    ),
    'utf8',
  );

  rmSync(stagedNativeDir, { recursive: true, force: true });
  renameSync(stagingTmpDir, stagedNativeDir);

  return {
    ...getStagedBinaryPaths(stagedNativeDir),
    version: info.version,
  };
}
