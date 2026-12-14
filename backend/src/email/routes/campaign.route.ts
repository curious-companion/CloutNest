import { Router } from "express";
import { requireBackendAuth } from "../../core/middlewares/auth.middleware";
import { campaignController } from "../campaign/campaign.controller";

const router = Router();

router.use(requireBackendAuth);

/** POST /api/email/campaigns — create campaign with steps + recipients */
router.post("/", campaignController.create);

/** GET /api/email/campaigns — list all user campaigns */
router.get("/", campaignController.list);

/** GET /api/email/campaigns/:id — get single campaign with steps + stats */
router.get("/:id", campaignController.get);

/** GET /api/email/campaigns/:id/status — get campaign status with recipient errors */
router.get("/:id/status", campaignController.getStatus);

/** POST /api/email/campaigns/:id/activate — start sending */
router.post("/:id/activate", campaignController.activate);

/** POST /api/email/campaigns/:id/pause — pause sending */
router.post("/:id/pause", campaignController.pause);

/** POST /api/email/campaigns/:id/steps — add a step to an existing campaign */
router.post("/:id/steps", campaignController.addStep);

/** POST /api/email/campaigns/:id/recipients — add contacts to campaign */
router.post("/:id/recipients", campaignController.addRecipients);

export default router;
