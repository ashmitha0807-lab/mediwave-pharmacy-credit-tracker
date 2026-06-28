import { Request, Response } from "express";
import { z } from "zod";
import { asyncHandler } from "@/utils/asyncHandler";
import { invoicesService } from "./invoices.service";
import { recordAudit } from "@/middleware/audit";

const createSchema = z.object({
  pharmacyId: z.string().uuid(),
  invoiceNumber: z.string().min(1),
  invoiceDate: z.string(), // ISO date
  dueDate: z.string(),
  amount: z.number().positive(),
});

export const invoicesController = {
  list: asyncHandler(async (req: Request, res: Response) => {
    const { pharmacyId, status, dateFrom, dateTo } = req.query;
    const invoices = await invoicesService.list({
      pharmacyId: pharmacyId as string,
      status: status as string,
      dateFrom: dateFrom as string,
      dateTo: dateTo as string,
    });
    res.json({ invoices });
  }),

  create: asyncHandler(async (req: Request, res: Response) => {
    const data = createSchema.parse(req.body);
    const invoice = await invoicesService.create({ ...data, createdById: req.user?.id });
    await recordAudit({
      userId: req.user?.id,
      entityType: "INVOICE",
      entityId: invoice.id,
      action: "CREATE",
      diff: data,
    });
    res.status(201).json({ invoice });
  }),

  voidInvoice: asyncHandler(async (req: Request, res: Response) => {
    const { reason } = z.object({ reason: z.string().min(3) }).parse(req.body);
    const invoice = await invoicesService.voidInvoice(req.params.id, reason);
    await recordAudit({
      userId: req.user?.id,
      entityType: "INVOICE",
      entityId: invoice.id,
      action: "VOID",
      diff: { reason },
    });
    res.json({ invoice });
  }),
};
