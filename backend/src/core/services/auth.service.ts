import { prisma } from "../../lib/prisma";

interface SyncUserInput {
    id: string;
    email: string;
    name: string | null;
}

export async function syncUser ({ id, email, name }: SyncUserInput) {
    const user = await prisma.user.upsert({
        where: { id },
        update: {
            email,
            name: name ?? undefined,
        },
        create: {
            id,
            email,
            name: name ?? undefined
        },
    });

    console.log("User upserted successfully", user.id);

    return user;
}