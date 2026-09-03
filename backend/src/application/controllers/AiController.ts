import type { Request, Response } from "express";
import { ServiceUnavailableError } from "../../domain/errors.js";
import type { LlmService } from "../../domain/services/LlmService.js";

export class AiController {
  constructor(
    private readonly llmService: LlmService,
    private readonly modelName: string,
  ) {}

  async ping(_req: Request, res: Response): Promise<void> {
    if (!this.llmService.isAvailable()) {
      res.status(503).json({
        status: "unavailable",
        message: "LLM is not configured",
      });
      return;
    }

    try {
      const response = await this.llmService.invoke([
        { role: "user", content: "Reply with exactly: pong" },
      ]);

      res.status(200).json({
        status: "ok",
        model: this.modelName,
        response,
      });
    } catch (error) {
      if (error instanceof ServiceUnavailableError) {
        res.status(503).json({
          status: "unavailable",
          message: error.message,
        });
        return;
      }

      const message =
        error instanceof Error ? error.message : "LLM request failed";
      res.status(502).json({
        status: "error",
        message,
      });
    }
  }
}
