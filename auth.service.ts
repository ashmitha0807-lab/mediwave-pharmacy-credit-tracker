import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { prisma } from "@/utils/prisma";
import { AppError } from "@/utils/asyncHandler";
import { UserRole } from "@prisma/client";

interface TokenPayload {
  id: string;
  role: UserRole;
  pharmacyId?: string | null;
}

const signAccessToken = (payload: TokenPayload) =>
  jwt.sign(payload, process.env.JWT_ACCESS_SECRET as string, {
    expiresIn: process.env.JWT_ACCESS_EXPIRES_IN || "15m",
  } as jwt.SignOptions);

const signRefreshToken = (payload: TokenPayload) =>
  jwt.sign(payload, process.env.JWT_REFRESH_SECRET as string, {
    expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || "7d",
  } as jwt.SignOptions);

export const authService = {
  async login(email: string, password: string) {
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !user.isActive) {
      throw new AppError("Invalid email or password", 401);
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      throw new AppError("Invalid email or password", 401);
    }

    const payload: TokenPayload = {
      id: user.id,
      role: user.role,
      pharmacyId: user.pharmacyId,
    };

    return {
      accessToken: signAccessToken(payload),
      refreshToken: signRefreshToken(payload),
      user: {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        role: user.role,
        pharmacyId: user.pharmacyId,
      },
    };
  },

  async refresh(refreshToken: string) {
    let payload: TokenPayload;
    try {
      payload = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET as string) as TokenPayload;
    } catch {
      throw new AppError("Invalid or expired refresh token", 401);
    }

    const user = await prisma.user.findUnique({ where: { id: payload.id } });
    if (!user || !user.isActive) {
      throw new AppError("User no longer active", 401);
    }

    const freshPayload: TokenPayload = {
      id: user.id,
      role: user.role,
      pharmacyId: user.pharmacyId,
    };

    return { accessToken: signAccessToken(freshPayload) };
  },

  async hashPassword(plain: string) {
    return bcrypt.hash(plain, 10);
  },
};
