import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import multer from "multer";
import { AuthController } from "../../application/controllers/AuthController.js";
import { AiController } from "../../application/controllers/AiController.js";
import { ClusterController } from "../../application/controllers/ClusterController.js";
import { GeocodeController } from "../../application/controllers/GeocodeController.js";
import { HealthController } from "../../application/controllers/HealthController.js";
import { IncidentCategoryController } from "../../application/controllers/IncidentCategoryController.js";
import { IncidentController } from "../../application/controllers/IncidentController.js";
import { NotificationController } from "../../application/controllers/NotificationController.js";
import { UserController } from "../../application/controllers/UserController.js";
import {
  createAuthMiddleware,
  requireAdmin,
  requireElevated,
} from "../../application/middleware/authMiddleware.js";
import type { ClusterJobRepository } from "../../domain/repositories/ClusterJobRepository.js";
import type { IncidentAttachmentRepository } from "../../domain/repositories/IncidentAttachmentRepository.js";
import type { IncidentCategoryRepository } from "../../domain/repositories/IncidentCategoryRepository.js";
import type { IncidentClusterRepository } from "../../domain/repositories/IncidentClusterRepository.js";
import type { IncidentCommentRepository } from "../../domain/repositories/IncidentCommentRepository.js";
import type { IncidentRepository } from "../../domain/repositories/IncidentRepository.js";
import type { NotificationRepository } from "../../domain/repositories/NotificationRepository.js";
import type { UserRepository } from "../../domain/repositories/UserRepository.js";
import { AuthService } from "../../domain/services/AuthService.js";
import type { FileStorage } from "../../domain/services/FileStorage.js";
import type { GeocodingService } from "../../domain/services/GeocodingService.js";
import type { LlmService } from "../../domain/services/LlmService.js";
import { IncidentCommentService } from "../../domain/services/IncidentCommentService.js";
import { IncidentService } from "../../domain/services/IncidentService.js";
import { IncidentCategoryService } from "../../domain/services/IncidentCategoryService.js";
import { IncidentClassificationService } from "../../domain/services/IncidentClassificationService.js";
import { IncidentClusteringService } from "../../domain/services/IncidentClusteringService.js";
import { IncidentClusterService } from "../../domain/services/IncidentClusterService.js";
import { NotificationService } from "../../domain/services/NotificationService.js";
import type { PasswordHasher } from "../../domain/services/PasswordHasher.js";
import type { TokenService } from "../../domain/services/TokenService.js";
import { UserService } from "../../domain/services/UserService.js";
import { BcryptPasswordHasher } from "../auth/password.js";
import { JwtTokenService } from "../auth/JwtTokenService.js";
import { PrismaClusterJobRepository } from "../database/PrismaClusterJobRepository.js";
import { PrismaIncidentAttachmentRepository } from "../database/PrismaIncidentAttachmentRepository.js";
import { PrismaIncidentCategoryRepository } from "../database/PrismaIncidentCategoryRepository.js";
import { PrismaIncidentClusterRepository } from "../database/PrismaIncidentClusterRepository.js";
import { PrismaIncidentCommentRepository } from "../database/PrismaIncidentCommentRepository.js";
import { PrismaIncidentRepository } from "../database/PrismaIncidentRepository.js";
import { PrismaNotificationRepository } from "../database/PrismaNotificationRepository.js";
import { PrismaUserRepository } from "../database/PrismaUserRepository.js";
import { LocalFileStorage } from "../storage/LocalFileStorage.js";
import {
  createLlmService,
  DEFAULT_GROQ_MODEL,
} from "../llm/createLlmService.js";
import { createGeocodingService } from "../geocoding/createGeocodingService.js";

export type AppDependencies = {
  userRepository?: UserRepository;
  incidentRepository?: IncidentRepository;
  incidentCategoryRepository?: IncidentCategoryRepository;
  incidentAttachmentRepository?: IncidentAttachmentRepository;
  incidentCommentRepository?: IncidentCommentRepository;
  notificationRepository?: NotificationRepository;
  incidentClusterRepository?: IncidentClusterRepository;
  clusterJobRepository?: ClusterJobRepository;
  fileStorage?: FileStorage;
  tokenService?: TokenService;
  passwordHasher?: PasswordHasher;
  llmService?: LlmService;
  geocodingService?: GeocodingService;
  clusterJobRunner?: (work: () => Promise<void>) => void;
};

export function createApp(deps: AppDependencies = {}) {
  const app = express();

  const userRepository = deps.userRepository ?? new PrismaUserRepository();
  const incidentRepository =
    deps.incidentRepository ?? new PrismaIncidentRepository();
  const incidentCategoryRepository =
    deps.incidentCategoryRepository ?? new PrismaIncidentCategoryRepository();
  const incidentAttachmentRepository =
    deps.incidentAttachmentRepository ??
    new PrismaIncidentAttachmentRepository();
  const incidentCommentRepository =
    deps.incidentCommentRepository ?? new PrismaIncidentCommentRepository();
  const notificationRepository =
    deps.notificationRepository ?? new PrismaNotificationRepository();
  const incidentClusterRepository =
    deps.incidentClusterRepository ?? new PrismaIncidentClusterRepository();
  const clusterJobRepository =
    deps.clusterJobRepository ?? new PrismaClusterJobRepository();
  const fileStorage =
    deps.fileStorage ??
    new LocalFileStorage(process.env.UPLOAD_DIR ?? "uploads");
  const tokenService =
    deps.tokenService ?? new JwtTokenService(process.env.JWT_SECRET ?? "");
  const passwordHasher = deps.passwordHasher ?? new BcryptPasswordHasher();
  const groqModel = process.env.GROQ_MODEL ?? DEFAULT_GROQ_MODEL;
  const llmService = deps.llmService ?? createLlmService();
  const geocodingService = deps.geocodingService ?? createGeocodingService();
  const incidentClassificationService = new IncidentClassificationService(
    llmService,
    incidentCategoryRepository,
  );
  const incidentClusteringService = new IncidentClusteringService(llmService);
  const incidentClusterService = new IncidentClusterService(
    incidentClusterRepository,
    clusterJobRepository,
    incidentRepository,
    incidentClusteringService,
    userRepository,
    notificationRepository,
    deps.clusterJobRunner,
  );
  const authService = new AuthService(
    userRepository,
    tokenService,
    passwordHasher,
  );
  const userService = new UserService(userRepository, passwordHasher);
  const incidentService = new IncidentService(
    incidentRepository,
    incidentAttachmentRepository,
    userRepository,
    fileStorage,
    notificationRepository,
    incidentCategoryRepository,
    incidentClassificationService,
    incidentClusterService,
    incidentClusterRepository,
    incidentCommentRepository,
  );
  const incidentCommentService = new IncidentCommentService(
    incidentCommentRepository,
    incidentRepository,
    userRepository,
  );
  const incidentCategoryService = new IncidentCategoryService(
    incidentCategoryRepository,
  );
  const notificationService = new NotificationService(notificationRepository);
  const authController = new AuthController(authService);
  const userController = new UserController(userService);
  const incidentController = new IncidentController(
    incidentService,
    incidentCommentService,
  );
  const incidentCategoryController = new IncidentCategoryController(
    incidentCategoryService,
  );
  const clusterController = new ClusterController(incidentClusterService);
  const notificationController = new NotificationController(notificationService);
  const aiController = new AiController(llmService, groqModel);
  const geocodeController = new GeocodeController(geocodingService);
  const requireAuth = createAuthMiddleware(tokenService);
  const healthController = new HealthController();
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024 },
  });

  app.use(
    cors({
      origin: true,
      credentials: true,
    }),
  );
  app.use(express.json());
  app.use(cookieParser());

  const api = express.Router();

  api.get("/health", (req, res) => {
    void healthController.check(req, res);
  });

  api.get("/ai/ping", requireAuth, requireElevated, (req, res) => {
    void aiController.ping(req, res);
  });

  api.post("/auth/login", (req, res) => {
    void authController.login(req, res);
  });

  api.post("/auth/logout", (req, res) => {
    authController.logout(req, res);
  });

  api.get("/auth/me", requireAuth, (req, res) => {
    void authController.me(req, res);
  });

  api.get("/admin/users", requireAuth, requireAdmin, (req, res) => {
    void userController.list(req, res);
  });

  api.post("/admin/users", requireAuth, requireAdmin, (req, res) => {
    void userController.create(req, res);
  });

  api.patch("/admin/users/:id", requireAuth, requireAdmin, (req, res) => {
    void userController.update(req, res);
  });

  api.delete("/admin/users/:id", requireAuth, requireAdmin, (req, res) => {
    void userController.remove(req, res);
  });

  api.get("/categories", requireAuth, (req, res) => {
    void incidentCategoryController.list(req, res);
  });

  api.get("/geocode/reverse", requireAuth, (req, res) => {
    void geocodeController.reverse(req, res);
  });

  api.get("/geocode/search", requireAuth, (req, res) => {
    void geocodeController.search(req, res);
  });

  api.get("/clusters", requireAuth, requireElevated, (req, res) => {
    void clusterController.list(req, res);
  });

  api.post("/clusters/recluster", requireAuth, requireElevated, (req, res) => {
    void clusterController.recluster(req, res);
  });

  api.get("/clusters/jobs/:id", requireAuth, requireElevated, (req, res) => {
    void clusterController.getJob(req, res);
  });

  api.post("/clusters/:id/members", requireAuth, requireElevated, (req, res) => {
    void clusterController.addMember(req, res);
  });

  api.delete(
    "/clusters/:id/members/:incidentId",
    requireAuth,
    requireElevated,
    (req, res) => {
      void clusterController.removeMember(req, res);
    },
  );

  api.post("/incidents/classify", requireAuth, requireElevated, (req, res) => {
    void incidentController.classifyBulk(req, res);
  });

  api.post("/incidents", requireAuth, (req, res) => {
    void incidentController.create(req, res);
  });

  api.get("/incidents", requireAuth, (req, res) => {
    void incidentController.list(req, res);
  });

  api.get("/incidents/assignees", requireAuth, (req, res) => {
    void incidentController.listAssignees(req, res);
  });

  api.get("/incidents/:id", requireAuth, (req, res) => {
    void incidentController.getById(req, res);
  });

  api.patch("/incidents/:id", requireAuth, (req, res) => {
    void incidentController.update(req, res);
  });

  api.delete("/incidents/:id", requireAuth, (req, res) => {
    void incidentController.remove(req, res);
  });

  api.get("/incidents/:id/comments", requireAuth, (req, res) => {
    void incidentController.listComments(req, res);
  });

  api.post("/incidents/:id/comments", requireAuth, (req, res) => {
    void incidentController.addComment(req, res);
  });

  api.post(
    "/incidents/:id/attachments",
    requireAuth,
    upload.single("file"),
    (req, res) => {
      void incidentController.uploadAttachment(req, res);
    },
  );

  api.get(
    "/incidents/:id/attachments/:attachmentId",
    requireAuth,
    (req, res) => {
      void incidentController.downloadAttachment(req, res);
    },
  );

  api.get("/notifications", requireAuth, (req, res) => {
    void notificationController.list(req, res);
  });

  api.patch("/notifications/read-all", requireAuth, (req, res) => {
    void notificationController.markAllRead(req, res);
  });

  api.patch("/notifications/:id/read", requireAuth, (req, res) => {
    void notificationController.markRead(req, res);
  });

  app.use("/api", api);

  return app;
}
