import cron from "node-cron";
import { riskEngine } from "@/modules/risk-engine/risk.service";
import { analyticsService } from "@/modules/analytics/analytics.service";
import { prisma } from "@/utils/prisma";

/**
 * Registers all scheduled jobs. Call once from server.ts on boot.
 * Times are in server-local time — adjust if deploying across timezones.
 */
export const registerCronJobs = () => {
  // 1:00 AM daily — mark broken promises, then recompute every pharmacy's risk score
  cron.schedule("0 1 * * *", async () => {
    console.log("[cron] running nightly risk recompute");
    const broken = await riskEngine.markOverduePromisesBroken();
    const count = await riskEngine.recomputeAll();
    console.log(`[cron] marked ${broken} promises broken, recomputed ${count} pharmacy risk scores`);
  });

  // 8:00 AM daily — build a daily summary notification for management/admin users
  cron.schedule("0 8 * * *", async () => {
    console.log("[cron] building daily collection summary");
    const summary = await analyticsService.dashboardSummary();

    const recipients = await prisma.user.findMany({
      where: { role: { in: ["SUPER_ADMIN", "MANAGEMENT"] }, isActive: true },
    });

    const body = [
      `Total outstanding: ₹${summary.totalOutstanding}`,
      `Today's collections so far: ₹${summary.todaysCollections}`,
      ...summary.insights,
    ].join("\n");

    for (const user of recipients) {
      await prisma.notification.create({
        data: {
          userId: user.id,
          channel: "IN_APP",
          title: "Daily Collection Summary",
          body,
        },
      });
      // TODO (Phase 6): also dispatch via the email NotificationProvider here
    }
    console.log(`[cron] daily summary queued for ${recipients.length} recipients`);
  });
};
