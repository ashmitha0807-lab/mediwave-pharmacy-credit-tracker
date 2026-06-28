import { NextFunction, Request, Response } from "express";
import { AppError } from "@/utils/asyncHandler";

export const notFoundHandler = (req: Request, res: Response) => {
  res.status(404).json({ error: `Route not found: ${req.method} ${req.originalUrl}` });
};

export const errorHandler = (
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
) => {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({ error: err.message });
  }

  // eslint-disable-next-line no-console
  console.error("[unhandled error]", err);
  return res.status(500).json({ error: "Something went wrong on our end." });
};
