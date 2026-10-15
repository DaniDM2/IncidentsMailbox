import { describe, expect, it } from "vitest";
import {
  ConflictError,
  NotFoundError,
  ValidationError,
} from "../errors.js";
import {
  UserService,
} from "./UserService.js";
import { FakePasswordHasher } from "../../test/FakePasswordHasher.js";
import { InMemoryUserRepository } from "../../test/InMemoryUserRepository.js";

function setup() {
  const users = new InMemoryUserRepository();
  const passwords = new FakePasswordHasher();
  const service = new UserService(users, passwords);
  return { users, passwords, service };
}

describe("UserService", () => {
  it("lists public users", async () => {
    const { users, service } = setup();
    users.seed({
      id: "a1",
      email: "a@example.com",
      name: "A",
      role: "CITIZEN",
      passwordHash: "hashed:x",
    });

    const list = await service.list();
    expect(list).toEqual([
      { id: "a1", email: "a@example.com", name: "A", role: "CITIZEN" },
    ]);
  });

  it("creates a user with hashed password", async () => {
    const { service, users } = setup();

    const created = await service.create({
      email: " New@Example.com ",
      name: " New User ",
      password: "secret123",
      role: "TECHNICIAN",
    });

    expect(created).toMatchObject({
      email: "new@example.com",
      name: "New User",
      role: "TECHNICIAN",
    });
    const stored = await users.findById(created.id);
    expect(stored?.passwordHash).toBe("hashed:secret123");
  });

  it("creates a tech lead user", async () => {
    const { service } = setup();

    const created = await service.create({
      email: "jefe@example.com",
      name: "Jefe",
      password: "jefe123",
      role: "TECH_LEAD",
    });

    expect(created.role).toBe("TECH_LEAD");
  });

  it("rejects duplicate email on create", async () => {
    const { service, users } = setup();
    users.seed({
      id: "a1",
      email: "dup@example.com",
      name: "A",
      role: "CITIZEN",
      passwordHash: "hashed:x",
    });

    await expect(
      service.create({
        email: "dup@example.com",
        name: "B",
        password: "pw",
        role: "CITIZEN",
      }),
    ).rejects.toBeInstanceOf(ConflictError);
  });

  it("updates user fields and optional password", async () => {
    const { service, users } = setup();
    users.seed({
      id: "a1",
      email: "old@example.com",
      name: "Old",
      role: "CITIZEN",
      passwordHash: "hashed:old",
    });

    const updated = await service.update("a1", {
      name: "New",
      role: "ADMIN",
      password: "newpw",
    });

    expect(updated).toMatchObject({
      id: "a1",
      name: "New",
      role: "ADMIN",
      email: "old@example.com",
    });
    expect((await users.findById("a1"))?.passwordHash).toBe("hashed:newpw");
  });

  it("throws when updating missing user", async () => {
    const { service } = setup();
    await expect(service.update("missing", { name: "X" })).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });

  it("prevents deleting own account", async () => {
    const { service, users } = setup();
    users.seed({
      id: "a1",
      email: "a@example.com",
      name: "A",
      role: "ADMIN",
      passwordHash: "hashed:x",
    });

    await expect(service.delete("a1", "a1")).rejects.toBeInstanceOf(
      ValidationError,
    );
  });

  it("deletes another user", async () => {
    const { service, users } = setup();
    users.seed({
      id: "admin",
      email: "admin@example.com",
      name: "Admin",
      role: "ADMIN",
      passwordHash: "hashed:x",
    });
    users.seed({
      id: "other",
      email: "other@example.com",
      name: "Other",
      role: "CITIZEN",
      passwordHash: "hashed:y",
    });

    await service.delete("admin", "other");
    expect(await users.findById("other")).toBeNull();
  });
});
