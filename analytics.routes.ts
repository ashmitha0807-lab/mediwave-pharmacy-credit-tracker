import { Request, Response } from "express";
import { Router } from "express";
import { asyncHandler } from "@/utils/asyncHandler";
import { analyticsService } from "./analytics.service";
import { requireAuth } from "@/middleware/auth";
import { requireRole } from "@/middleware/rbac";

const analyticsController = {
  dashboard: asyncHandler(async (_req: Request, res: Response) => {
    const summary = await analyticsService.dashboardSummary();
    res.json(summary);
  }),

  collectionTrend: asyncHandler(async (req: Request, res: Response) => {
    const months = req.query.months ? Number(req.query.months) : 6;
    const trend = await analyticsService.monthlyCollectionTrend(months);
    res.json({ trend });
  }),

  creditUtilization: asyncHandler(async (_req: Request, res: Response) => {
    const data = await analyticsService.creditUtilizationByPharmacy();
    res.json({ data });
  }),
};

const router = Router();
router.use(requireAuth, requireRole("SUPER_ADMIN", "MANAGEMENT", "COLLECTION_STAFF"));

router.get("/dashboard", analyticsController.dashboard);
router.get("/collection-trend", analyticsController.collectionTrend);
router.get("/credit-utilization", analyticsController.creditUtilization);

export default router;
