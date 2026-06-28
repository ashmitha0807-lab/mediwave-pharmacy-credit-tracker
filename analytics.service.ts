import { prisma } from "@/utils/prisma";
import { Decimal } from "@prisma/client/runtime/library";

const startOfToday = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
};

const monthsAgo = (n: number) => {
  const d = new Date();
  d.setMonth(d.getMonth() - n);
  d.setDate(1);
  d.setHours(0, 0, 0, 0);
  return d;
};

export const analyticsService = {
  async dashboardSummary() {
    const [openInvoices, todayPayments, riskScores] = await Promise.all([
      prisma.invoice.findMany({ where: { status: { in: ["OPEN", "PARTIALLY_PAID"] } } }),
      prisma.payment.aggregate({
        _sum: { amount: true },
        where: { paymentDate: { gte: startOfToday() } },
      }),
      prisma.riskScore.findMany({ include: { pharmacy: { select: { id: true, name: true, city: true } } } }),
    ]);

    const totalOutstanding = openInvoices.reduce(
      (sum, inv) => sum.plus(new Decimal(inv.amount).minus(inv.amountPaid)),
      new Decimal(0)
    );

    const topRisk = riskScores
      .sort((a, b) => a.score - b.score)
      .slice(0, 10)
      .map((r) => ({
        pharmacyId: r.pharmacyId,
        name: r.pharmacy.name,
        city: r.pharmacy.city,
        score: r.score,
        band: r.band,
        outstanding: r.outstandingAmount,
        overdueDays: r.overdueDays,
      }));

    const highRiskCount = riskScores.filter((r) => r.band === "HIGH_RISK").length;
    const needsFollowUpCount = riskScores.filter((r) => r.band === "HIGH_RISK" || r.band === "ATTENTION_REQUIRED").length;

    // Compare this month's collections vs last month for the trend insight
    const [thisMonthSum, lastMonthSum] = await Promise.all([
      prisma.payment.aggregate({ _sum: { amount: true }, where: { paymentDate: { gte: monthsAgo(0) } } }),
      prisma.payment.aggregate({
        _sum: { amount: true },
        where: { paymentDate: { gte: monthsAgo(1), lt: monthsAgo(0) } },
      }),
    ]);

    const thisMonth = Number(thisMonthSum._sum.amount ?? 0);
    const lastMonth = Number(lastMonthSum._sum.amount ?? 0);
    const pctChange = lastMonth > 0 ? Math.round(((thisMonth - lastMonth) / lastMonth) * 100) : 0;

    const insights: string[] = [];
    if (needsFollowUpCount > 0) {
      insights.push(`${needsFollowUpCount} pharmac${needsFollowUpCount === 1 ? "y" : "ies"} require immediate follow-up.`);
    }
    if (lastMonth > 0) {
      insights.push(
        pctChange >= 0
          ? `Collections improved by ${pctChange}% compared to last month.`
          : `Collections dropped by ${Math.abs(pctChange)}% compared to last month — review high-risk accounts.`
      );
    }
    if (highRiskCount > 0) {
      insights.push(`${highRiskCount} pharmac${highRiskCount === 1 ? "y" : "ies"} currently in the High Risk band.`);
    }

    return {
      totalOutstanding,
      todaysCollections: todayPayments._sum.amount ?? 0,
      collectionTrendPctVsLastMonth: pctChange,
      topRiskPharmacies: topRisk,
      insights,
      riskDistribution: {
        trustedPartner: riskScores.filter((r) => r.band === "TRUSTED_PARTNER").length,
        moderateRisk: riskScores.filter((r) => r.band === "MODERATE_RISK").length,
        attentionRequired: riskScores.filter((r) => r.band === "ATTENTION_REQUIRED").length,
        highRisk: highRiskCount,
      },
    };
  },

  async monthlyCollectionTrend(months = 6) {
    const since = monthsAgo(months - 1);
    const payments = await prisma.payment.findMany({
      where: { paymentDate: { gte: since } },
      select: { amount: true, paymentDate: true },
    });

    const buckets = new Map<string, Decimal>();
    for (let i = months - 1; i >= 0; i--) {
      const d = monthsAgo(i);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      buckets.set(key, new Decimal(0));
    }

    for (const p of payments) {
      const key = `${p.paymentDate.getFullYear()}-${String(p.paymentDate.getMonth() + 1).padStart(2, "0")}`;
      if (buckets.has(key)) {
        buckets.set(key, buckets.get(key)!.plus(p.amount));
      }
    }

    return Array.from(buckets.entries()).map(([month, total]) => ({ month, total: total.toNumber() }));
  },

  async creditUtilizationByPharmacy() {
    const pharmacies = await prisma.pharmacy.findMany({
      include: { riskScore: true },
      where: { status: "ACTIVE" },
    });

    return pharmacies
      .map((p) => {
        const outstanding = Number(p.riskScore?.outstandingAmount ?? 0);
        const limit = Number(p.creditLimit);
        return {
          pharmacyId: p.id,
          name: p.name,
          outstanding,
          creditLimit: limit,
          utilizationPct: limit > 0 ? Math.round((outstanding / limit) * 100) : 0,
        };
      })
      .sort((a, b) => b.utilizationPct - a.utilizationPct);
  },
};
