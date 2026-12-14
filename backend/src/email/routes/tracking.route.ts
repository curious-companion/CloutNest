import { Router, Request, Response } from "express";
import { prisma } from "../../lib/prisma";

const router = Router();

// 1×1 transparent GIF
const PIXEL = Buffer.from(
  "R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7",
  "base64"
);

/** GET /api/email/track/open/:recipientId */
router.get("/open/:recipientId", async (req: Request, res: Response) => {
  const { recipientId } = req.params;

  // Fire-and-forget — don't block the pixel response
  prisma.broadcastRecipient
    .updateMany({
      where: { id: recipientId, openedAt: null },
      data: { openedAt: new Date() },
    })
    .catch(() => {});

  res.set({
    "Content-Type": "image/gif",
    "Content-Length": String(PIXEL.length),
    "Cache-Control": "no-store, no-cache, must-revalidate",
    Pragma: "no-cache",
  });
  return res.send(PIXEL);
});

/** GET /api/email/track/click/:recipientId?url=<encoded> */
router.get("/click/:recipientId", async (req: Request, res: Response) => {
  const { recipientId } = req.params;
  const destination = req.query.url as string;

  if (!destination) return res.status(400).send("Missing url");

  prisma.broadcastRecipient
    .updateMany({
      where: { id: recipientId, clickedAt: null },
      data: { clickedAt: new Date() },
    })
    .catch(() => {});

  return res.redirect(302, decodeURIComponent(destination));
});

export default router;
