import { NextFunction, Request, Response } from "express";
import { UserRole } from "@prisma/client";
import { AppError } from "@/utils/asyncHandler";

/**
 * Usage: router.post('/pharmacies', requireAuth, requireRole('SUPER_ADMIN', 'MANAGEMENT'), handler)
 * Always pair with requireAuth — this assumes req.user is already populated.
 */
export const requireRole = (...allowed: UserRole[]) =>
  (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) {
      throw new AppError("Authentication required", 401);
    }
    if (!allowed.includes(req.user.role)) {
      throw new AppError("You do not have permission to perform this action", 403);
    }
    next();
  };

/**
 * Restricts a PHARMACY_CUSTOMER user to only their own pharmacy's data.
 * Other roles pass through untouched. Apply on routes that accept :pharmacyId.
 */
export const scopeToOwnPharmacy = (req: Request, _res: Response, next: NextFunction) => {
  if (req.user?.role === "PHARMACY_CUSTOMER") {
    const requestedId = req.params.pharmacyId;
    if (requestedId && requestedId !== req.user.pharmacyId) {
      throw new AppError("You can only access your own pharmacy's data", 403);
    }
  }
  next();
};
