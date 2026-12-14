import crypto from "crypto";
import { prisma } from "../../lib/prisma";
import { broadcastRepo } from "./broadcast.repo";
import { broadcastQueue } from "../../core/queue/email.queue";

export const broadcastService = {
  async createAndQueue(input: {
    userId: string;
    emailAccountId: string;
    name: string;
    subject: string;
    body: string;
    contactIds: string[];
    scheduledAt?: string | null;
  }) {
    const { userId, emailAccountId, name, subject, body, contactIds, scheduledAt } = input;

    // Verify account belongs to user and is ready to send
    const account = await prisma.emailAccount.findFirst({
      where: { id: emailAccountId, userId, isActive: true, isVerified: true },
    });
    if (!account) throw new Error("Email account not found or not verified");

    // Enforce daily send limit
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);

    const usage = await prisma.emailAccountDailyUsage.findUnique({
      where: { emailAccountId_date: { emailAccountId, date: today } },
    });

    const alreadySent = usage?.sentCount ?? 0;
    const remaining = account.dailyLimit - alreadySent;

    if (remaining <= 0) {
      throw new Error(`Daily send limit of ${account.dailyLimit} reached for this account`);
    }

    const allowedContactIds = contactIds.slice(0, remaining);

    // Filter out suppressed / unsubscribed contacts
    const activeContacts = await prisma.contact.findMany({
      where: {
        id: { in: allowedContactIds },
        userId,
        status: "ACTIVE",
      },
      select: { id: true, email: true, unsubscribeToken: true },
    });

    // Generate unsubscribe tokens for contacts that don't have one
    const needsToken = activeContacts.filter((c) => !c.unsubscribeToken);
    if (needsToken.length) {
      await Promise.all(
        needsToken.map((c) =>
          prisma.contact.update({
            where: { id: c.id },
            data: { unsubscribeToken: crypto.randomBytes(24).toString("hex") },
          })
        )
      );
    }

    const finalContactIds = activeContacts.map((c) => c.id);
    if (!finalContactIds.length) throw new Error("No eligible contacts to send to");

    const broadcast = await broadcastRepo.create({
      userId,
      emailAccountId,
      name,
      subject,
      body,
      contactIds: finalContactIds,
      scheduledAt: scheduledAt ? new Date(scheduledAt) : null,
    });

    const delay = scheduledAt
      ? Math.max(0, new Date(scheduledAt).getTime() - Date.now())
      : 0;

    await broadcastQueue.add(
      "send-broadcast",
      { broadcastId: broadcast.id },
      { delay }
    );

    return broadcast;
  },
};
