import { Router, Request, Response } from "express";
import { prisma } from "../../lib/prisma";

const router = Router();

/**
 * POST /api/email/sns
 * AWS SNS sends JSON with Content-Type: text/plain, so we parse the raw body.
 * Must be subscribed via SNS → HTTP endpoint in your AWS console.
 * Handles: Subscription confirmation, Bounce, Complaint notifications.
 */
router.post("/", async (req: Request, res: Response) => {
  try {
    const messageType = req.headers["x-amz-sns-message-type"] as string;

    // SNS sends Content-Type: text/plain; parse manually if needed
    const body = typeof req.body === "string" ? JSON.parse(req.body) : req.body;

    // Step 1: Confirm SNS subscription automatically
    if (messageType === "SubscriptionConfirmation") {
      const confirmUrl = body.SubscribeURL;
      if (confirmUrl) {
        await fetch(confirmUrl); // GET the URL to confirm
        console.log("[SNS] Subscription confirmed");
      }
      return res.sendStatus(200);
    }

    if (messageType !== "Notification") return res.sendStatus(200);

    const notification = typeof body.Message === "string"
      ? JSON.parse(body.Message)
      : body.Message;

    const notifType: string = notification.notificationType;

    if (notifType === "Bounce") {
      await handleBounce(notification);
    } else if (notifType === "Complaint") {
      await handleComplaint(notification);
    }

    return res.sendStatus(200);
  } catch (err) {
    console.error("[SNS] Error processing notification:", err);
    return res.sendStatus(200); // Always 200 to prevent SNS retries
  }
});

async function handleBounce(notification: any) {
  const bounce = notification.bounce;
  const source: string = notification.mail?.source ?? "";
  const bouncedRecipients: { emailAddress: string }[] = bounce.bouncedRecipients ?? [];

  for (const r of bouncedRecipients) {
    const email = r.emailAddress.toLowerCase();

    // Add to suppression list
    await prisma.suppression.upsert({
      where: { senderEmail_recipientEmail: { senderEmail: source, recipientEmail: email } },
      create: { senderEmail: source, recipientEmail: email, source: "BOUNCE" },
      update: {},
    });

    // Mark contact as BOUNCED if it's a permanent/hard bounce
    if (bounce.bounceType === "Permanent") {
      await prisma.contact.updateMany({
        where: { email },
        data: { status: "BOUNCED" },
      });
    }

    // Update daily bounce count for the sending account
    const account = await prisma.emailAccount.findFirst({
      where: { fromEmail: source },
    });
    if (account) {
      const today = new Date();
      today.setUTCHours(0, 0, 0, 0);
      await prisma.emailAccountDailyUsage.upsert({
        where: { emailAccountId_date: { emailAccountId: account.id, date: today } },
        create: { emailAccountId: account.id, date: today, bounceCount: 1 },
        update: { bounceCount: { increment: 1 } },
      });
    }
  }

  console.log(`[SNS] Bounce processed: ${bouncedRecipients.length} recipient(s)`);
}

async function handleComplaint(notification: any) {
  const complaint = notification.complaint;
  const source: string = notification.mail?.source ?? "";
  const complainedRecipients: { emailAddress: string }[] = complaint.complainedRecipients ?? [];

  for (const r of complainedRecipients) {
    const email = r.emailAddress.toLowerCase();

    await prisma.suppression.upsert({
      where: { senderEmail_recipientEmail: { senderEmail: source, recipientEmail: email } },
      create: { senderEmail: source, recipientEmail: email, source: "COMPLAINT" },
      update: {},
    });

    await prisma.contact.updateMany({
      where: { email },
      data: { status: "COMPLAINED" },
    });
  }

  console.log(`[SNS] Complaint processed: ${complainedRecipients.length} recipient(s)`);
}

export default router;
