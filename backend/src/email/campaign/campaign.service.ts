import { prisma } from "../../lib/prisma";
import { campaignRepo } from "./campaign.repo";

export const campaignService = {
  async create(input: {
    userId: string;
    emailAccountId: string;
    name: string;
    scheduledAt?: string | null;
    steps: { subject: string; body: string; delayHours: number }[];
    contactIds: string[];
  }) {
    const { userId, emailAccountId, name, scheduledAt, steps, contactIds } = input;

    // Validate email account belongs to user and is ready
    const account = await prisma.emailAccount.findFirst({
      where: { id: emailAccountId, userId, isActive: true, isVerified: true },
    });
    if (!account) throw new Error("Email account not found or not verified");

    if (!steps.length) throw new Error("Campaign must have at least one step");

    // Enforce minimum 72-hour gap between steps for email health
    for (let i = 1; i < steps.length; i++) {
      if (steps[i].delayHours < 72) {
        throw new Error(`Step ${i + 1} must have at least 72 hours delay after previous step`);
      }
    }

    const campaign = await campaignRepo.create({
      userId,
      emailAccountId,
      name,
      scheduledAt: scheduledAt ? new Date(scheduledAt) : null,
    });

    // Add steps in order
    for (let i = 0; i < steps.length; i++) {
      await campaignRepo.addStep({
        campaignId: campaign.id,
        stepOrder: i + 1,
        subject: steps[i].subject,
        body: steps[i].body,
        delayHours: i === 0 ? 0 : steps[i].delayHours,
      });
    }

    // Filter contacts to only ACTIVE ones
    const activeContacts = await prisma.contact.findMany({
      where: { id: { in: contactIds }, userId, status: "ACTIVE" },
      select: { id: true },
    });

    if (activeContacts.length) {
      await campaignRepo.addRecipients(campaign.id, activeContacts.map((c) => c.id));
    }

    // Initialise stats row
    await prisma.campaignStats.create({
      data: { campaignId: campaign.id },
    });

    return prisma.campaign.findUnique({
      where: { id: campaign.id },
      include: { steps: { orderBy: { stepOrder: "asc" } }, stats: true },
    });
  },
};
