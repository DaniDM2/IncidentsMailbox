import type { Response } from "express";
import type { Role } from "../../domain/entities/User.js";
import {
  ConflictError,
  NotFoundError,
  ValidationError,
} from "../../domain/errors.js";
import { UserService } from "../../domain/services/UserService.js";
import type { AuthenticatedRequest } from "../middleware/authMiddleware.js";

const ROLES: readonly Role[] = [
  "CITIZEN",
  "TECHNICIAN",
  "TECH_LEAD",
  "ADMIN",
];

function parseRole(value: unknown): Role | undefined {
  if (typeof value !== "string") return undefined;
  return ROLES.includes(value as Role) ? (value as Role) : undefined;
}

export class UserController {
  constructor(private readonly userService: UserService) {}

  async list(_req: AuthenticatedRequest, res: Response): Promise<void> {
    const users = await this.userService.list();
    res.status(200).json(users);
  }

  async create(req: AuthenticatedRequest, res: Response): Promise<void> {
    const email =
      typeof req.body?.email === "string" ? req.body.email : undefined;
    const password =
      typeof req.body?.password === "string" ? req.body.password : undefined;
    const name = typeof req.body?.name === "string" ? req.body.name : undefined;
    const role = parseRole(req.body?.role);

    if (!email || !password || !name || !role) {
      res
        .status(400)
        .json({ error: "Email, name, password and role are required" });
      return;
    }

    try {
      const user = await this.userService.create({
        email,
        password,
        name,
        role,
      });
      res.status(201).json(user);
    } catch (error) {
      this.handleError(error, res);
    }
  }

  async update(req: AuthenticatedRequest, res: Response): Promise<void> {
    const id = typeof req.params.id === "string" ? req.params.id : "";
    if (!id) {
      res.status(400).json({ error: "User id is required" });
      return;
    }

    const data: {
      email?: string;
      password?: string;
      name?: string;
      role?: Role;
    } = {};

    if (typeof req.body?.email === "string") data.email = req.body.email;
    if (typeof req.body?.password === "string") data.password = req.body.password;
    if (typeof req.body?.name === "string") data.name = req.body.name;
    if (req.body?.role !== undefined) {
      const role = parseRole(req.body.role);
      if (!role) {
        res.status(400).json({ error: "Invalid role" });
        return;
      }
      data.role = role;
    }

    try {
      const user = await this.userService.update(id, data);
      res.status(200).json(user);
    } catch (error) {
      this.handleError(error, res);
    }
  }

  async remove(req: AuthenticatedRequest, res: Response): Promise<void> {
    if (!req.auth) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const id = typeof req.params.id === "string" ? req.params.id : "";
    if (!id) {
      res.status(400).json({ error: "User id is required" });
      return;
    }

    try {
      await this.userService.delete(req.auth.userId, id);
      res.status(204).send();
    } catch (error) {
      this.handleError(error, res);
    }
  }

  private handleError(error: unknown, res: Response): void {
    if (error instanceof ValidationError) {
      res.status(400).json({ error: error.message });
      return;
    }
    if (error instanceof NotFoundError) {
      res.status(404).json({ error: error.message });
      return;
    }
    if (error instanceof ConflictError) {
      res.status(409).json({ error: error.message });
      return;
    }
    throw error;
  }
}
