import type { Request, Response, NextFunction } from "express";
import {
  canManageUsers,
  hasElevatedPrivileges,
  type PublicUser,
} from "../../domain/entities/User.js";
import type { TokenService } from "../../domain/services/TokenService.js";

export const AUTH_COOKIE = "mailbox_token";

export type AuthenticatedRequest = Request & {
  auth?: { userId: string; role: PublicUser["role"] };
};

export function createAuthMiddleware(tokens: TokenService) {
  return (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): void => {
    const token = req.cookies?.[AUTH_COOKIE] as string | undefined;
    if (!token) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    try {
      const payload = tokens.verify(token);
      req.auth = { userId: payload.sub, role: payload.role };
      next();
    } catch {
      res.status(401).json({ error: "Unauthorized" });
    }
  };
}

export function requireAdmin(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): void {
  if (!req.auth) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  if (!canManageUsers(req.auth.role)) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }
  next();
}

export function requireElevated(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): void {
  if (!req.auth) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  if (!hasElevatedPrivileges(req.auth.role)) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }
  next();
}
