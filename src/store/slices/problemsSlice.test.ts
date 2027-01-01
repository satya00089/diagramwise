import { describe, expect, it } from "vitest";
import problemsReducer, {
  dedupeProblems,
  fetchMoreProblems,
  fetchProblems,
} from "./problemsSlice";
import type { SystemDesignProblem } from "../../types/systemDesign";

const problem = (overrides: Partial<SystemDesignProblem> = {}) =>
  ({
    title: "Design a URL shortener",
    slug: "url-shortener-like-bit-ly",
    description: "A problem",
    difficulty: "Medium",
    category: "Systems",
    tags: [],
    ...overrides,
  }) as SystemDesignProblem;

describe("dedupeProblems", () => {
  it("collapses exact live ID duplicates but preserves distinct live IDs sharing a slug", () => {
    const result = dedupeProblems([
      problem({ id: "first" }),
      problem({ id: "first", title: "Renamed title" }),
      problem({ id: "second" }),
      problem({ slug: "different", id: "different" }),
    ]);

    expect(result.map((item) => item.id)).toEqual([
      "first",
      "second",
      "different",
    ]);
  });

  it("falls back to a normalized title when no id or slug exists", () => {
    const result = dedupeProblems([
      problem({ id: undefined, slug: undefined, title: "  Same title  " }),
      problem({ id: undefined, slug: undefined, title: "same title" }),
    ]);

    expect(result).toHaveLength(1);
  });

  it("replaces a static slug fallback when the live API record omits slug", () => {
    const fallback = problem({
      id: "",
      slug: "notification-system",
      title: "Notification System",
    });
    const live = problem({
      id: "canonical-id",
      slug: undefined,
      title: "Notification System",
    });

    expect(dedupeProblems([fallback, live])).toEqual([live]);
  });

  it("keeps a live record with a conflicting explicit slug separate from the curated fallback", () => {
    const fallback = problem({
      id: "",
      slug: "notification-system",
      title: "Notification System",
    });
    const live = problem({
      id: "different-live-id",
      slug: "notification-system-other",
      title: "Notification System",
    });

    expect(dedupeProblems([fallback, live])).toEqual([fallback, live]);
  });

  it.each(["", " foo ", "foo/bar", "foo?bar", "foo#bar", null, 42])(
    "does not dedupe a malformed explicit slug %s against the curated fallback",
    (slug) => {
      const fallback = problem({
        id: "",
        slug: "notification-system",
        title: "Notification System",
      });
      const live = problem({
        id: "different-live-id",
        slug: slug as string,
        title: "Notification System",
      });

      expect(dedupeProblems([fallback, live])).toEqual([fallback, live]);
    },
  );

  it("does not downgrade a live canonical record when a fallback appears later", () => {
    const live = problem({ id: "canonical-id" });
    const fallback = problem({ id: "" });

    expect(dedupeProblems([live, fallback])).toEqual([live]);
  });

  it("replaces the initial fallback with the first live API page", () => {
    const state = problemsReducer(
      undefined,
      fetchProblems.fulfilled(
        {
          items: [
            problem({
              id: "notification-live",
              slug: undefined,
              title: "Notification System",
            }),
          ],
          next_cursor: null,
          has_more: false,
          fromCache: false,
        },
        "first-page",
        undefined,
      ),
    );

    expect(
      state.problems.find((item) => item.title === "Notification System")?.id,
    ).toBe("notification-live");
  });

  it("upgrades an initial fallback when its canonical record arrives on an appended page", () => {
    const initial = problemsReducer(undefined, { type: "test/initial" });
    const state = problemsReducer(
      initial,
      fetchMoreProblems.fulfilled(
        {
          items: [
            problem({
              id: "notification-live",
              slug: undefined,
              title: "Notification System",
            }),
          ],
          next_cursor: null,
          has_more: false,
        },
        "next-page",
        undefined,
      ),
    );

    expect(
      state.problems.find((item) => item.title === "Notification System")?.id,
    ).toBe("notification-live");
  });

  it("keeps the usable curated fallback when the first API page fails", () => {
    const initial = problemsReducer(undefined, { type: "test/initial" });
    const state = problemsReducer(
      initial,
      fetchProblems.rejected(new Error("offline"), "failed-page", undefined),
    );

    expect(
      state.problems.some(
        (item) => item.title === "Notification System" && !item.id,
      ),
    ).toBe(true);
    expect(state.error).toBe("offline");
  });
});
