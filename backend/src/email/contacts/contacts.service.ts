import csv from "csv-parser";
import { Readable } from "stream";
import { prisma } from "../../lib/prisma";
import * as repo from "./contacts.repo"

export async function createContact(
  userId: string, 
  payload: {
    name: string;
    email: string;
    attributes?: Record<string, string>;
  })  {
    if (!payload.name || !payload.email) {
        throw new Error("Name and Email are required");
    }

    return repo.createContact({
      userId,
      name: payload.name,
      email: payload.email,
      attributes: payload.attributes,
    });
}

export async function listContactsPaginated(
  userId: string,
  page = 1,
  limit = 20
) {
  const safePage = Math.max(page, 1);
  const safeLimit = Math.min(Math.max(limit, 1), 100);
  const skip = (safePage - 1) * safeLimit;

  const [contacts, total] = await repo.findContactsPaginated(
    userId,
    skip,
    safeLimit
  );

  return {
    data: contacts,
    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages: Math.ceil(total / safeLimit),
      hasNext: skip + contacts.length < total,
      hasPrev: safePage > 1,
    },
  };
}

export async function importContactsFromCSV(
  userId: string,
  buffer: Buffer
) {
  const rows: any[] = [];

  await new Promise<void>((resolve, reject) => {
    Readable.from(buffer)
      .pipe(csv())
      .on("data", (row) => rows.push(row))
      .on("end", resolve)
      .on("error", reject);
  });

  const contacts = rows
    .map((row) => {
      const { name, email, ...rest } = row;

      if (!name && !email) return null;

      return {
        userId,
        name: name.trim(),
        email: email.trim().toLowerCase(),
        attributes: rest,
      };
    })
    .filter(Boolean);

    const result = await repo.createManyContacts(contacts);

    return {
      totalRows: rows.length,
      inserted: result.count,
      skipped: rows.length - result.count,
    };
}