import { Response } from "express";
import { AuthedRequest } from "../../core/middlewares/auth.middleware";
import { campaignService } from "./campaign.service";
import { campaignRepo } from "./campaign.repo";
import { campaignQueue } from "../../core/queue/email.queue";
import { prisma } from "../../lib/prisma";

export const campaignController = {
  async create(req: AuthedRequest, res: Response) {
    const { emailAccountId, name, scheduledAt, steps, contactIds } = req.body;

    if (!emailAccountId || !name || !steps?.length || !contactIds?.length) {
      return res.status(400).json({ error: "Missing required fields" });
    }

    try {
      const campaign = await campaignService.create({
        userId: req.userId!,
        emailAccountId,
        name,
        scheduledAt,
        steps,
        contactIds,
      });
      return res.status(201).json({ campaign });
    } catch (err: any) {
      return res.status(400).json({ error: err.message });
    }
  },

  async list(req: AuthedRequest, res: Response) {
    try {
      const campaigns = await campaignRepo.listByUser(req.userId!);
      return res.json({ campaigns });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  },

  async get(req: AuthedRequest, res: Response) {
    try {
      const campaign = await campaignRepo.findById(req.params.id, req.userId!);
      if (!campaign) return res.status(404).json({ error: "Campaign not found" });
      return res.json({ campaign });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  },

  async getStatus(req: AuthedRequest, res: Response) {
    try {
      const campaign = await campaignRepo.ownsOrThrow(req.params.id, req.userId!);

      // Get campaign stats
      const stats = await campaignRepo.getStats(campaign.id);

      // Get failed recipients with errors
      const failed = await Promise.all([
        // Get recipients that failed with auth errors
        (async () => {
          const recipients = await prisma.campaignRecipient.findMany({
            where: {
              campaignId: campaign.id,
              state: "STOPPED",
              errorMessage: { contains: "authorization" },
            },
            include: { contact: true },
            take: 20,
          });
          return recipients.map((r) => ({
            email: r.contact.email,
            error: r.errorMessage,
            type: "AUTH_ERROR",
          }));
        })(),
        // Get other failures
        (async () => {
          const recipients = await prisma.campaignRecipient.findMany({
            where: {
              campaignId: campaign.id,
              state: "STOPPED",
              errorMessage: { not: { contains: "authorization" } },
            },
            include: { contact: true },
            take: 20,
          });
          return recipients.map((r) => ({
            email: r.contact.email,
            error: r.errorMessage,
            type: "ERROR",
          }));
        })(),
      ]);

      return res.json({
        status: campaign.status,
        stats,
        failedRecipients: failed.flat(),
        authorizationExpired: failed[0].some((f) => f.type === "AUTH_ERROR"),
      });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  },

  async activate(req: AuthedRequest, res: Response) {
    try {
      const campaign = await campaignRepo.ownsOrThrow(req.params.id, req.userId!);
      if (campaign.status === "COMPLETED") {
        return res.status(400).json({ error: "Cannot activate a completed campaign" });
      }
      await campaignRepo.setStatus(campaign.id, "ACTIVE");

      // Queue immediate processing
      console.log(`[Campaign] Adding job for campaign ${campaign.id} to queue`);
      console.log(`[Campaign] Queue ready state:`, (campaignQueue as any).client?.status);

      try {
        const job = await campaignQueue.add(
          "process-campaigns",
          {},
          { priority: 10, delay: 0, removeOnComplete: true }
        );
        console.log(`[Campaign] Job ${job.id} added to queue successfully`);
      } catch (queueErr: any) {
        console.error(`[Campaign] Failed to add job to queue:`, queueErr.message);
        throw queueErr;
      }

      return res.json({ success: true });
    } catch (err: any) {
      console.error(`[Campaign] Error activating campaign:`, err.message);
      return res.status(400).json({ error: err.message });
    }
  },

  async pause(req: AuthedRequest, res: Response) {
    try {
      const campaign = await campaignRepo.ownsOrThrow(req.params.id, req.userId!);
      await campaignRepo.setStatus(campaign.id, "PAUSED");
      return res.json({ success: true });
    } catch (err: any) {
      return res.status(400).json({ error: err.message });
    }
  },

  async addStep(req: AuthedRequest, res: Response) {
    const { subject, body, delayHours } = req.body;
    if (!subject || !body || delayHours === undefined) {
      return res.status(400).json({ error: "Missing subject, body, or delayHours" });
    }
    try {
      const campaign = await campaignRepo.ownsOrThrow(req.params.id, req.userId!);
      if (campaign.status === "ACTIVE") {
        return res.status(400).json({ error: "Pause the campaign before editing steps" });
      }
      // Append after last step
      const { _count } = (await campaignRepo.findById(campaign.id, req.userId!))!;
      const stepOrder = (_count as any).steps + 1;
      const step = await campaignRepo.addStep({ campaignId: campaign.id, stepOrder, subject, body, delayHours });
      return res.status(201).json({ step });
    } catch (err: any) {
      return res.status(400).json({ error: err.message });
    }
  },

  async addRecipients(req: AuthedRequest, res: Response) {
    const { contactIds } = req.body;
    if (!contactIds?.length) return res.status(400).json({ error: "contactIds required" });
    try {
      const campaign = await campaignRepo.ownsOrThrow(req.params.id, req.userId!);
      const result = await campaignRepo.addRecipients(campaign.id, contactIds);
      return res.json({ added: result.count });
    } catch (err: any) {
      return res.status(400).json({ error: err.message });
    }
  },
};
