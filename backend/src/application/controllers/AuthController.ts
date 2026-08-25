import type { Request, Response } from "express";
import {
  AuthService,
  InvalidCredentialsError,
  UnauthorizedError,
} from "../../domain/services/AuthService.js";
import {
  AUTH_COOKIE,
  type AuthenticatedRequest,
} from "../middleware/authMiddleware.js";

function cookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.COOKIE_SECURE === "true",
    path: "/",
  };
}

export class AuthController {
  constructor(private readonly authService: AuthService) {}

  async login(req: Request, res: Response): Promise<void> {
    const email =
      typeof req.body?.email === "string" ? req.body.email : undefined;
    const password =
      typeof req.body?.password === "string" ? req.body.password : undefined;

    if (!email || !password) {
      res.status(400).json({ error: "Email and password are required" });
      return;
    }

    try {
      const { user, token } = await this.authService.login(email, password);
      res.cookie(AUTH_COOKIE, token, cookieOptions());
      res.status(200).json(user);
    } catch (error) {
      if (error instanceof InvalidCredentialsError) {
        res.status(401).json({ error: "Invalid email or password" });
        return;
      }
      throw error;
    }
  }

  logout(_req: Request, res: Response): void {
    res.clearCookie(AUTH_COOKIE, cookieOptions());
    res.status(204).send();
  }

  async me(req: AuthenticatedRequest, res: Response): Promise<void> {
    if (!req.auth) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    try {
      const user = await this.authService.me(req.auth.userId);
      res.status(200).json(user);
    } catch (error) {
      if (error instanceof UnauthorizedError) {
        res.status(401).json({ error: "Unauthorized" });
        return;
      }
      throw error;
    }
  }
}
