// src/controllers/user.controller.ts
import { Request, Response } from "express";
import { createClient } from "@supabase/supabase-js";
import jwt from "jsonwebtoken";
import { syncUser } from "../services/auth.service";

const supabaseAdmin = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export async function syncUserController(req: Request, res: Response) {
  try {
    const { accessToken } = req.body;

    if (!accessToken) {
      return res.status(400).json({ error: "Missing access token" });
    }

    const { data, error } = await supabaseAdmin.auth.getUser(accessToken);

    if (error || !data.user) {
      return res.status(401).json({ error: "Invalid Supabase token" });
    }

    const supabaseUser = data.user;

    console.log("Supabase User:", supabaseUser.id, supabaseUser.email);

    const user = await syncUser({ 
      id: supabaseUser.id,
      email: supabaseUser.email!,
      name: (supabaseUser.user_metadata?.full_name as string) || null,
    });

  

    const backendToken = jwt.sign(
      { userId: supabaseUser.id },
      process.env.BACKEND_JWT_SECRET!,
      { expiresIn: "7d" }
    );

    res.cookie("backend_session", backendToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: 7*24*60*60*1000,
    });

    return res.json({ user });
  } catch (err) {
    console.error("Error syncing user:", err);
    return res.status(500).json({ error: "Failed to sync user" });
  }
}
