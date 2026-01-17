import { Request, Response, NextFunction } from "express";
import jwt, { JwtPayload } from "jsonwebtoken";

export interface AuthedRequest extends Request {
    userId?: string;
    email?: string;
    name?: string;
}

export function requireBackendAuth(
    req: AuthedRequest,
    res: Response,
    next: NextFunction
) {
    const token = req.cookies?.backend_session;

    if (!token) {
        return res.status(401).json({ error: "Unauthorized request" });
    }

    try {
        const payload = jwt.verify(
            token,
            process.env.BACKEND_JWT_SECRET!
        ) as { userId: string };

        req.userId = payload.userId;
        return next();
    } catch (err) {
        console.error("Backend session verify error:", err);
        return res.status(401).json({ error: "Invalid session" });
    }
}