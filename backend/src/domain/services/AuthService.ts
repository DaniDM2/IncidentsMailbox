import { toPublicUser, type PublicUser } from "../entities/User.js";
import type { UserRepository } from "../repositories/UserRepository.js";
import type { PasswordHasher } from "./PasswordHasher.js";
import type { TokenService } from "./TokenService.js";

export class InvalidCredentialsError extends Error {
  constructor() {
    super("Invalid email or password");
    this.name = "InvalidCredentialsError";
  }
}

export class UnauthorizedError extends Error {
  constructor() {
    super("Unauthorized");
    this.name = "UnauthorizedError";
  }
}

export class AuthService {
  constructor(
    private readonly users: UserRepository,
    private readonly tokens: TokenService,
    private readonly passwords: PasswordHasher,
  ) {}

  async login(
    email: string,
    password: string,
  ): Promise<{ user: PublicUser; token: string }> {
    const user = await this.users.findByEmail(email.trim().toLowerCase());
    if (!user) {
      throw new InvalidCredentialsError();
    }

    const valid = await this.passwords.compare(password, user.passwordHash);
    if (!valid) {
      throw new InvalidCredentialsError();
    }

    const token = this.tokens.sign({ sub: user.id, role: user.role });
    return { user: toPublicUser(user), token };
  }

  async me(userId: string): Promise<PublicUser> {
    const user = await this.users.findById(userId);
    if (!user) {
      throw new UnauthorizedError();
    }
    return toPublicUser(user);
  }
}
