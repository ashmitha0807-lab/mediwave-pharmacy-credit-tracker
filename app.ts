import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import rateLimit from "express-rate-limit";

import authRoutes from "@/modules/auth/auth.routes";
import pharmaciesRoutes from "@/modules/pharmacies/pharmacies.routes";
import invoicesRoutes from "@/modules/invoices/invoices.routes";
import paymentsRoutes from "@/modules/payments/payments.routes";
import analyticsRoutes from "@/modules/analytics/analytics.routes";
import notificationsRoutes from "@/modules/notifications/notifications.routes";

import { errorHandler, notFoundHandler } from "@/middleware/errorHandler";

export const createApp = () => {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: process.env.CLIENT_ORIGIN || "http://localhost:5173",
      credentials: true,
    })
  );
  app.use(express.json());
  app.use(cookieParser());

  // Generic API rate limit — protects login and write endpoints from abuse
  app.use(
    "/api",
    rateLimit({ windowMs: 15 * 60 * 1000, max: 300, standardHeaders: true })
  );

  app.get("/health", (_req, res) => res.json({ status: "ok" }));

  app.use("/api/auth", authRoutes);
  app.use("/api/pharmacies", pharmaciesRoutes);
  app.use("/api/invoices", invoicesRoutes);
  app.use("/api/payments", paymentsRoutes);
  app.use("/api/analytics", analyticsRoutes);
  app.use("/api/notifications", notificationsRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
};
