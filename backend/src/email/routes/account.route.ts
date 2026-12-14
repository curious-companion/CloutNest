import { Router } from "express";
import {
    connectGmailController,
    gmailCallbackController
} from "./../account/account.controller";
import { requireBackendAuth } from "../../core/middlewares/auth.middleware";
import { gmailConnect } from "../integration/gmail/gmail.client";

const router = Router();

// Debug endpoint - shows the exact auth URL that will be generated
router.get("/gmail/debug", (req, res) => {
    const testUrl = gmailConnect.getAuthUrl("test-user-id");
    res.json({
        authUrl: testUrl,
        redirectUri: process.env.GMAIL_REDIRECT_URI,
        clientId: process.env.GMAIL_CLIENT_ID
    });
});

router.get("/gmail/connect", requireBackendAuth, connectGmailController);
router.get("/gmail/callback", gmailCallbackController);

export default router;