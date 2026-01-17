// src/middlewares/auth.ts
import { Request, Response, NextFunction } from "express";
import jwt, { JwtPayload } from "jsonwebtoken";

export interface AuthedRequest extends Request {
  userId?: string;
  email?: string;
  name?: string;
}

export function requireAuth(
  req: AuthedRequest,
  res: Response,
  next: NextFunction
) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res
      .status(401)
      .json({ error: "Unauthorized: Bearer token missing" });
  }

  const token = authHeader.substring("Bearer ".length).trim();

  try {
    const decoded = jwt.verify(
      token,
      process.env.SUPABASE_JWT_SECRET as string
    ) as JwtPayload & {
      sub: string;
      email?: string;
      user_metadata?: {
        full_name?: string;
        name?: string;
      };
    };

    // Attach values from JWT to request
    req.userId = decoded.sub;
    req.email = decoded.email;
    req.name =
      decoded.user_metadata?.full_name ??
      decoded.user_metadata?.name ??
      undefined;

    return next();
  } catch (err) {
    console.error("JWT verify error:", err);
    return res.status(401).json({ error: "Unauthorized: invalid token" });
  }
}
