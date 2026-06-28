import { Request, Response } from "express";
import { z } from "zod";
import { asyncHandler, AppError } from "@/utils/asyncHandler";
import { authService } from "./auth.service";
import { prisma } from "@/utils/prisma";

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});

const REFRESH_COOKIE = "mediwave_refresh";

export const authController = {
  login: asyncHandler(async (req: Request, res: Response) => {
    const { email, password } = loginSchema.parse(req.body);
    const { accessToken, refreshToken, user } = await authService.login(email, password);

    res.cookie(REFRESH_COOKIE, refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    });

    res.json({ accessToken, user });
  }),

  refresh: asyncHandler(async (req: Request, res: Response) => {
    const token = req.cookies?.[REFRESH_COOKIE];
    if (!token) throw new AppError("No refresh token provided", 401);

    const { accessToken } = await authService.refresh(token);
    res.json({ accessToken });
  }),

  logout: asyncHandler(async (_req: Request, res: Response) => {
    res.clearCookie(REFRESH_COOKIE);
    res.json({ success: true });
  }),

  me: asyncHandler(async (req: Request, res: Response) => {
    if (!req.user) throw new AppError("Not authenticated", 401);

    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: {
        id: true,
        fullName: true,
        email: true,
        role: true,
        pharmacyId: true,
        territory: true,
        settings: true,
      },
    });

    res.json({ user });
  }),
};
