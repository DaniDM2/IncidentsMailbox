import cors from "cors";
import express from "express";
import { HealthController } from "../../application/controllers/HealthController.js";

export function createApp() {
  const app = express();
  const healthController = new HealthController();

  app.use(cors());
  app.use(express.json());

  app.get("/health", (req, res) => {
    void healthController.check(req, res);
  });

  return app;
}
