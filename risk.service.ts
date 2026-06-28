import { prisma } from "@/utils/prisma";
import { Decimal } from "@prisma/client/runtime/library";
import { RiskBand } from "@prisma/client";

const MS_PER_DAY = 1000 * 60 * 60 * 24;

const bandForScore = (score: number): RiskBand => {
  if (score >= 90) return "TRUSTED_PARTNER";
  if (score >= 70) return "MODERATE_RISK";
  if (score >= 40) return "ATTENTION_REQUIRED";
  return "HIGH_RISK";
};

export const riskEngine = {
  /**
   * Recomputes and persists the risk score for a single pharmacy.
   * Call this after any invoice/payment/promise/escalation change for that pharmacy.
   */
  async recomputeForPharmacy(pharmacyId: string) {
    const pharmacy = await prisma.pharmacy.findUnique({ where: { id: pharmacyId } });
    if (!pharmacy) return null;

    const openInvoices = await prisma.invoice.findMany({
      where: { pharmacyId, status: { in: ["OPEN", "PARTIALLY_PAID"] } },
    });

    const today = new Date();
    const outstanding = openInvoices.reduce(
      (sum, inv) => sum.plus(new Decimal(inv.amount).minus(inv.amountPaid)),
      new Decimal(0)
    );

    // Overdue days = how late the single most overdue open invoice is (0 if none overdue)
    const overdueDaysList = openInvoices
      .map((inv) => Math.floor((today.getTime() - inv.dueDate.getTime()) / MS_PER_DAY))
      .filter((days) => days > 0);
    const maxOverdueDays = overdueDaysList.length ? Math.max(...overdueDaysList) : 0;

    const brokenPromisesCount = await prisma.paymentPromise.count({
      where: { pharmacyId, status: "BROKEN" },
    });

    const openEscalations = await prisma.escalation.findMany({
      where: { pharmacyId, status: "OPEN" },
      orderBy: { level: "desc" },
      take: 1,
    });
    const highestEscalationLevel = openEscalations[0]?.level ?? 0;

    // Consecutive on-time payments (kept promises) as a simple positive signal
    const keptPromisesCount = await prisma.paymentPromise.count({
      where: { pharmacyId, status: "KEPT" },
    });

    // --- Apply the documented formula ---
    const overduePenalty = Math.min(40, maxOverdueDays * 0.8); // ~50 overdue days = full 40pt hit
    const creditLimit = new Decimal(pharmacy.creditLimit);
    const utilizationRatio = creditLimit.greaterThan(0)
      ? outstanding.dividedBy(creditLimit).toNumber()
      : 0;
    const utilizationPenalty = utilizationRatio > 0.8 ? Math.min(25, (utilizationRatio - 0.8) * 125) : 0;
    const brokenPromisePenalty = Math.min(20, brokenPromisesCount * 7);
    const escalationPenalty = Math.min(15, highestEscalationLevel * 4);
    const onTimeBonus = Math.min(10, keptPromisesCount * 2);

    let score = 100 - overduePenalty - utilizationPenalty - brokenPromisePenalty - escalationPenalty + onTimeBonus;
    score = Math.max(0, Math.min(100, Math.round(score)));

    const band = bandForScore(score);

    await prisma.riskScore.upsert({
      where: { pharmacyId },
      update: {
        score,
        band,
        outstandingAmount: outstanding,
        overdueDays: maxOverdueDays,
        brokenPromisesCount,
        computedAt: new Date(),
      },
      create: {
        pharmacyId,
        score,
        band,
        outstandingAmount: outstanding,
        overdueDays: maxOverdueDays,
        brokenPromisesCount,
      },
    });

    return { score, band, outstanding, maxOverdueDays };
  },

  /** Recomputes risk scores for every pharmacy — used by the nightly cron job. */
  async recomputeAll() {
    const pharmacies = await prisma.pharmacy.findMany({ select: { id: true } });
    for (const p of pharmacies) {
      await this.recomputeForPharmacy(p.id);
    }
    return pharmacies.length;
  },

  /** Marks any pending promise whose date has passed as BROKEN — feeds the next score recompute. */
  async markOverduePromisesBroken() {
    const today = new Date();
    const overduePromises = await prisma.paymentPromise.findMany({
      where: { status: "PENDING", promisedDate: { lt: today } },
    });

    for (const promise of overduePromises) {
      await prisma.paymentPromise.update({
        where: { id: promise.id },
        data: { status: "BROKEN" },
      });
    }
    return overduePromises.length;
  },
};
