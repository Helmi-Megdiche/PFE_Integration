import { Router, Response } from 'express';
import Joi from 'joi';
import {
  AuthenticatedRequest,
  requireParentRole,
  verifyToken,
} from '../middleware/auth';
import { BridgeError } from '../errors/bridgeError';
import {
  exchangeGrowsafeToken,
  linkGrowsafeChild,
} from '../services/bridgeService';
import { logger } from '../utils/logger';

const router = Router();

const exchangeSchema = Joi.object({
  growsafeToken: Joi.string().trim().min(10).required(),
});

const linkChildSchema = Joi.object({
  growsafeChildIdenf: Joi.number().integer().positive().required(),
  growsafeToken: Joi.string().trim().min(10).optional(),
});

router.get('/health', (_req, res) => {
  res.json({ status: 'ok' });
});

router.post('/exchange', async (req, res: Response) => {
  const { error, value } = exchangeSchema.validate(req.body);
  if (error) {
    res.status(400).json({ error: error.message });
    return;
  }

  try {
    const result = await exchangeGrowsafeToken(value.growsafeToken);
    res.json({
      pfeToken: result.pfeToken,
      pfeUserId: result.pfeUserId,
      pfeChildId: result.pfeChildId ?? null,
      role: result.role,
      expiresIn: result.expiresIn,
    });
  } catch (err) {
    if (err instanceof BridgeError) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    logger.error('Bridge exchange failed', {
      err: err instanceof Error ? err.message : String(err),
    });
    res.status(500).json({ error: 'Bridge exchange failed' });
  }
});

router.post(
  '/link-child',
  verifyToken,
  requireParentRole,
  async (req: AuthenticatedRequest, res: Response) => {
    const { error, value } = linkChildSchema.validate(req.body);
    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }

    try {
      const result = await linkGrowsafeChild(
        req.user!.sub,
        value.growsafeChildIdenf,
        value.growsafeToken,
      );
      res.json({
        pfeChildId: result.pfeChildId,
        displayName: result.displayName,
      });
    } catch (err) {
      if (err instanceof BridgeError) {
        res.status(err.statusCode).json({ error: err.message });
        return;
      }
      logger.error('Bridge link-child failed', {
        err: err instanceof Error ? err.message : String(err),
      });
      res.status(500).json({ error: 'Bridge link-child failed' });
    }
  },
);

export default router;
