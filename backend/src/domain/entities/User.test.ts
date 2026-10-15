import { describe, expect, it } from "vitest";
import {
  canManageUsers,
  hasElevatedPrivileges,
  isAssignableStaff,
  isStaff,
} from "./User.js";

describe("role helpers", () => {
  it("canManageUsers is only ADMIN", () => {
    expect(canManageUsers("ADMIN")).toBe(true);
    expect(canManageUsers("TECH_LEAD")).toBe(false);
    expect(canManageUsers("TECHNICIAN")).toBe(false);
    expect(canManageUsers("CITIZEN")).toBe(false);
  });

  it("hasElevatedPrivileges is ADMIN or TECH_LEAD", () => {
    expect(hasElevatedPrivileges("ADMIN")).toBe(true);
    expect(hasElevatedPrivileges("TECH_LEAD")).toBe(true);
    expect(hasElevatedPrivileges("TECHNICIAN")).toBe(false);
    expect(hasElevatedPrivileges("CITIZEN")).toBe(false);
  });

  it("isStaff includes technician, admin and tech lead", () => {
    expect(isStaff("TECHNICIAN")).toBe(true);
    expect(isStaff("ADMIN")).toBe(true);
    expect(isStaff("TECH_LEAD")).toBe(true);
    expect(isStaff("CITIZEN")).toBe(false);
  });

  it("isAssignableStaff includes technician, admin and tech lead", () => {
    expect(isAssignableStaff("TECHNICIAN")).toBe(true);
    expect(isAssignableStaff("ADMIN")).toBe(true);
    expect(isAssignableStaff("TECH_LEAD")).toBe(true);
    expect(isAssignableStaff("CITIZEN")).toBe(false);
  });
});
