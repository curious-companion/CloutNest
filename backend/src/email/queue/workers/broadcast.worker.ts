import { Worker } from "bullmq";
import { redis } from "../../../lib/redis";
import { prisma } from "../../../lib/prisma";
import { broadcastRepo } from "../../broadcast/broadcast.repo";
import { sendEmail } from "../../services/sendEmail.service";
import { injectTracking } from "../../services/tracking.service";

const BACKEND_URL = process.env.BACKEND_URL ?? "http://localhost:4000";
const BATCH_SIZE = 50;

export const broadcastWorker = new Worker(
  "broadcastQueue",
  async (job) => {
    const { broadcastId } = job.data as { broadcastId: string };

    const broadcast = await broadcastRepo.findById(broadcastId);
    if (!broadcast) throw new Error(`Broadcast ${broadcastId} not found`);

    const { emailAccount } = broadcast;
    const provider = emailAccount.provider === "GMAIL" ? "GMAIL" : "SES";

    await broadcastRepo.setStatus(broadcastId, "SENDING");

    // Process in batches to respect rate limits
    while (true) {
      const batch = await broadcastRepo.getPendingRecipientsBatch(broadcastId, BATCH_SIZE);
      if (!batch.length) break;

      for (const recipient of batch) {
        const { contact } = recipient;

        // Skip suppressed contacts (bounce/complaint list)
        const suppressed = await prisma.suppression.findFirst({
          where: { senderEmail: emailAccount.fromEmail, recipientEmail: contact.email },
        });

        if (suppressed || contact.status !== "ACTIVE") {
          await broadcastRepo.markRecipientFailed(recipient.id, "Contact suppressed or inactive");
          await broadcastRepo.incrementFailedCount(broadcastId);
          continue;
        }

        const unsubToken = contact.unsubscribeToken;
        const unsubscribeUrl = unsubToken
          ? `${BACKEND_URL}/api/email/unsubscribe/${unsubToken}`
          : undefined;

        const trackedHtml = injectTracking({
          html: broadcast.body,
          recipientId: recipient.id,
          backendUrl: BACKEND_URL,
        });

        try {
          await sendEmail({
            provider,
            emailAccountId: emailAccount.id,
            from: emailAccount.fromEmail,
            fromName: emailAccount.fromName ?? undefined,
            to: contact.email,
            subject: broadcast.subject,
            html: trackedHtml,
            unsubscribeUrl,
          });

          await broadcastRepo.markRecipientSent(recipient.id);
          await broadcastRepo.incrementSentCount(broadcastId);

          // Rate limiting is now handled inside sendEmail()
        } catch (err: any) {
          await broadcastRepo.markRecipientFailed(recipient.id, err.message ?? "Unknown error");
          await broadcastRepo.incrementFailedCount(broadcastId);
        }

        // Honour SES 14 msg/sec limit: ~72ms between sends
        await new Promise((r) => setTimeout(r, 72));
      }
    }

    await broadcastRepo.setStatus(broadcastId, "COMPLETED");
  },
  { connection: redis }
);

export default broadcastWorker;
