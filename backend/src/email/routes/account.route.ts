import { Router } from "express";
import {
    connectGmailController,
    gmailCallbackController
} from "./../account/account.controller";
import { requireBackendAuth } from "../../core/middlewares/auth.middleware";

const router = Router();

router.get("/gmail/connect", requireBackendAuth, connectGmailController);
router.get("/gmail/callback", gmailCallbackController);

export default router;