import { Router } from "express";
import { requireAuth } from "@/middleware/auth";
import { requireRole } from "@/middleware/rbac";
import { paymentsController } from "./payments.controller";

const router = Router();

router.use(requireAuth);

router.get("/", requireRole("SUPER_ADMIN", "MANAGEMENT", "COLLECTION_STAFF"), paymentsController.list);
router.post("/", requireRole("SUPER_ADMIN", "MANAGEMENT", "COLLECTION_STAFF"), paymentsController.create);

export default router;
