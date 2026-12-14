import { Router } from "express";
import multer from "multer";

import {
    createContact,
    listContactsPaginated,
    importContacts,
} from "../contacts/contacts.controller";

import { requireBackendAuth } from "../../core/middlewares/auth.middleware";

const router = Router();

const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: 5*1024*1024,
    },
});


router.get("/list", requireBackendAuth, listContactsPaginated);
router.post("/create", requireBackendAuth, createContact);
router.post("/import", requireBackendAuth, upload.single("file"), importContacts);

export default router;