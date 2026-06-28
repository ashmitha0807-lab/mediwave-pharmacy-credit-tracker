import { UserRole } from "@prisma/client";

export interface AuthUser {
  id: string;
  role: UserRole;
  pharmacyId?: string | null;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export {};
