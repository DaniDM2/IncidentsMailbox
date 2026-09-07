import { beforeEach, describe, expect, it } from "vitest";
import { IncidentClassificationService } from "./IncidentClassificationService.js";
import { FakeLlmService } from "../../test/FakeLlmService.js";
import { InMemoryIncidentCategoryRepository } from "../../test/InMemoryIncidentCategoryRepository.js";
import { NoOpLlmService } from "../../infrastructure/llm/NoOpLlmService.js";

describe("IncidentClassificationService", () => {
  let categories: InMemoryIncidentCategoryRepository;
  let llm: FakeLlmService;
  let service: IncidentClassificationService;

  beforeEach(() => {
    categories = new InMemoryIncidentCategoryRepository();
    categories.seed({
      id: "cat-roads",
      slug: "roads",
      name: "Vías públicas",
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    categories.seed({
      id: "cat-waste",
      slug: "waste",
      name: "Residuos y limpieza",
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    llm = new FakeLlmService(
      '{"categoryId":"cat-roads","priority":"HIGH"}',
    );
    service = new IncidentClassificationService(llm, categories);
  });

  it("returns nulls when LLM is unavailable", async () => {
    const result = await new IncidentClassificationService(
      new NoOpLlmService(),
      categories,
    ).classify("Bache", "Hay un bache en la calle");

    expect(result).toEqual({ categoryId: null, priority: null });
  });

  it("returns nulls when there are no categories", async () => {
    const empty = new InMemoryIncidentCategoryRepository();
    const result = await new IncidentClassificationService(llm, empty).classify(
      "Bache",
      "Hay un bache",
    );

    expect(result).toEqual({ categoryId: null, priority: null });
  });

  it("returns categoryId and priority from valid JSON", async () => {
    const result = await service.classify(
      "Bache",
      "Hay un bache grande en la calzada",
    );

    expect(result).toEqual({ categoryId: "cat-roads", priority: "HIGH" });
  });

  it("returns null categoryId when not in the list but keeps valid priority", async () => {
    llm.setResponse('{"categoryId":"cat-unknown","priority":"LOW"}');

    const result = await service.classify("X", "Y");

    expect(result).toEqual({ categoryId: null, priority: "LOW" });
  });

  it("returns null priority when invalid but keeps valid categoryId", async () => {
    llm.setResponse('{"categoryId":"cat-roads","priority":"URGENT"}');

    const result = await service.classify("X", "Y");

    expect(result).toEqual({ categoryId: "cat-roads", priority: null });
  });

  it("returns nulls when JSON is invalid", async () => {
    llm.setResponse("not-json");

    const result = await service.classify("X", "Y");

    expect(result).toEqual({ categoryId: null, priority: null });
  });

  it("returns nulls when LLM throws", async () => {
    llm.setError(new Error("network down"));

    const result = await service.classify("X", "Y");

    expect(result).toEqual({ categoryId: null, priority: null });
  });
});
