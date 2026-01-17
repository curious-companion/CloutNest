// src/routes/webhooks.route.ts
import { Router, Request, Response } from "express";
import { processInstagramWebhook } from "../services/instagramwebhook.service";

const router = Router();

const META_VERIFY_TOKEN = process.env.META_VERIFY_TOKEN!;

/**
 * GET /webhooks/instagram
 * Verification endpoint for Meta Webhooks
 */
router.get("/", (req: Request, res: Response) => {
  const mode = req.query["hub.mode"];
  const token = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];

  if (mode === "subscribe" && token === META_VERIFY_TOKEN) {
    console.log("✅ Webhook verified with Meta");
    return res.status(200).send(challenge);
  } else {
    console.log("❌ Webhook verification failed");
    return res.sendStatus(403);
  }
});

/**
 * POST /webhooks/instagram
 * Receives comment events from Meta
 */
router.post("/", async (req: Request, res: Response) => {
  // Respond fast
  res.sendStatus(200);

  try {
    await processInstagramWebhook(req.body);
  } catch (err) {
    console.error("❌ Error handling IG webhook:", err);
  }
});

export default router;
