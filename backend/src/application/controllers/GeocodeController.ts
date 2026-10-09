import type { Request, Response } from "express";
import {
  ServiceUnavailableError,
  ValidationError,
} from "../../domain/errors.js";
import type { GeocodingService } from "../../domain/services/GeocodingService.js";

const DEFAULT_SEARCH_LIMIT = 8;
const MAX_SEARCH_LIMIT = 8;
const MIN_QUERY_LENGTH = 6;

export class GeocodeController {
  constructor(private readonly geocoding: GeocodingService) {}

  async reverse(req: Request, res: Response): Promise<void> {
    try {
      const latitude = parseCoordinate(req.query.lat, "lat");
      const longitude = parseCoordinate(req.query.lng ?? req.query.lon, "lng");
      const result = await this.geocoding.reverse(latitude, longitude);
      res.status(200).json(result);
    } catch (error) {
      this.handleError(res, error);
    }
  }

  async search(req: Request, res: Response): Promise<void> {
    try {
      const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
      if (q.length < MIN_QUERY_LENGTH) {
        throw new ValidationError(
          `q must be at least ${MIN_QUERY_LENGTH} characters`,
        );
      }

      let limit = DEFAULT_SEARCH_LIMIT;
      if (req.query.limit !== undefined) {
        const parsed = Number(req.query.limit);
        if (!Number.isInteger(parsed) || parsed < 1 || parsed > MAX_SEARCH_LIMIT) {
          throw new ValidationError(
            `limit must be an integer between 1 and ${MAX_SEARCH_LIMIT}`,
          );
        }
        limit = parsed;
      }

      const results = await this.geocoding.search(q, limit);
      res.status(200).json(results);
    } catch (error) {
      this.handleError(res, error);
    }
  }

  private handleError(res: Response, error: unknown): void {
    if (error instanceof ValidationError) {
      res.status(400).json({ error: error.message });
      return;
    }
    if (error instanceof ServiceUnavailableError) {
      res.status(503).json({ error: error.message });
      return;
    }
    throw error;
  }
}

function parseCoordinate(value: unknown, field: string): number {
  if (typeof value !== "string" || value.trim() === "") {
    throw new ValidationError(`${field} is required`);
  }
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    throw new ValidationError(`${field} must be a valid number`);
  }
  return parsed;
}
