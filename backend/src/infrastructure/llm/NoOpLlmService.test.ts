import { describe, expect, it } from "vitest";
import { ServiceUnavailableError } from "../../domain/errors.js";
import { NoOpLlmService } from "./NoOpLlmService.js";

describe("NoOpLlmService", () => {
  it("reports as unavailable", () => {
    const service = new NoOpLlmService();
    expect(service.isAvailable()).toBe(false);
  });

  it("throws ServiceUnavailableError on invoke", async () => {
    const service = new NoOpLlmService();
    await expect(
      service.invoke([{ role: "user", content: "hello" }]),
    ).rejects.toBeInstanceOf(ServiceUnavailableError);
  });

  it("throws ServiceUnavailableError on invokeStructured", async () => {
    const service = new NoOpLlmService();
    await expect(
      service.invokeStructured(
        [{ role: "user", content: "hello" }],
        "incident_classification",
      ),
    ).rejects.toBeInstanceOf(ServiceUnavailableError);
  });
});
