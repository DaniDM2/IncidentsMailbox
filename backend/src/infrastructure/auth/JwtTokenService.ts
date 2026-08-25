import jwt from "jsonwebtoken";
import type { Role } from "../../domain/entities/User.js";
import type {
  TokenPayload,
  TokenService,
} from "../../domain/services/TokenService.js";

export class JwtTokenService implements TokenService {
  constructor(
    private readonly secret: string,
    private readonly expiresIn: string | number = "7d",
  ) {
    if (!secret) {
      throw new Error("JWT_SECRET is required");
    }
  }

  sign(payload: TokenPayload): string {
    return jwt.sign(payload, this.secret, {
      expiresIn: this.expiresIn,
    } as jwt.SignOptions);
  }

  verify(token: string): TokenPayload {
    const decoded = jwt.verify(token, this.secret);
    if (typeof decoded !== "object" || decoded === null) {
      throw new Error("Invalid token");
    }
    const { sub, role } = decoded as { sub?: unknown; role?: unknown };
    if (typeof sub !== "string" || typeof role !== "string") {
      throw new Error("Invalid token payload");
    }
    return { sub, role: role as Role };
  }
}
