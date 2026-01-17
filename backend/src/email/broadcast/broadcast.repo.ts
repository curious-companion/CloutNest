import { prisma } from "../../lib/prisma";

interface CreateBroadcastRepoInput {
    userId: string;
    emailAccountId: string;
    name: string;
    subject: string;
    body: string;
    contactIds: string[];
    trackOpen: boolean;
    trackRead: boolean;
    scheduledAt
}

export const createBroadcastRepo = async (input: CreateBroadcastRepoInput) => {
    const {
        userId,
        emailAccountId,
        name,
        subject,
        body,
        contactIds,
        trackOpen,
        trackRead,
        scheduledAt
    } = input;

    return await prisma.$transaction(async (tx) => {
        const broadcast = await tx.broadcast.create({
            data: {
                userId,
                emailAccountId,
                name,
                subject,
                body,
                scheduledAt: scheduledAt ? new Date(scheduledAt) : null,
                status:
            }
        })
    })
}