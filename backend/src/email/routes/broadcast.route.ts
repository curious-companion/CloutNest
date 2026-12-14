import { Router } from "express";
import { requireBackendAuth } from "../../core/middlewares/auth.middleware";
import { broadcastController } from "../broadcast/broadcast.controller";
import { broadcastLimiter } from "../../core/middlewares/rateLimiter";

const router = Router();

router.use(requireBackendAuth);

/** POST /api/email/broadcasts — create & queue a broadcast */
router.post("/", broadcastLimiter, broadcastController.create);

/** GET /api/email/broadcasts — list user's broadcasts */
router.get("/", broadcastController.list);

/** GET /api/email/broadcasts/:id/stats — open/click/send stats */
router.get("/:id/stats", broadcastController.stats);

export default router;
