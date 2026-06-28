import { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { AppError } from "@/utils/asyncHandler";
import { AuthUser } from "@/types/express";

export const requireAuth = (req: Request, _res: Response, next: NextFunction) => {
  const header = req.headers.authorization;
  const token = header?.startsWith("Bearer ") ? header.slice(7) : undefined;

  if (!token) {
    throw new AppError("Authentication required", 401);
  }

  try {
    const payload = jwt.verify(
      token,
      process.env.JWT_ACCESS_SECRET as string
    ) as AuthUser;

    req.user = {
      id: payload.id,
      role: payload.role,
      pharmacyId: payload.pharmacyId ?? null,
    };
    next();
  } catch {
    throw new AppError("Invalid or expired token", 401);
  }
};
