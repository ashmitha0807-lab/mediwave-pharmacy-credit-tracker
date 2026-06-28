import "dotenv/config";
import { createApp } from "@/app";
import { registerCronJobs } from "@/jobs/scheduledJobs";

const PORT = process.env.PORT ? Number(process.env.PORT) : 4000;

const app = createApp();

app.listen(PORT, () => {
  console.log(`Mediwave Credit API listening on http://localhost:${PORT}`);
  registerCronJobs();
  console.log("Cron jobs registered: nightly risk recompute (1am), daily summary (8am)");
});
