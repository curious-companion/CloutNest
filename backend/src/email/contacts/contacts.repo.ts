import { prisma } from "../../lib/prisma";

interface CreateManyContactsInput {
  userId: string;
  name: string;
  email: string;
  attributes: Record<string, any>;
}

export interface CreateContactInput {
  userId: string;
  name: string;
  email: string;
  attributes?: Record<string, any>;
}

export function createContact(input: CreateContactInput) {
  const {
    userId,
    name,
    email,
    attributes = {},
  } = input;

  return prisma.contact.create({
    data: {
      userId,
      name: name.trim(),
      email: email.trim().toLowerCase(),
      attributes,
    },
  });
}


export function createManyContacts(
  contacts: CreateManyContactsInput[]
) {
  if (!contacts.length) return { count: 0 };

  return prisma.contact.createMany({
    data: contacts,
    skipDuplicates: true,
  });
}

export function findContactsPaginated(
  userId: string,
  skip: number,
  take: number
) {
  return Promise.all([
    prisma.contact.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      skip,
      take,
    }),

    prisma.contact.count({
      where: { userId },
    }),
  ]);
}
