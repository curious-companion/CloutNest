import { Router } from "express";
import { verifyInstagramWebhook, instagramWebhook } from "../webhooks/instagram";

const router = Router();

router.get("/webhook", verifyInstagramWebhook);

router.post("/webhook", instagramWebhook);

export default router;