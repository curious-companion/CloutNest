import { prisma } from "../../lib/prisma";

export const campaignRepo = {
  async create(data: {
    userId: string;
    emailAccountId: string;
    name: string;
    scheduledAt?: Date | null;
  }) {
    return prisma.campaign.create({
      data: {
        userId: data.userId,
        emailAccountId: data.emailAccountId,
        name: data.name,
        status: "DRAFT",
        scheduledAt: data.scheduledAt ?? null,
      },
    });
  },

  async addStep(data: {
    campaignId: string;
    stepOrder: number;
    subject: string;
    body: string;
    delayHours: number;
    trackOpens?: boolean;
    trackClicks?: boolean;
  }) {
    return prisma.campaignStep.create({
      data: {
        campaignId: data.campaignId,
        stepOrder: data.stepOrder,
        subject: data.subject,
        body: data.body,
        delayHours: data.delayHours,
        trackOpens: data.trackOpens ?? true,
        trackClicks: data.trackClicks ?? true,
      },
    });
  },

  async addRecipients(campaignId: string, contactIds: string[]) {
    return prisma.campaignRecipient.createMany({
      data: contactIds.map((contactId) => ({
        campaignId,
        contactId,
        state: "PENDING",
        nextEligibleAt: new Date(), // start immediately
      })),
      skipDuplicates: true,
    });
  },

  async setStatus(campaignId: string, status: "DRAFT" | "ACTIVE" | "PAUSED" | "COMPLETED") {
    return prisma.campaign.update({
      where: { id: campaignId },
      data: { status },
    });
  },

  async findById(id: string, userId: string) {
    return prisma.campaign.findFirst({
      where: { id, userId },
      include: {
        steps: { orderBy: { stepOrder: "asc" } },
        stats: true,
        _count: { select: { recipients: true } },
      },
    });
  },

  async listByUser(userId: string) {
    return prisma.campaign.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      include: {
        stats: true,
        _count: { select: { recipients: true, steps: true } },
      },
    });
  },

  async deleteStep(stepId: string, userId: string) {
    // Verify ownership via campaign
    const step = await prisma.campaignStep.findFirst({
      where: { id: stepId, campaign: { userId } },
    });
    if (!step) return null;
    return prisma.campaignStep.delete({ where: { id: stepId } });
  },

  async ownsOrThrow(campaignId: string, userId: string) {
    const campaign = await prisma.campaign.findFirst({
      where: { id: campaignId, userId },
    });
    if (!campaign) throw new Error("Campaign not found");
    return campaign;
  },
};
