import type { Role, User } from "../entities/User.js";

export type CreateUserInput = {
  email: string;
  passwordHash: string;
  name: string;
  role: Role;
};

export type UpdateUserInput = {
  email?: string;
  passwordHash?: string;
  name?: string;
  role?: Role;
};

export interface UserRepository {
  findByEmail(email: string): Promise<User | null>;
  findById(id: string): Promise<User | null>;
  list(): Promise<User[]>;
  listByRoles(roles: Role[]): Promise<User[]>;
  create(input: CreateUserInput): Promise<User>;
  update(id: string, input: UpdateUserInput): Promise<User>;
  delete(id: string): Promise<void>;
}
