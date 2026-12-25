import type {
  CampaignBaseRecord,
  DailyPerformanceRecord,
} from '../types/campaign.js';

export const DEMO_SEED_KEY = 'demo_seed_v1';

interface SeedCampaignSpec {
  campaign: CampaignBaseRecord;
  daysActive: number;
  totals: {
    impressions: number;
    clicks: number;
    conversions: number;
    spend: number;
    roas: number;
  };
}

const DEMO_CAMPAIGN_SPECS: SeedCampaignSpec[] = [
  {
    campaign: {
      id: 'cmp-01',
      name: 'Holiday Search — High Intent',
      platform: 'Google Ads',
      objective: 'Sales',
      status: 'Active',
      budget: 18000,
    },
    daysActive: 14,
    totals: {
      impressions: 780000,
      clicks: 31240,
      conversions: 1290,
      spend: 15420,
      roas: 5.1,
    },
  },
  {
    campaign: {
      id: 'cmp-02',
      name: 'Q4 Product Retargeting',
      platform: 'Meta Ads',
      objective: 'Sales',
      status: 'Active',
      budget: 12000,
    },
    daysActive: 14,
    totals: {
      impressions: 710000,
      clicks: 24180,
      conversions: 945,
      spend: 10850,
      roas: 4.6,
    },
  },
  {
    campaign: {
      id: 'cmp-03',
      name: 'Enterprise Lead Generation',
      platform: 'LinkedIn Ads',
      objective: 'Leads',
      status: 'Active',
      budget: 10500,
    },
    daysActive: 14,
    totals: {
      impressions: 395000,
      clicks: 11890,
      conversions: 412,
      spend: 8740,
      roas: 3.4,
    },
  },
  {
    campaign: {
      id: 'cmp-04',
      name: 'Winter Brand Awareness Video',
      platform: 'YouTube Ads',
      objective: 'Brand Awareness',
      status: 'Paused',
      budget: 8000,
    },
    daysActive: 10,
    totals: {
      impressions: 580000,
      clicks: 14650,
      conversions: 286,
      spend: 5310,
      roas: 2.5,
    },
  },
  {
    campaign: {
      id: 'cmp-05',
      name: 'Black Friday Flash Promotion',
      platform: 'Google Ads',
      objective: 'Sales',
      status: 'Completed',
      budget: 6000,
    },
    daysActive: 7,
    totals: {
      impressions: 245000,
      clicks: 9420,
      conversions: 398,
      spend: 5980,
      roas: 4.9,
    },
  },
  {
    campaign: {
      id: 'cmp-06',
      name: 'Lookalike Prospecting — US',
      platform: 'Meta Ads',
      objective: 'Traffic',
      status: 'Paused',
      budget: 4500,
    },
    daysActive: 10,
    totals: {
      impressions: 130000,
      clicks: 3240,
      conversions: 87,
      spend: 1950,
      roas: 2.8,
    },
  },
];

const DAILY_WEIGHTS = [
  0.058, 0.064, 0.062, 0.069, 0.075, 0.072, 0.066, 0.071, 0.074, 0.078, 0.076,
  0.082, 0.074, 0.079,
];

function getRecentUtcDates(count: number, endDate = new Date()): string[] {
  const endUtcMs = Date.UTC(
    endDate.getUTCFullYear(),
    endDate.getUTCMonth(),
    endDate.getUTCDate(),
  );
  const dates: string[] = [];

  for (let offset = count - 1; offset >= 0; offset -= 1) {
    const d = new Date(endUtcMs - offset * 86_400_000);
    dates.push(d.toISOString().slice(0, 10));
  }

  return dates;
}

function distributeInteger(total: number, weights: readonly number[]): number[] {
  const sumWeights = weights.reduce((acc, w) => acc + w, 0);
  const shares = weights.map((w) => Math.floor((total * w) / sumWeights));
  const allocated = shares.reduce((acc, v) => acc + v, 0);
  let remainder = total - allocated;

  for (let i = 0; remainder > 0; i = (i + 1) % shares.length) {
    shares[i] += 1;
    remainder -= 1;
  }

  return shares;
}

function distributeMoney(total: number, weights: readonly number[]): number[] {
  const totalCents = Math.round(total * 100);
  const centShares = distributeInteger(totalCents, weights);
  return centShares.map((cents) => cents / 100);
}

export function buildDemoSeedData(referenceDate = new Date()): {
  campaigns: CampaignBaseRecord[];
  dailyMetrics: DailyPerformanceRecord[];
} {
  const recent14Dates = getRecentUtcDates(14, referenceDate);
  const campaigns: CampaignBaseRecord[] = [];
  const dailyMetrics: DailyPerformanceRecord[] = [];

  for (const spec of DEMO_CAMPAIGN_SPECS) {
    campaigns.push({ ...spec.campaign });

    const dates = recent14Dates.slice(
      recent14Dates.length - spec.daysActive,
    );
    const weights = DAILY_WEIGHTS.slice(0, spec.daysActive);

    const impressions = distributeInteger(spec.totals.impressions, weights);
    const clicks = distributeInteger(spec.totals.clicks, weights);
    const conversions = distributeInteger(spec.totals.conversions, weights);
    const spends = distributeMoney(spec.totals.spend, weights);
    const totalRevenue = Math.round(spec.totals.spend * spec.totals.roas * 100) / 100;
    const revenues = distributeMoney(totalRevenue, weights);

    for (let i = 0; i < dates.length; i += 1) {
      const date = dates[i];
      dailyMetrics.push({
        id: `perf-${spec.campaign.id}-${date}`,
        campaignId: spec.campaign.id,
        date,
        impressions: impressions[i],
        clicks: clicks[i],
        conversions: conversions[i],
        spend: spends[i],
        revenue: revenues[i],
      });
    }
  }

  return { campaigns, dailyMetrics };
}
