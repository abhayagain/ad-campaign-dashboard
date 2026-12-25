import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ensureStagedNativeBinaries,
  getLocalPgAppRoot,
} from './pg-native.mjs';

async function main() {
  const appRoot = getLocalPgAppRoot();
  const configPath = join(appRoot, 'config.json');

  if (!existsSync(configPath)) {
    console.log('No local AdMetrics PostgreSQL configuration found.');
    return;
  }

  const config = JSON.parse(readFileSync(configPath, 'utf8'));
  const ownershipPath = join(config.clusterDir, 'admetrics-cluster.json');
  if (!existsSync(ownershipPath)) {
    throw new Error(`Refusing to stop unowned cluster at ${config.clusterDir}.`);
  }

  const ownership = JSON.parse(readFileSync(ownershipPath, 'utf8'));
  if (ownership.clusterId !== config.clusterId) {
    throw new Error('Cluster ownership mismatch.');
  }

  const backendDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const { pgCtl } = ensureStagedNativeBinaries(backendDir, appRoot);

  try {
    execFileSync(pgCtl, ['status', '-D', config.clusterDir], {
      cwd: appRoot,
      stdio: 'ignore',
    });
  } catch {
    console.log('AdMetrics local PostgreSQL cluster is already stopped.');
    return;
  }

  execFileSync(pgCtl, ['stop', '-D', config.clusterDir, '-m', 'fast'], {
    cwd: appRoot,
    stdio: 'inherit',
  });
  console.log('AdMetrics local PostgreSQL cluster stopped cleanly.');
}

main().catch((error) => {
  console.error(
    'stop:postgres failed:',
    error instanceof Error ? error.message : String(error),
  );
  process.exit(1);
});
