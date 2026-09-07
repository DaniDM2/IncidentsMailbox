import { describe, expect, it } from "vitest";
import type { Incident } from "../domain/entities/Incident.js";
import { InMemoryIncidentRepository } from "./InMemoryIncidentRepository.js";

function seedIncident(
  repo: InMemoryIncidentRepository,
  incident: Incident,
): void {
  repo.seed(incident);
}

function baseIncident(overrides: Partial<Incident> = {}): Incident {
  const now = new Date("2026-01-15T10:00:00Z");
  return {
    id: "i1",
    title: "Alpha",
    description: "Description alpha",
    address: "Plaza Mayor 1",
    latitude: null,
    longitude: null,
    status: "OPEN",
    priority: "MEDIUM",
    categoryId: null,
    reporterId: "citizen-1",
    assigneeId: null,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

describe("InMemoryIncidentRepository list pagination", () => {
  it("returns paginated results with defaults", async () => {
    const repo = new InMemoryIncidentRepository();
    for (let i = 1; i <= 12; i += 1) {
      seedIncident(
        repo,
        baseIncident({
          id: `i${i}`,
          title: `Incident ${i}`,
          createdAt: new Date(`2026-01-${String(i).padStart(2, "0")}T10:00:00Z`),
        }),
      );
    }

    const page1 = await repo.list({ page: 1, pageSize: 10 });
    expect(page1.total).toBe(12);
    expect(page1.page).toBe(1);
    expect(page1.pageSize).toBe(10);
    expect(page1.items).toHaveLength(10);

    const page2 = await repo.list({ page: 2, pageSize: 10 });
    expect(page2.items).toHaveLength(2);
  });

  it("filters by search across title, description and address", async () => {
    const repo = new InMemoryIncidentRepository();
    seedIncident(repo, baseIncident({ id: "i1", title: "Farola rota" }));
    seedIncident(
      repo,
      baseIncident({
        id: "i2",
        title: "Otro",
        description: "contenedor lleno",
      }),
    );
    seedIncident(
      repo,
      baseIncident({
        id: "i3",
        title: "Sin match",
        address: "Calle Larga 9",
      }),
    );

    const byTitle = await repo.list({ search: "farola" });
    expect(byTitle.total).toBe(1);
    expect(byTitle.items[0]?.id).toBe("i1");

    const byDescription = await repo.list({ search: "contenedor" });
    expect(byDescription.total).toBe(1);
    expect(byDescription.items[0]?.id).toBe("i2");

    const byAddress = await repo.list({ search: "larga" });
    expect(byAddress.total).toBe(1);
    expect(byAddress.items[0]?.id).toBe("i3");
  });

  it("sorts by title ascending", async () => {
    const repo = new InMemoryIncidentRepository();
    seedIncident(repo, baseIncident({ id: "i1", title: "Zebra" }));
    seedIncident(repo, baseIncident({ id: "i2", title: "Alpha" }));

    const result = await repo.list({
      sortBy: "title",
      sortDir: "asc",
      pageSize: 10,
    });

    expect(result.items.map((item) => item.title)).toEqual(["Alpha", "Zebra"]);
  });

  it("sorts by priority ascending from low to critical", async () => {
    const repo = new InMemoryIncidentRepository();
    seedIncident(repo, baseIncident({ id: "i1", priority: "HIGH" }));
    seedIncident(repo, baseIncident({ id: "i2", priority: "LOW" }));
    seedIncident(repo, baseIncident({ id: "i3", priority: "CRITICAL" }));
    seedIncident(repo, baseIncident({ id: "i4", priority: "MEDIUM" }));

    const result = await repo.list({
      sortBy: "priority",
      sortDir: "asc",
      pageSize: 10,
    });

    expect(result.items.map((item) => item.priority)).toEqual([
      "LOW",
      "MEDIUM",
      "HIGH",
      "CRITICAL",
    ]);
  });

  it("sorts by category name with nulls last", async () => {
    const repo = new InMemoryIncidentRepository();
    repo.registerCategoryName("cat-b", "B category");
    repo.registerCategoryName("cat-a", "A category");
    seedIncident(
      repo,
      baseIncident({ id: "i1", title: "No category", categoryId: null }),
    );
    seedIncident(
      repo,
      baseIncident({ id: "i2", title: "B", categoryId: "cat-b" }),
    );
    seedIncident(
      repo,
      baseIncident({ id: "i3", title: "A", categoryId: "cat-a" }),
    );

    const result = await repo.list({
      sortBy: "category",
      sortDir: "asc",
      pageSize: 10,
    });

    expect(result.items.map((item) => item.id)).toEqual(["i3", "i2", "i1"]);
    expect(result.items[0]?.categoryName).toBe("A category");
  });

  it("scopes listByReporter to reporter incidents", async () => {
    const repo = new InMemoryIncidentRepository();
    seedIncident(repo, baseIncident({ id: "i1", reporterId: "citizen-1" }));
    seedIncident(repo, baseIncident({ id: "i2", reporterId: "citizen-2" }));

    const result = await repo.listByReporter("citizen-1", { pageSize: 10 });
    expect(result.total).toBe(1);
    expect(result.items[0]?.id).toBe("i1");
  });

  it("sorts by assignee name with nulls last", async () => {
    const repo = new InMemoryIncidentRepository();
    repo.registerAssigneeName("tech-b", "Bravo");
    repo.registerAssigneeName("tech-a", "Alpha Tech");
    seedIncident(
      repo,
      baseIncident({ id: "i1", title: "Unassigned", assigneeId: null }),
    );
    seedIncident(
      repo,
      baseIncident({ id: "i2", title: "B", assigneeId: "tech-b" }),
    );
    seedIncident(
      repo,
      baseIncident({ id: "i3", title: "A", assigneeId: "tech-a" }),
    );

    const result = await repo.list({
      sortBy: "assignee",
      sortDir: "asc",
      pageSize: 10,
    });

    expect(result.items.map((item) => item.id)).toEqual(["i3", "i2", "i1"]);
    expect(result.items[0]?.assigneeName).toBe("Alpha Tech");
  });

  it("filters by assignee id and unassigned", async () => {
    const repo = new InMemoryIncidentRepository();
    repo.registerAssigneeName("tech-1", "Técnico");
    seedIncident(repo, baseIncident({ id: "i1", assigneeId: null }));
    seedIncident(repo, baseIncident({ id: "i2", assigneeId: "tech-1" }));
    seedIncident(repo, baseIncident({ id: "i3", assigneeId: "tech-2" }));

    const byAssignee = await repo.list({ assigneeId: "tech-1" });
    expect(byAssignee.total).toBe(1);
    expect(byAssignee.items[0]?.id).toBe("i2");

    const unassigned = await repo.list({ assigneeId: "unassigned" });
    expect(unassigned.total).toBe(1);
    expect(unassigned.items[0]?.id).toBe("i1");
  });

  it("filters by status and priority", async () => {
    const repo = new InMemoryIncidentRepository();
    seedIncident(
      repo,
      baseIncident({ id: "i1", status: "OPEN", priority: "LOW" }),
    );
    seedIncident(
      repo,
      baseIncident({ id: "i2", status: "IN_PROGRESS", priority: "HIGH" }),
    );
    seedIncident(
      repo,
      baseIncident({ id: "i3", status: "OPEN", priority: "HIGH" }),
    );

    const byStatus = await repo.list({ status: "OPEN", pageSize: 10 });
    expect(byStatus.items.map((item) => item.id).sort()).toEqual(["i1", "i3"]);

    const byPriority = await repo.list({ priority: "HIGH", pageSize: 10 });
    expect(byPriority.items.map((item) => item.id).sort()).toEqual([
      "i2",
      "i3",
    ]);

    const both = await repo.list({
      status: "OPEN",
      priority: "HIGH",
      pageSize: 10,
    });
    expect(both.items.map((item) => item.id)).toEqual(["i3"]);
  });
});
