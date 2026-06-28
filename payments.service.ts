import { prisma } from "@/utils/prisma";
import { AppError } from "@/utils/asyncHandler";
import { riskEngine } from "@/modules/risk-engine/risk.service";
import { Decimal } from "@prisma/client/runtime/library";

export const paymentsService = {
  async list(filters: { pharmacyId?: string; dateFrom?: string; dateTo?: string }) {
    return prisma.payment.findMany({
      where: {
        pharmacyId: filters.pharmacyId,
        ...(filters.dateFrom || filters.dateTo
          ? {
              paymentDate: {
                gte: filters.dateFrom ? new Date(filters.dateFrom) : undefined,
                lte: filters.dateTo ? new Date(filters.dateTo) : undefined,
              },
            }
          : {}),
      },
      orderBy: { paymentDate: "desc" },
      include: { pharmacy: { select: { id: true, name: true } } },
    });
  },

  async create(data: {
    pharmacyId: string;
    invoiceId?: string;
    amount: number;
    paymentDate: string;
    method: "CASH" | "UPI" | "CHEQUE" | "BANK_TRANSFER" | "OTHER";
    referenceNo?: string;
    notes?: string;
    collectedById?: string;
  }) {
    const pharmacy = await prisma.pharmacy.findUnique({ where: { id: data.pharmacyId } });
    if (!pharmacy) throw new AppError("Pharmacy not found", 404);

    const result = await prisma.$transaction(async (tx) => {
      const payment = await tx.payment.create({
        data: {
          pharmacyId: data.pharmacyId,
          invoiceId: data.invoiceId,
          amount: data.amount,
          paymentDate: new Date(data.paymentDate),
          method: data.method,
          referenceNo: data.referenceNo,
          notes: data.notes,
          collectedById: data.collectedById,
        },
      });

      // If tied to a specific invoice, update that invoice's paid amount/status
      if (data.invoiceId) {
        const invoice = await tx.invoice.findUnique({ where: { id: data.invoiceId } });
        if (!invoice) throw new AppError("Invoice not found", 404);

        const newAmountPaid = new Decimal(invoice.amountPaid).plus(data.amount);
        const newStatus = newAmountPaid.greaterThanOrEqualTo(invoice.amount)
          ? "PAID"
          : "PARTIALLY_PAID";

        await tx.invoice.update({
          where: { id: data.invoiceId },
          data: { amountPaid: newAmountPaid, status: newStatus },
        });
      }

      // Any pending promise for this pharmacy around this payment is marked kept
      // (simplified heuristic — a real system might match by amount/date proximity)
      await tx.paymentPromise.updateMany({
        where: { pharmacyId: data.pharmacyId, status: "PENDING" },
        data: { status: "KEPT" },
      });

      return payment;
    });

    await riskEngine.recomputeForPharmacy(data.pharmacyId);
    return result;
  },
};
