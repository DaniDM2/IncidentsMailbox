import type { Role } from "../entities/User.js";

export type TokenPayload = {
  sub: string;
  role: Role;
};

export interface TokenService {
  sign(payload: TokenPayload): string;
  verify(token: string): TokenPayload;
}
