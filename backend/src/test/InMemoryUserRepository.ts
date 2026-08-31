import type { Role, User } from "../domain/entities/User.js";
import type {
  CreateUserInput,
  UpdateUserInput,
  UserRepository,
} from "../domain/repositories/UserRepository.js";

export class InMemoryUserRepository implements UserRepository {
  private users = new Map<string, User>();
  private seq = 0;

  seed(user: User): void {
    this.users.set(user.id, { ...user });
  }

  async findByEmail(email: string): Promise<User | null> {
    for (const user of this.users.values()) {
      if (user.email === email) return { ...user };
    }
    return null;
  }

  async findById(id: string): Promise<User | null> {
    const user = this.users.get(id);
    return user ? { ...user } : null;
  }

  async list(): Promise<User[]> {
    return [...this.users.values()]
      .map((u) => ({ ...u }))
      .sort((a, b) => a.email.localeCompare(b.email));
  }

  async listByRoles(roles: Role[]): Promise<User[]> {
    const allowed = new Set(roles);
    return [...this.users.values()]
      .filter((u) => allowed.has(u.role))
      .map((u) => ({ ...u }))
      .sort((a, b) => a.email.localeCompare(b.email));
  }

  async create(input: CreateUserInput): Promise<User> {
    this.seq += 1;
    const user: User = {
      id: `user-${this.seq}`,
      email: input.email,
      passwordHash: input.passwordHash,
      name: input.name,
      role: input.role,
    };
    this.users.set(user.id, user);
    return { ...user };
  }

  async update(id: string, input: UpdateUserInput): Promise<User> {
    const existing = this.users.get(id);
    if (!existing) {
      throw new Error(`User ${id} not found`);
    }
    const updated: User = {
      ...existing,
      ...(input.email !== undefined ? { email: input.email } : {}),
      ...(input.passwordHash !== undefined
        ? { passwordHash: input.passwordHash }
        : {}),
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.role !== undefined ? { role: input.role as Role } : {}),
    };
    this.users.set(id, updated);
    return { ...updated };
  }

  async delete(id: string): Promise<void> {
    this.users.delete(id);
  }
}
