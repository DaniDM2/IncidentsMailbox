import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import { AuthController } from "../../application/controllers/AuthController.js";
import { HealthController } from "../../application/controllers/HealthController.js";
import { createAuthMiddleware } from "../../application/middleware/authMiddleware.js";
import { AuthService } from "../../domain/services/AuthService.js";
import { BcryptPasswordHasher } from "../auth/password.js";
import { JwtTokenService } from "../auth/JwtTokenService.js";
import { PrismaUserRepository } from "../database/PrismaUserRepository.js";

export function createApp() {
  const app = express();

  const userRepository = new PrismaUserRepository();
  const tokenService = new JwtTokenService(process.env.JWT_SECRET ?? "");
  const passwordHasher = new BcryptPasswordHasher();
  const authService = new AuthService(
    userRepository,
    tokenService,
    passwordHasher,
  );
  const authController = new AuthController(authService);
  const requireAuth = createAuthMiddleware(tokenService);
  const healthController = new HealthController();

  app.use(
    cors({
      origin: true,
      credentials: true,
    }),
  );
  app.use(express.json());
  app.use(cookieParser());

  app.get("/health", (req, res) => {
    void healthController.check(req, res);
  });

  app.post("/auth/login", (req, res) => {
    void authController.login(req, res);
  });

  app.post("/auth/logout", (req, res) => {
    authController.logout(req, res);
  });

  app.get("/auth/me", requireAuth, (req, res) => {
    void authController.me(req, res);
  });

  return app;
}
