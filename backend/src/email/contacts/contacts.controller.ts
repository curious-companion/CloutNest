import { Request, Response } from "express";
import * as service from "./contacts.service";

/**
 * Create single contact
 */
export async function createContact(req: Request, res: Response) {
  try {
    const userId = req.userId;
    const contact = await service.createContact(userId, req.body);
    res.json(contact);
  } catch (e: any) {
    res.status(400).json({ error: e.message });
  }
}



export async function listContactsPaginated(req: Request, res: Response) {
  try {
    const userId = req.userId

    const page = Math.max(parseInt(req.query.page as string) || 1, 1);
    const limit = Math.min(
      parseInt(req.query.limit as string) || 50,
      200
    );

    const result = await service.listContactsPaginated(
      userId,
      page,
      limit
    );
    
    res.json(result);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
}

/**
 * Import contacts (CSV / bulk)
 */
export async function importContacts(req: Request, res: Response) {
  try {
    const userId = req.userId;
    
    if (!req.file) {
      return res.status(400).json({ error: "CSV file is required" });
    }

    const result = await service.importContactsFromCSV(userId, req.file.buffer);

    res.json(result);
  } catch (e: any) {
    res.status(400).json({ error: e.message });
  }
}
