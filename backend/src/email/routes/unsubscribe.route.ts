import { Router, Request, Response } from "express";
import { prisma } from "../../lib/prisma";

const router = Router();

/**
 * GET /api/email/unsubscribe/:token
 * One-click unsubscribe — marks the contact as UNSUBSCRIBED and adds to suppression list.
 */
router.get("/:token", async (req: Request, res: Response) => {
  const { token } = req.params;

  try {
    const contact = await prisma.contact.findUnique({
      where: { unsubscribeToken: token },
    });

    if (!contact) {
      return res.status(404).send("Invalid unsubscribe link.");
    }

    if (contact.status === "UNSUBSCRIBED") {
      return res.send("You are already unsubscribed.");
    }

    await prisma.contact.update({
      where: { id: contact.id },
      data: { status: "UNSUBSCRIBED" },
    });

    // Add to global suppression (no specific sender needed for unsubscribes)
    await prisma.suppression.upsert({
      where: {
        senderEmail_recipientEmail: {
          senderEmail: "*",
          recipientEmail: contact.email,
        },
      },
      create: { senderEmail: "*", recipientEmail: contact.email, source: "LINK" },
      update: {},
    });

    return res.send(`
      <html>
        <body style="font-family:sans-serif;text-align:center;padding:60px">
          <h2>You've been unsubscribed</h2>
          <p>You won't receive any more emails from us.</p>
        </body>
      </html>
    `);
  } catch (err) {
    console.error("[Unsubscribe] Error:", err);
    return res.status(500).send("Something went wrong. Please try again.");
  }
});

export default router;
