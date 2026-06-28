import { Request, Response } from "express";
import { z } from "zod";
import { asyncHandler } from "@/utils/asyncHandler";
import { paymentsService } from "./payments.service";
import { recordAudit } from "@/middleware/audit";

const createSchema = z.object({
  pharmacyId: z.string().uuid(),
  invoiceId: z.string().uuid().optional(),
  amount: z.number().positive(),
  paymentDate: z.string(),
  method: z.enum(["CASH", "UPI", "CHEQUE", "BANK_TRANSFER", "OTHER"]),
  referenceNo: z.string().optional(),
  notes: z.string().optional(),
});

export const paymentsController = {
  list: asyncHandler(async (req: Request, res: Response) => {
    const { pharmacyId, dateFrom, dateTo } = req.query;
    const payments = await paymentsService.list({
      pharmacyId: pharmacyId as string,
      dateFrom: dateFrom as string,
      dateTo: dateTo as string,
    });
    res.json({ payments });
  }),

  create: asyncHandler(async (req: Request, res: Response) => {
    const data = createSchema.parse(req.body);
    const payment = await paymentsService.create({ ...data, collectedById: req.user?.id });
    await recordAudit({
      userId: req.user?.id,
      entityType: "PAYMENT",
      entityId: payment.id,
      action: "CREATE",
      diff: data,
    });
    res.status(201).json({ payment });
  }),
};
