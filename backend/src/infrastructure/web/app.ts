import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import { AuthController } from "../../application/controllers/AuthController.js";
import { HealthController } from "../../application/controllers/HealthController.js";
import { UserController } from "../../application/controllers/UserController.js";
import {
  createAuthMiddleware,
  requireAdmin,
} from "../../application/middleware/authMiddleware.js";
import type { UserRepository } from "../../domain/repositories/UserRepository.js";
import { AuthService } from "../../domain/services/AuthService.js";
import type { PasswordHasher } from "../../domain/services/PasswordHasher.js";
import type { TokenService } from "../../domain/services/TokenService.js";
import { UserService } from "../../domain/services/UserService.js";
import { BcryptPasswordHasher } from "../auth/password.js";
import { JwtTokenService } from "../auth/JwtTokenService.js";
import { PrismaUserRepository } from "../database/PrismaUserRepository.js";

export type AppDependencies = {
  userRepository?: UserRepository;
  tokenService?: TokenService;
  passwordHasher?: PasswordHasher;
};

export function createApp(deps: AppDependencies = {}) {
  const app = express();

  const userRepository = deps.userRepository ?? new PrismaUserRepository();
  const tokenService =
    deps.tokenService ?? new JwtTokenService(process.env.JWT_SECRET ?? "");
  const passwordHasher = deps.passwordHasher ?? new BcryptPasswordHasher();
  const authService = new AuthService(
    userRepository,
    tokenService,
    passwordHasher,
  );
  const userService = new UserService(userRepository, passwordHasher);
  const authController = new AuthController(authService);
  const userController = new UserController(userService);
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

  app.get("/admin/users", requireAuth, requireAdmin, (req, res) => {
    void userController.list(req, res);
  });

  app.post("/admin/users", requireAuth, requireAdmin, (req, res) => {
    void userController.create(req, res);
  });

  app.patch("/admin/users/:id", requireAuth, requireAdmin, (req, res) => {
    void userController.update(req, res);
  });

  app.delete("/admin/users/:id", requireAuth, requireAdmin, (req, res) => {
    void userController.remove(req, res);
  });

  return app;
}
