import { Router, Response } from "express";
import { requireBackendAuth, AuthedRequest } from "../../core/middlewares/auth.middleware";
import { generateEmailCopy } from "../ai/copyGenerator";
import { apiLimiter } from "../../core/middlewares/rateLimiter";

const router = Router();

router.use(requireBackendAuth);

/**
 * POST /api/email/ai/generate
 * Body: { goal, tone, audienceDescription, senderName, productOrService, variants? }
 * Returns: { subjectLines: string[], emailBody: string }
 */
router.post("/generate", apiLimiter, async (req: AuthedRequest, res: Response) => {
  const { goal, tone, audienceDescription, senderName, productOrService, variants } = req.body;

  if (!goal || !tone || !audienceDescription || !senderName || !productOrService) {
    return res.status(400).json({
      error: "Required fields: goal, tone, audienceDescription, senderName, productOrService",
    });
  }

  try {
    const result = await generateEmailCopy({
      goal,
      tone,
      audienceDescription,
      senderName,
      productOrService,
      variants: variants ?? 3,
    });
    return res.json(result);
  } catch (err: any) {
    console.error("[AI Copy] Error:", err.message);
    return res.status(500).json({ error: "Failed to generate copy. Please try again." });
  }
});

export default router;
