import assert from 'node:assert/strict';

const host = process.env.HOST?.trim() || 'localhost';
const port = Number(process.env.PORT) || 3001;
const baseUrl = `http://${host}:${port}`;

async function main() {
  const healthRes = await fetch(`${baseUrl}/api/health`, {
    signal: AbortSignal.timeout(4000),
  });
  const health = await healthRes.json();

  assert.equal(healthRes.status, 200, 'Expected /api/health HTTP 200');
  assert.equal(health.status, 'ok', 'Expected /api/health status "ok"');
  assert.equal(
    health.storage,
    'prisma-postgres',
    `Expected storage "prisma-postgres", got "${health.storage}"`,
  );

  const [campaignsRes, analyticsRes] = await Promise.all([
    fetch(`${baseUrl}/api/campaigns`, { signal: AbortSignal.timeout(4000) }),
    fetch(`${baseUrl}/api/analytics`, { signal: AbortSignal.timeout(4000) }),
  ]);

  assert.equal(campaignsRes.status, 200, 'Expected /api/campaigns HTTP 200');
  assert.equal(analyticsRes.status, 200, 'Expected /api/analytics HTTP 200');

  const campaigns = await campaignsRes.json();
  const analytics = await analyticsRes.json();

  console.log('API verification passed:');
  console.log(`- Health: ${health.status} (storage=${health.storage})`);
  console.log(`- Campaigns count: ${campaigns.length}`);
  console.log(
    `- Analytics totals: spend=${analytics.totals.spend}, revenue=${analytics.totals.revenue}, roas=${analytics.totals.roas}`,
  );
}

main().catch((error) => {
  console.error(
    'verify:postgres failed:',
    error instanceof Error ? error.message : String(error),
  );
  process.exit(1);
});
