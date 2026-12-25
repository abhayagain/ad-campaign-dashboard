import cors from 'cors';
import express, {
  type Express,
  type NextFunction,
  type Request,
  type Response,
} from 'express';
import type { CampaignStore } from './db/campaignStore.js';
import {
  isValidUtcDateString,
  validateAnalyticsQuery,
  validateCampaignBody,
  validateCampaignListQuery,
  validateCampaignStatusBody,
  validateDailyPerformanceBody,
  validateDateRangeQuery,
} from './utils/campaignValidation.js';

export interface CreateAppOptions {
  store: CampaignStore;
  frontendOrigin?: string;
}

function extractRouteParam(param: string | string[] | undefined): string {
  if (Array.isArray(param)) {
    return param[0] ?? '';
  }
  return param ?? '';
}

export function createApp(options: CreateAppOptions): Express {
  const { store, frontendOrigin = 'http://localhost:5173' } = options;
  const app = express();

  app.use(
    cors({
      origin: frontendOrigin,
    }),
  );
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', async (_req: Request, res: Response) => {
    try {
      await store.ping();
      res.status(200).json({
        status: 'ok',
        message: 'AdMetrics backend is running',
        storage: store.driverName,
      });
    } catch (error) {
      console.error('Database health check failed:', error);
      res.status(503).json({
        status: 'error',
        message: 'Database health check failed',
        storage: store.driverName,
      });
    }
  });

  app.get('/api/campaigns', async (req: Request, res: Response) => {
    const queryValidation = validateCampaignListQuery(
      req.query as Record<string, unknown>,
    );

    if (!queryValidation.valid) {
      res.status(400).json({
        error: 'Invalid campaign query parameters',
        errors: queryValidation.errors,
      });
      return;
    }

    const list = await store.listCampaigns(queryValidation.data);
    res.status(200).json(list);
  });

  app.get('/api/campaigns/:id', async (req: Request, res: Response) => {
    const campaignId = extractRouteParam(req.params.id);
    const campaign = campaignId
      ? await store.getCampaignById(campaignId)
      : null;

    if (!campaign) {
      res.status(404).json({
        error: `Campaign with ID "${campaignId}" was not found.`,
      });
      return;
    }

    res.status(200).json(campaign);
  });

  app.post('/api/campaigns', async (req: Request, res: Response) => {
    const validation = validateCampaignBody(req.body);

    if (!validation.valid) {
      res.status(400).json({
        error: 'Invalid campaign data',
        errors: validation.errors,
      });
      return;
    }

    const created = await store.createCampaign(validation.data);
    res.status(201).json(created);
  });

  app.put('/api/campaigns/:id', async (req: Request, res: Response) => {
    const campaignId = extractRouteParam(req.params.id);
    const existing = campaignId
      ? await store.getCampaignById(campaignId)
      : null;

    if (!existing) {
      res.status(404).json({
        error: `Campaign with ID "${campaignId}" was not found.`,
      });
      return;
    }

    const validation = validateCampaignBody(req.body);

    if (!validation.valid) {
      res.status(400).json({
        error: 'Invalid campaign data',
        errors: validation.errors,
      });
      return;
    }

    const updated = await store.updateCampaign(campaignId, validation.data);
    if (!updated) {
      res.status(404).json({
        error: `Campaign with ID "${campaignId}" was not found.`,
      });
      return;
    }

    res.status(200).json(updated);
  });

  app.patch(
    '/api/campaigns/:id/status',
    async (req: Request, res: Response) => {
      const campaignId = extractRouteParam(req.params.id);
      const existing = campaignId
        ? await store.getCampaignById(campaignId)
        : null;

      if (!existing) {
        res.status(404).json({
          error: `Campaign with ID "${campaignId}" was not found.`,
        });
        return;
      }

      const validation = validateCampaignStatusBody(req.body);
      if (!validation.valid) {
        res.status(400).json({
          error: 'Invalid status update',
          errors: validation.errors,
        });
        return;
      }

      const updated = await store.updateCampaignStatus(
        campaignId,
        validation.data.status,
      );
      if (!updated) {
        res.status(404).json({
          error: `Campaign with ID "${campaignId}" was not found.`,
        });
        return;
      }

      res.status(200).json(updated);
    },
  );

  app.delete('/api/campaigns/:id', async (req: Request, res: Response) => {
    const campaignId = extractRouteParam(req.params.id);
    const deleted = campaignId ? await store.deleteCampaign(campaignId) : false;

    if (!deleted) {
      res.status(404).json({
        error: `Campaign with ID "${campaignId}" was not found.`,
      });
      return;
    }

    res.status(204).send();
  });

  app.get(
    '/api/campaigns/:id/performance',
    async (req: Request, res: Response) => {
      const campaignId = extractRouteParam(req.params.id);
      const rangeValidation = validateDateRangeQuery(
        req.query as Record<string, unknown>,
      );

      if (!rangeValidation.valid) {
        res.status(400).json({
          error: 'Invalid date range parameters',
          errors: rangeValidation.errors,
        });
        return;
      }

      const rows = campaignId
        ? await store.listCampaignPerformance(campaignId, rangeValidation.data)
        : null;

      if (!rows) {
        res.status(404).json({
          error: `Campaign with ID "${campaignId}" was not found.`,
        });
        return;
      }

      res.status(200).json(rows);
    },
  );

  app.get(
    '/api/campaigns/:id/performance/:date',
    async (req: Request, res: Response) => {
      const campaignId = extractRouteParam(req.params.id);
      const dateParam = extractRouteParam(req.params.date);

      const existing = campaignId
        ? await store.getCampaignById(campaignId)
        : null;

      if (!existing) {
        res.status(404).json({
          code: 'CAMPAIGN_NOT_FOUND',
          error: `Campaign with ID "${campaignId}" was not found.`,
        });
        return;
      }

      if (!isValidUtcDateString(dateParam)) {
        res.status(400).json({
          error: 'Invalid performance date',
          errors: {
            date: 'Date must be a valid UTC calendar date in YYYY-MM-DD format.',
          },
        });
        return;
      }

      const record = await store.getPerformanceByDate(campaignId, dateParam);
      if (!record) {
        res.status(404).json({
          code: 'PERFORMANCE_NOT_FOUND',
          error: `No performance record found for campaign "${campaignId}" on ${dateParam}.`,
        });
        return;
      }

      res.status(200).json(record);
    },
  );

  app.put(
    '/api/campaigns/:id/performance/:date',
    async (req: Request, res: Response) => {
      const campaignId = extractRouteParam(req.params.id);
      const dateParam = extractRouteParam(req.params.date);

      const existing = campaignId
        ? await store.getCampaignById(campaignId)
        : null;

      if (!existing) {
        res.status(404).json({
          error: `Campaign with ID "${campaignId}" was not found.`,
        });
        return;
      }

      if (!isValidUtcDateString(dateParam)) {
        res.status(400).json({
          error: 'Invalid performance date',
          errors: {
            date: 'Date must be a valid UTC calendar date in YYYY-MM-DD format.',
          },
        });
        return;
      }

      const validation = validateDailyPerformanceBody(req.body);
      if (!validation.valid) {
        res.status(400).json({
          error: 'Invalid performance metrics',
          errors: validation.errors,
        });
        return;
      }

      const saved = await store.upsertDailyPerformance(
        campaignId,
        dateParam,
        validation.data,
      );

      if (!saved) {
        res.status(404).json({
          error: `Campaign with ID "${campaignId}" was not found.`,
        });
        return;
      }

      res.status(200).json(saved);
    },
  );

  app.get('/api/analytics', async (req: Request, res: Response) => {
    const queryValidation = validateAnalyticsQuery(
      req.query as Record<string, unknown>,
    );

    if (!queryValidation.valid) {
      res.status(400).json({
        error: 'Invalid analytics query parameters',
        errors: queryValidation.errors,
      });
      return;
    }

    const report = await store.getAnalytics(queryValidation.data);
    res.status(200).json(report);
  });

  app.use(
    (err: unknown, _req: Request, res: Response, _next: NextFunction): void => {
      const status =
        typeof err === 'object' &&
        err !== null &&
        'status' in err &&
        typeof (err as { status?: unknown }).status === 'number'
          ? (err as { status: number }).status
          : undefined;
      const errorType =
        typeof err === 'object' &&
        err !== null &&
        'type' in err &&
        typeof (err as { type?: unknown }).type === 'string'
          ? (err as { type: string }).type
          : undefined;

      if (status === 413 || errorType === 'entity.too.large') {
        res.status(413).json({
          error: 'Request payload is too large.',
        });
        return;
      }

      if (
        (err instanceof SyntaxError && status === 400) ||
        errorType === 'entity.parse.failed'
      ) {
        res.status(400).json({
          error: 'Malformed JSON request body.',
        });
        return;
      }

      console.error('Unhandled API error:', err);
      res.status(500).json({
        error: 'Internal server error.',
      });
    },
  );

  return app;
}
