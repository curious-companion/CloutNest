import { Request, Response } from 'express';
import { prisma } from '../../lib/prisma';

export async function createCampaign(req: Request, res: Response) {
    try {
        const usrId = req.userId;
        const {
            name,
            emailAccountId,
            scheduledAt,
            steps,
            contactIds
        } = req.body;

        if (!name || !emailAccountId || !steps || !contactIds?.length) {
            return res.status(400).json({ error: 'Missing required fields' });
        }

        if (steps.minGapHours < 72)
    }
}