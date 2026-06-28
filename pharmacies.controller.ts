import { Request, Response } from "express";
import { z } from "zod";
import { asyncHandler } from "@/utils/asyncHandler";
import { pharmaciesService } from "./pharmacies.service";
import { recordAudit } from "@/middleware/audit";

const createSchema = z.object({
  name: z.string().min(2),
  ownerName: z.string().optional(),
  phone: z.string().optional(),
  whatsappNumber: z.string().optional(),
  email: z.string().email().optional(),
  address: z.string().optional(),
  city: z.string().optional(),
  gstin: z.string().optional(),
  drugLicenseNo: z.string().optional(),
  creditLimit: z.number().nonnegative().optional(),
  paymentTermsDays: z.number().int().positive().optional(),
  assignedStaffId: z.string().uuid().optional(),
});

export const pharmaciesController = {
  list: asyncHandler(async (req: Request, res: Response) => {
    const { search, status, riskBand, assignedStaffId } = req.query;
    const pharmacies = await pharmaciesService.list({
      search: search as string,
      status: status as string,
      riskBand: riskBand as string,
      assignedStaffId: assignedStaffId as string,
    });
    res.json({ pharmacies });
  }),

  getById: asyncHandler(async (req: Request, res: Response) => {
    const pharmacy = await pharmaciesService.getById(req.params.id);
    res.json({ pharmacy });
  }),

  create: asyncHandler(async (req: Request, res: Response) => {
    const data = createSchema.parse(req.body);
    const pharmacy = await pharmaciesService.create(data);
    await recordAudit({
      userId: req.user?.id,
      entityType: "PHARMACY",
      entityId: pharmacy.id,
      action: "CREATE",
      diff: data,
    });
    res.status(201).json({ pharmacy });
  }),

  update: asyncHandler(async (req: Request, res: Response) => {
    const pharmacy = await pharmaciesService.update(req.params.id, req.body);
    await recordAudit({
      userId: req.user?.id,
      entityType: "PHARMACY",
      entityId: pharmacy.id,
      action: "UPDATE",
      diff: req.body,
    });
    res.json({ pharmacy });
  }),

  setStatus: asyncHandler(async (req: Request, res: Response) => {
    const { status } = z
      .object({ status: z.enum(["ACTIVE", "BLOCKED", "ONBOARDING"]) })
      .parse(req.body);
    const pharmacy = await pharmaciesService.setStatus(req.params.id, status);
    await recordAudit({
      userId: req.user?.id,
      entityType: "PHARMACY",
      entityId: pharmacy.id,
      action: "UPDATE",
      diff: { status },
    });
    res.json({ pharmacy });
  }),
};
