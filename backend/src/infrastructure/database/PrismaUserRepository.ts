import type { User as PrismaUser } from "@prisma/client";
import type { Role, User } from "../../domain/entities/User.js";
import type {
  CreateUserInput,
  UpdateUserInput,
  UserRepository,
} from "../../domain/repositories/UserRepository.js";
import { prisma } from "./prisma.js";

function mapUser(row: PrismaUser): User {
  return {
    id: row.id,
    email: row.email,
    passwordHash: row.passwordHash,
    name: row.name,
    role: row.role as Role,
  };
}

export class PrismaUserRepository implements UserRepository {
  async findByEmail(email: string): Promise<User | null> {
    const row = await prisma.user.findUnique({ where: { email } });
    return row ? mapUser(row) : null;
  }

  async findById(id: string): Promise<User | null> {
    const row = await prisma.user.findUnique({ where: { id } });
    return row ? mapUser(row) : null;
  }

  async list(): Promise<User[]> {
    const rows = await prisma.user.findMany({ orderBy: { email: "asc" } });
    return rows.map(mapUser);
  }

  async listByRoles(roles: Role[]): Promise<User[]> {
    const rows = await prisma.user.findMany({
      where: { role: { in: roles } },
      orderBy: { email: "asc" },
    });
    return rows.map(mapUser);
  }

  async create(input: CreateUserInput): Promise<User> {
    const row = await prisma.user.create({
      data: {
        email: input.email,
        passwordHash: input.passwordHash,
        name: input.name,
        role: input.role,
      },
    });
    return mapUser(row);
  }

  async update(id: string, input: UpdateUserInput): Promise<User> {
    const row = await prisma.user.update({
      where: { id },
      data: {
        ...(input.email !== undefined ? { email: input.email } : {}),
        ...(input.passwordHash !== undefined
          ? { passwordHash: input.passwordHash }
          : {}),
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.role !== undefined ? { role: input.role } : {}),
      },
    });
    return mapUser(row);
  }

  async delete(id: string): Promise<void> {
    await prisma.user.delete({ where: { id } });
  }
}
