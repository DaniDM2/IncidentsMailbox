import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { startServer } from "./infrastructure/web/server.js";

const backendDir = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
dotenv.config({ path: path.join(backendDir, "../.env") });
dotenv.config({ path: path.join(backendDir, ".env") });

startServer();
