import { Router } from "express";
import {
    connectGmailController,
    gmailCallbackController,
    getSenderAvailabilityController
} from "./account.controller";
import { requireBackendAuth } from "../../core/middlewares/auth.middleware";

const router = Router();

router.get("/gmail/connect", requireBackendAuth, connectGmailController);
router.get("/gmail/callback", gmailCallbackController);
router.get("/available", requireBackendAuth, getSenderAvailabilityController);

export default router;