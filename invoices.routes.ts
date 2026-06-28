import { Router } from "express";
import { requireAuth } from "@/middleware/auth";
import { requireRole } from "@/middleware/rbac";
import { invoicesController } from "./invoices.controller";

const router = Router();

router.use(requireAuth);

router.get("/", requireRole("SUPER_ADMIN", "MANAGEMENT", "COLLECTION_STAFF"), invoicesController.list);
router.post("/", requireRole("SUPER_ADMIN", "MANAGEMENT", "COLLECTION_STAFF"), invoicesController.create);
router.patch("/:id/void", requireRole("SUPER_ADMIN", "MANAGEMENT"), invoicesController.voidInvoice);

export default router;
