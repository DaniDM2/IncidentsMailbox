import { describe, expect, it } from "vitest";
import { IncidentCategoryService } from "./IncidentCategoryService.js";
import { InMemoryIncidentCategoryRepository } from "../../test/InMemoryIncidentCategoryRepository.js";

describe("IncidentCategoryService", () => {
  it("lists categories sorted by name", async () => {
    const categories = new InMemoryIncidentCategoryRepository();
    const now = new Date();
    categories.seed({
      id: "cat-2",
      slug: "waste",
      name: "Residuos",
      createdAt: now,
      updatedAt: now,
    });
    categories.seed({
      id: "cat-1",
      slug: "lighting",
      name: "Alumbrado público",
      createdAt: now,
      updatedAt: now,
    });

    const service = new IncidentCategoryService(categories);
    const list = await service.list({ userId: "citizen-1", role: "CITIZEN" });

    expect(list).toEqual([
      { id: "cat-1", slug: "lighting", name: "Alumbrado público" },
      { id: "cat-2", slug: "waste", name: "Residuos" },
    ]);
  });
});
