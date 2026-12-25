import type {
  AnalyticsFilters,
  AnalyticsResponse,
  Campaign,
  CampaignInput,
  CampaignListFilters,
  CampaignStatus,
  DailyPerformanceInput,
  DailyPerformanceRecord,
} from '../types/campaign.js';

export type StorageDriverName = 'sqlite' | 'prisma-postgres';

export interface CampaignStore {
  readonly driverName: StorageDriverName;

  listCampaigns(filters?: CampaignListFilters): Promise<Campaign[]>;
  getCampaignById(id: string): Promise<Campaign | null>;
  createCampaign(input: CampaignInput): Promise<Campaign>;
  updateCampaign(id: string, input: CampaignInput): Promise<Campaign | null>;
  updateCampaignStatus(
    id: string,
    status: CampaignStatus,
  ): Promise<Campaign | null>;
  deleteCampaign(id: string): Promise<boolean>;

  listCampaignPerformance(
    campaignId: string,
    range?: { from?: string; to?: string },
  ): Promise<DailyPerformanceRecord[] | null>;
  getPerformanceByDate(
    campaignId: string,
    date: string,
  ): Promise<DailyPerformanceRecord | null>;
  upsertDailyPerformance(
    campaignId: string,
    date: string,
    input: DailyPerformanceInput,
  ): Promise<DailyPerformanceRecord | null>;

  getAnalytics(filters: AnalyticsFilters): Promise<AnalyticsResponse>;
  ping(): Promise<void>;
  close(): Promise<void>;
}
