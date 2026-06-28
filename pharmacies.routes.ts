import { Router } from "express";
import { requireAuth } from "@/middleware/auth";
import { requireRole, scopeToOwnPharmacy } from "@/middleware/rbac";
import { pharmaciesController } from "./pharmacies.controller";

const router = Router();

router.use(requireAuth);

// All authenticated roles can list/view (customer scoping enforced below)
router.get("/", requireRole("SUPER_ADMIN", "MANAGEMENT", "COLLECTION_STAFF"), pharmaciesController.list);
router.get("/:pharmacyId", scopeToOwnPharmacy, pharmaciesController.getById);

// Only admins/management create, edit, or change status of a pharmacy account
router.post("/", requireRole("SUPER_ADMIN", "MANAGEMENT"), pharmaciesController.create);
router.patch("/:id", requireRole("SUPER_ADMIN", "MANAGEMENT"), pharmaciesController.update);
router.patch("/:id/status", requireRole("SUPER_ADMIN", "MANAGEMENT"), pharmaciesController.setStatus);

export default router;
