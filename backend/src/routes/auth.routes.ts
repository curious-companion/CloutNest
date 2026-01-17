import { Router } from "express";
import { requireAuth } from "../middlewares/auth";
import { syncUserController } from "../controllers/auth.controller";

const router = Router();

router.post("/users/sync", requireAuth, syncUserController);

export default router;
