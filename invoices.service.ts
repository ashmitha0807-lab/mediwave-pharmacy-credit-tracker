import { prisma } from "@/utils/prisma";
import { AppError } from "@/utils/asyncHandler";
import { riskEngine } from "@/modules/risk-engine/risk.service";

export const invoicesService = {
  async list(filters: { pharmacyId?: string; status?: string; dateFrom?: string; dateTo?: string }) {
    return prisma.invoice.findMany({
      where: {
        pharmacyId: filters.pharmacyId,
        status: filters.status as never,
        ...(filters.dateFrom || filters.dateTo
          ? {
              invoiceDate: {
                gte: filters.dateFrom ? new Date(filters.dateFrom) : undefined,
                lte: filters.dateTo ? new Date(filters.dateTo) : undefined,
              },
            }
          : {}),
      },
      orderBy: { dueDate: "desc" },
      include: { pharmacy: { select: { id: true, name: true } } },
    });
  },

  async create(data: {
    pharmacyId: string;
    invoiceNumber: string;
    invoiceDate: string;
    dueDate: string;
    amount: number;
    createdById?: string;
  }) {
    const pharmacy = await prisma.pharmacy.findUnique({ where: { id: data.pharmacyId } });
    if (!pharmacy) throw new AppError("Pharmacy not found", 404);

    const invoice = await prisma.invoice.create({
      data: {
        pharmacyId: data.pharmacyId,
        invoiceNumber: data.invoiceNumber,
        invoiceDate: new Date(data.invoiceDate),
        dueDate: new Date(data.dueDate),
        amount: data.amount,
        createdById: data.createdById,
      },
    });

    // Outstanding balance just changed — recompute this pharmacy's risk score immediately
    await riskEngine.recomputeForPharmacy(data.pharmacyId);

    return invoice;
  },

  async voidInvoice(id: string, reason: string) {
    const invoice = await prisma.invoice.findUnique({ where: { id } });
    if (!invoice) throw new AppError("Invoice not found", 404);

    const updated = await prisma.invoice.update({
      where: { id },
      data: { status: "VOID", voidReason: reason },
    });

    await riskEngine.recomputeForPharmacy(invoice.pharmacyId);
    return updated;
  },
};
