import { Response } from "express";
import { AuthedRequest } from "../../core/middlewares/auth.middleware";
import { broadcastService } from "./broadcast.service";
import { broadcastRepo } from "./broadcast.repo";

export const broadcastController = {
  async create(req: AuthedRequest, res: Response) {
    const { emailAccountId, name, subject, body, contactIds, scheduledAt } = req.body;

    if (!emailAccountId || !name || !subject || !body || !contactIds?.length) {
      return res.status(400).json({ error: "Missing required fields" });
    }

    try {
      const broadcast = await broadcastService.createAndQueue({
        userId: req.userId!,
        emailAccountId,
        name,
        subject,
        body,
        contactIds,
        scheduledAt,
      });
      return res.status(201).json({ broadcast });
    } catch (err: any) {
      return res.status(400).json({ error: err.message });
    }
  },

  async list(req: AuthedRequest, res: Response) {
    try {
      const broadcasts = await broadcastRepo.listByUser(req.userId!);
      return res.json({ broadcasts });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  },

  async stats(req: AuthedRequest, res: Response) {
    try {
      const stats = await broadcastRepo.getStats(req.params.id);
      return res.json(stats);
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  },
};
