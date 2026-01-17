import { prisma } from "../../lib/prisma";

export async function createCampaign(data: {
    userId: string;
    name: string;
    subject: string;
    body: string;
    senderType: string;
    contactIds: string[];
    trackOpens: boolean;
    trackReads: boolean;
    status: "INACTIVE" | "ACTIVE";
}) {
    return prisma.campaign.create({
        data: {
            userId: data.userId,
            name: data.name,
            subject: data.subject,
            body: data.body,
            senderType: data.senderType,
            contactIds: data.contactIds,
            trackOpen: data.trackOpens,
            trackReads: data.trackReads,
            status: data.status,
        },
    });
}