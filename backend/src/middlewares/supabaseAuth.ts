import { Request, Response, NextFunction } from "express";
import jwt from 'jsonwebtoken';

export interface AuthedRequest extends Request {
    userId?: string;
    email?: string;
    name?: string | null;
}

export async function requireAuth(
    req: AuthedRequest,
    res: Response,
    next: NextFunction,
) {
    try {
        const authHeader = req.headers.authorization;

        if (!authHeader?.startsWith('Bearer ')) {
            return res.status(401).json({ error: 'No auth token' });
        }

        const token = authHeader.slice('Bearer '.length).trim();

        const payload: any = jwt.verify(token, process.env.SUPABASE_JWT_TOKEN);

        req.userId = payload.sub;
        req.email = payload.email;
        req.name = payload.user_metadata?.fullName ?? null;

        next();
    } catch(err) {
        console.error('Auth error:', err);
        return res.status(401).json({ error: 'Invalid token' });
    }
}

