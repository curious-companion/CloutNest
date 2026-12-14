import { prisma } from "../../lib/prisma";
import { BroadcastStatus } from "@prisma/client";

export const broadcastRepo = {
  async create(data: {
    userId: string;
    emailAccountId: string;
    name: string;
    subject: string;
    body: string;
    contactIds: string[];
    scheduledAt?: Date | null;
  }) {
    return prisma.$transaction(async (tx) => {
      const broadcast = await tx.broadcast.create({
        data: {
          userId: data.userId,
          emailAccountId: data.emailAccountId,
          name: data.name,
          subject: data.subject,
          body: data.body,
          scheduledAt: data.scheduledAt ?? null,
          status: "QUEUED",
          totalRecipients: data.contactIds.length,
        },
      });

      await tx.broadcastRecipient.createMany({
        data: data.contactIds.map((contactId) => ({
          broadcastId: broadcast.id,
          contactId,
          state: "PENDING",
        })),
        skipDuplicates: true,
      });

      return broadcast;
    });
  },

  async findById(id: string) {
    return prisma.broadcast.findUnique({
      where: { id },
      include: { emailAccount: true },
    });
  },

  async getPendingRecipientsBatch(broadcastId: string, take = 50) {
    return prisma.broadcastRecipient.findMany({
      where: { broadcastId, state: "PENDING" },
      include: { contact: true },
      take,
    });
  },

  async markRecipientSent(id: string) {
    return prisma.broadcastRecipient.update({
      where: { id },
      data: { state: "SENT", sentAt: new Date() },
    });
  },

  async markRecipientFailed(id: string, error: string) {
    return prisma.broadcastRecipient.update({
      where: { id },
      data: { state: "FAILED", error },
    });
  },

  async incrementSentCount(broadcastId: string) {
    return prisma.broadcast.update({
      where: { id: broadcastId },
      data: { sentCount: { increment: 1 } },
    });
  },

  async incrementFailedCount(broadcastId: string) {
    return prisma.broadcast.update({
      where: { id: broadcastId },
      data: { failedCount: { increment: 1 } },
    });
  },

  async setStatus(broadcastId: string, status: BroadcastStatus) {
    return prisma.broadcast.update({
      where: { id: broadcastId },
      data: {
        status,
        ...(status === "COMPLETED" ? { sentAt: new Date() } : {}),
      },
    });
  },

  async listByUser(userId: string) {
    return prisma.broadcast.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        subject: true,
        status: true,
        totalRecipients: true,
        sentCount: true,
        failedCount: true,
        scheduledAt: true,
        sentAt: true,
        createdAt: true,
      },
    });
  },

  async getStats(broadcastId: string) {
    const [broadcast, openCount, clickCount] = await Promise.all([
      prisma.broadcast.findUnique({
        where: { id: broadcastId },
        select: { totalRecipients: true, sentCount: true, failedCount: true },
      }),
      prisma.broadcastRecipient.count({
        where: { broadcastId, openedAt: { not: null } },
      }),
      prisma.broadcastRecipient.count({
        where: { broadcastId, clickedAt: { not: null } },
      }),
    ]);
    return { ...broadcast, openCount, clickCount };
  },
};
