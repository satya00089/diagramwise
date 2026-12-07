import { describe, expect, it } from "vitest";
import { matchesDesignSearch } from "./designSearch";
import type { SavedDiagramSummary } from "../types/auth";

const diagram: SavedDiagramSummary = {
  id: "design-1", userId: "user-1", title: "Architecture", description: "A design",
  createdAt: "2026-01-01", updatedAt: "2026-01-01", nodeCount: 0, edgeCount: 0,
  isOwner: true, permission: "owner", owner: null,
};

describe("design search", () => {
  it("continues searching when a design has no owner", () => {
    expect(matchesDesignSearch(diagram, "missing")).toBe(false);
    expect(matchesDesignSearch(diagram, "architecture")).toBe(true);
    expect(matchesDesignSearch(diagram, "a design")).toBe(true);
  });

  it("still searches owner names and emails", () => {
    const shared = { ...diagram, owner: { id: "owner", name: "Alex", email: "alex@example.com" } };
    expect(matchesDesignSearch(shared, "alex")).toBe(true);
    expect(matchesDesignSearch(shared, "example.com")).toBe(true);
    expect(matchesDesignSearch(shared, "missing")).toBe(false);
  });
});
