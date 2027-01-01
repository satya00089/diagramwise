import { describe, expect, it } from "vitest";
import { getProblemDetailsPath, getProblemStartPath } from "./problemSlug";

describe("problem route helpers", () => {
  it("uses the same canonical guide slug when a live record omits its slug", () => {
    const liveProblem = { id: "problem-123", title: "Notification System" };
    expect(getProblemDetailsPath(liveProblem)).toBe(
      "/problems/notification-system/",
    );
  });

  it("honors an explicit API slug when the title matches a curated guide", () => {
    const liveProblem = {
      id: "problem-456",
      title: "Notification System",
      slug: "notification-system-other",
    };
    expect(getProblemDetailsPath(liveProblem)).toBe(
      "/problems/notification-system-other/",
    );
  });

  it.each(["", " foo ", "foo/bar", "foo?bar", "foo#bar", null, 42])(
    "does not route malformed explicit slug %s to the curated guide",
    (slug) => {
      const liveProblem = {
        id: "problem-789",
        title: "Notification System",
        slug,
      };
      expect(getProblemDetailsPath(liveProblem)).toBe("/problems/");
    },
  );

  it("only returns a direct challenge route when a live ID exists", () => {
    expect(
      getProblemStartPath({ id: "problem-123", title: "Notification System" }),
    ).toBe("/playground/problem-123");
    expect(
      getProblemStartPath({ id: "", title: "Notification System" }),
    ).toBeUndefined();
  });

  it("keeps the guided tab in the direct challenge route", () => {
    expect(
      getProblemStartPath(
        { id: "problem-123", title: "Notification System" },
        "guide",
      ),
    ).toBe("/playground/problem-123?tab=guide");
  });
});
