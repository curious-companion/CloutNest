// src/controllers/user.controller.ts
import { Request, Response } from "express";
import { syncUser } from "../services/auth.service";
import { AuthedRequest } from "../middlewares/auth";

export async function syncUserController(req: AuthedRequest, res: Response) {
  try {
    const userId = req.userId!;
    const email = req.email!;
    const name = req.name || null;

    const user = await syncUser({ id: userId, email, name });

    return res.json({ user });
  } catch (err) {
    console.error("Error syncing user:", err);
    return res.status(500).json({ error: "Failed to sync user" });
  }
}
