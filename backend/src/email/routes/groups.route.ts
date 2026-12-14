import { Router } from "express";
import { groupsController } from "../groups/groups.controller";
import { requireBackendAuth } from "../../core/middlewares/auth.middleware";

const router = Router();

router.use(requireBackendAuth);

router.post("/", groupsController.create);
router.get("/", groupsController.list);
router.get("/preview-dynamic", groupsController.previewDynamic);
router.get("/:id", groupsController.get);
router.put("/:id", groupsController.update);
router.delete("/:id", groupsController.delete);
router.post("/:id/contacts", groupsController.addContacts);
router.delete("/:id/contacts/:contactId", groupsController.removeContact);
router.get("/:id/preview", groupsController.preview);

export default router;
