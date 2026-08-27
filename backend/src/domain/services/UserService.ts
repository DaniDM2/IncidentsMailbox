import {
  toPublicUser,
  type PublicUser,
  type Role,
} from "../entities/User.js";
import type { UserRepository } from "../repositories/UserRepository.js";
import type { PasswordHasher } from "./PasswordHasher.js";

const ROLES: readonly Role[] = ["CITIZEN", "TECHNICIAN", "ADMIN"];

export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ValidationError";
  }
}

export class NotFoundError extends Error {
  constructor(message = "User not found") {
    super(message);
    this.name = "NotFoundError";
  }
}

export class ConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ConflictError";
  }
}

export type CreateUserData = {
  email: string;
  password: string;
  name: string;
  role: Role;
};

export type UpdateUserData = {
  email?: string;
  password?: string;
  name?: string;
  role?: Role;
};

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function assertRole(role: string): asserts role is Role {
  if (!ROLES.includes(role as Role)) {
    throw new ValidationError("Invalid role");
  }
}

export class UserService {
  constructor(
    private readonly users: UserRepository,
    private readonly passwords: PasswordHasher,
  ) {}

  async list(): Promise<PublicUser[]> {
    const users = await this.users.list();
    return users.map(toPublicUser);
  }

  async create(data: CreateUserData): Promise<PublicUser> {
    const email = normalizeEmail(data.email);
    const name = data.name.trim();
    const password = data.password;

    if (!email || !name || !password) {
      throw new ValidationError("Email, name and password are required");
    }
    assertRole(data.role);

    const existing = await this.users.findByEmail(email);
    if (existing) {
      throw new ConflictError("Email already in use");
    }

    const passwordHash = await this.passwords.hash(password);
    const user = await this.users.create({
      email,
      name,
      role: data.role,
      passwordHash,
    });
    return toPublicUser(user);
  }

  async update(id: string, data: UpdateUserData): Promise<PublicUser> {
    const existing = await this.users.findById(id);
    if (!existing) {
      throw new NotFoundError();
    }

    const patch: {
      email?: string;
      name?: string;
      role?: Role;
      passwordHash?: string;
    } = {};

    if (data.email !== undefined) {
      const email = normalizeEmail(data.email);
      if (!email) {
        throw new ValidationError("Email cannot be empty");
      }
      if (email !== existing.email) {
        const taken = await this.users.findByEmail(email);
        if (taken) {
          throw new ConflictError("Email already in use");
        }
      }
      patch.email = email;
    }

    if (data.name !== undefined) {
      const name = data.name.trim();
      if (!name) {
        throw new ValidationError("Name cannot be empty");
      }
      patch.name = name;
    }

    if (data.role !== undefined) {
      assertRole(data.role);
      patch.role = data.role;
    }

    if (data.password !== undefined && data.password !== "") {
      patch.passwordHash = await this.passwords.hash(data.password);
    }

    const user = await this.users.update(id, patch);
    return toPublicUser(user);
  }

  async delete(actorId: string, targetId: string): Promise<void> {
    if (actorId === targetId) {
      throw new ValidationError("Cannot delete your own account");
    }

    const existing = await this.users.findById(targetId);
    if (!existing) {
      throw new NotFoundError();
    }

    await this.users.delete(targetId);
  }
}
