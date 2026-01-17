import type { Multer } from "multer";

declare global {
  namespace Express {
    interface Request {
      userId?: string;
      email?: string;
      name?: string;
      file?: Multer.File;
    }
  }
}

export {};
