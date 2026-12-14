import { Router } from "express";
import {
    connectGmailController,
    gmailCallbackController,
    getSenderAvailabilityController,
    listAccountsController,
    deleteAccountController,
    validateAccountController,
} from "./account.controller";
import {
    getWarmupStatusController,
    getWarmupStatsController,
} from "./account.warmup";
import { requireBackendAuth } from "../../core/middlewares/auth.middleware";

const router = Router();

// Gmail OAuth
router.get("/gmail/connect", requireBackendAuth, connectGmailController);
router.get("/gmail/callback", gmailCallbackController);

// Account management
router.get("/available", requireBackendAuth, getSenderAvailabilityController);
router.get("/:id/validate", requireBackendAuth, validateAccountController);
router.get("/", requireBackendAuth, listAccountsController);
router.delete("/:id", requireBackendAuth, deleteAccountController);

// Warmup tracking
router.get("/warmup/status", requireBackendAuth, getWarmupStatusController);
router.get("/warmup/stats", requireBackendAuth, getWarmupStatsController);

export default router;