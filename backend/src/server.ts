import cors from 'cors';
import dotenv from 'dotenv';
import express, { type Request, type Response } from 'express';
import {
  campaigns,
  createCampaign,
  deleteCampaignById,
  findCampaignById,
  updateCampaignById,
} from './data/campaigns.js';
import { validateCampaignBody } from './utils/campaignValidation.js';

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT) || 3001;
const FRONTEND_ORIGIN = process.env.FRONTEND_ORIGIN || 'http://localhost:5173';

app.use(
  cors({
    origin: FRONTEND_ORIGIN,
  }),
);
app.use(express.json());

app.get('/api/health', (_req: Request, res: Response) => {
  res.status(200).json({
    status: 'ok',
    message: 'AdMetrics backend is running',
  });
});

app.get('/api/campaigns', (_req: Request, res: Response) => {
  res.status(200).json(campaigns);
});

app.post('/api/campaigns', (req: Request, res: Response) => {
  const validation = validateCampaignBody(req.body);

  if (!validation.valid) {
    res.status(400).json({
      error: 'Invalid campaign data',
      errors: validation.errors,
    });
    return;
  }

  const newCampaign = createCampaign(validation.data);
  res.status(201).json(newCampaign);
});

function extractRouteId(param: string | string[] | undefined): string {
  if (Array.isArray(param)) {
    return param[0] ?? '';
  }
  return param ?? '';
}

app.put('/api/campaigns/:id', (req: Request, res: Response) => {
  const campaignId = extractRouteId(req.params.id);

  if (!campaignId || !findCampaignById(campaignId)) {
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

  const updatedCampaign = updateCampaignById(campaignId, validation.data);
  if (!updatedCampaign) {
    res.status(404).json({
      error: `Campaign with ID "${campaignId}" was not found.`,
    });
    return;
  }

  res.status(200).json(updatedCampaign);
});

app.delete('/api/campaigns/:id', (req: Request, res: Response) => {
  const campaignId = extractRouteId(req.params.id);

  if (!campaignId || !deleteCampaignById(campaignId)) {
    res.status(404).json({
      error: `Campaign with ID "${campaignId}" was not found.`,
    });
    return;
  }

  res.status(204).send();
});

app.listen(PORT, () => {
  console.log(`AdMetrics backend listening on http://localhost:${PORT}`);
});
