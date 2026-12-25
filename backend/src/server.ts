import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import dotenv from 'dotenv';
import { createApp } from './app.js';
import { initializeStoreFromEnv } from './db/createStore.js';

export { createApp } from './app.js';
export {
  createStoreFromEnv,
  initializeStoreFromEnv,
} from './db/createStore.js';
export { PrismaCampaignStore } from './db/prismaStore.js';
export { SqliteCampaignStore } from './db/sqliteStore.js';

function isMainEntrypoint(): boolean {
  const entryArg = process.argv[1];
  if (!entryArg) {
    return false;
  }
  return import.meta.url === pathToFileURL(resolve(entryArg)).href;
}

export async function startServer() {
  dotenv.config();

  const port = Number(process.env.PORT) || 3001;
  const host = process.env.HOST?.trim() || 'localhost';
  const frontendOrigin =
    process.env.FRONTEND_ORIGIN || 'http://localhost:5173';

  const store = await initializeStoreFromEnv();
  const app = createApp({ store, frontendOrigin });

  const server = app.listen(port, host, () => {
    console.log(
      `AdMetrics backend (${store.driverName}) listening on http://${host}:${port}`,
    );
  });

  const shutdown = () => {
    server.close(() => {
      void store.close().finally(() => {
        process.exit(0);
      });
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);

  return { app, server, store };
}

if (isMainEntrypoint()) {
  void startServer();
}
