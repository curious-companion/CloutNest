import { Worker, Job } from "bullmq";
import { redis } from "../../../lib/redis";
import { prisma } from "../../../lib/prisma";
import { campaignQueue } from "../../../core/queue/email.queue";
import { sendEmail } from "../../services/sendEmail.service";
import { injectTracking } from "../../services/tracking.service";

const BACKEND_URL = process.env.BACKEND_URL ?? "http://localhost:4000";

export const campaignWorker = new Worker(
  "campaignQueue",
  async (job: Job) => {
    console.log(`[Campaign] Worker handler called for job ${job.id} - starting to process recipients`);
    const now = new Date();

    // Find all recipients that are due for their next email
    const dueRecipients = await prisma.campaignRecipient.findMany({
      where: {
        state: "PENDING",
        nextEligibleAt: { lte: now },
        campaign: { status: "ACTIVE" },
      },
      include: {
        campaign: { include: { emailAccount: true, steps: { orderBy: { stepOrder: "asc" } } } },
        contact: true,
      },
      take: 100,
    });

    console.log(`[Campaign] Found ${dueRecipients.length} due recipients to process`);

    for (const recipient of dueRecipients) {
      const { campaign, contact } = recipient;
      const { emailAccount, steps } = campaign;

      if (!steps.length) continue;

      // Find which step to send next
      const sentLog = await prisma.campaignStepLog.findMany({
        where: { campaignId: campaign.id, contactId: contact.id },
        orderBy: { stepOrder: "asc" },
      });

      const nextStepOrder = sentLog.length + 1;
      const step = steps.find((s) => s.stepOrder === nextStepOrder);

      if (!step) {
        // All steps sent — mark recipient as SENT
        await prisma.campaignRecipient.update({
          where: { id: recipient.id },
          data: { state: "SENT", lastSentAt: now },
        });
        continue;
      }

      // Skip suppressed contacts
      const suppressed = await prisma.suppression.findFirst({
        where: { senderEmail: emailAccount.fromEmail, recipientEmail: contact.email },
      });
      if (suppressed || contact.status !== "ACTIVE") {
        await prisma.campaignRecipient.update({
          where: { id: recipient.id },
          data: { state: "STOPPED", stoppedAt: now },
        });
        continue;
      }

      const provider = emailAccount.provider === "GMAIL" ? "GMAIL" : "SES";
      const unsubscribeUrl = contact.unsubscribeToken
        ? `${BACKEND_URL}/api/email/unsubscribe/${contact.unsubscribeToken}`
        : undefined;

      const trackedHtml = injectTracking({
        html: step.body,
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
          subject: step.subject,
          html: trackedHtml,
          unsubscribeUrl,
        });

        // Log the step
        await prisma.campaignStepLog.create({
          data: { campaignId: campaign.id, contactId: contact.id, stepOrder: step.stepOrder },
        });

        const nextStep = steps.find((s) => s.stepOrder === nextStepOrder + 1);
        const nextEligibleAt = nextStep
          ? new Date(now.getTime() + nextStep.delayHours * 60 * 60 * 1000)
          : null;

        await prisma.campaignRecipient.update({
          where: { id: recipient.id },
          data: {
            lastSentAt: now,
            nextEligibleAt,
            state: nextEligibleAt ? "PENDING" : "SENT",
          },
        });

        // Update campaign stats
        await prisma.campaignStats.upsert({
          where: { campaignId: campaign.id },
          create: { campaignId: campaign.id, sentCount: 1 },
          update: { sentCount: { increment: 1 } },
        });
      } catch (err: any) {
        const errorMessage = err.message ?? "Unknown error";
        console.error(`[Campaign] Failed to send step ${step.stepOrder} to ${contact.email}:`, errorMessage);

        // Store error in database
        await prisma.campaignRecipient.update({
          where: { id: recipient.id },
          data: {
            state: "STOPPED",
            stoppedAt: now,
            errorMessage,
          },
        });
      }

      await new Promise((r) => setTimeout(r, 72)); // respect SES rate limit
    }
  },
  { connection: redis }
);

/** Schedule campaign processor to run every hour */
export async function scheduleCampaignJob() {
  await campaignQueue.add(
    "process-campaigns",
    {},
    {
      repeat: { pattern: "0 * * * *" },
      jobId: "campaign-drip-recurring",
    }
  );
  console.log("[Campaign] Hourly campaign drip job scheduled");
}
