import { describe, expect, it, vi } from "vitest";
import { createProblemStartAuthActions } from "./problemStartAuth";
import { getProblemStartPath } from "./problemSlug";
import { lookupPublicProblem } from "./publicProblemLookup";

const problem = (overrides: Record<string, unknown> = {}) => ({
  id: "68d7013f6f42e23bb16a2233",
  title: "Notification System",
  slug: "notification-system",
  description: "Canonical catalog description",
  difficulty: "Medium",
  category: "Messaging",
  estimated_time: "45 minutes",
  requirements: ["Deliver notifications"],
  constraints: [],
  tags: ["messaging"],
  has_guided_walkthrough: true,
  requirementSpec: null,
  ...overrides,
});

const response = (body: unknown, ok = true) =>
  ({ ok, json: async () => body }) as Response;

describe("public problem catalog fallback", () => {
  it.each([" foo ", "foo/bar", "foo?bar", "foo#bar"])(
    "rejects unsafe requested slugs before network access: %s",
    async (slug) => {
      const fetcher = vi.fn();
      await expect(
        lookupPublicProblem("https://api.example", slug, { fetcher }),
      ).resolves.toEqual({ source: "none" });
      expect(fetcher).not.toHaveBeenCalled();
    },
  );

  it("recovers an exact canonical ID from the first catalog page after slug 500", async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(
        response({ detail: "Failed to fetch problem from database" }, false),
      )
      .mockResolvedValueOnce(response({ items: [problem()] }));
    const result = await lookupPublicProblem(
      "https://api.example",
      "notification-system",
      { fetcher },
    );
    expect(fetcher.mock.calls.map(([url]) => url)).toEqual([
      "https://api.example/api/v1/problem/slug/notification-system",
      "https://api.example/api/v1/all-problems?limit=24",
    ]);
    expect(result.source).toBe("catalog");
    expect(result.problem?.id).toBe("68d7013f6f42e23bb16a2233");
    expect(getProblemStartPath(result.problem!)).toBe(
      "/playground/68d7013f6f42e23bb16a2233",
    );
  });

  it("recovers an ID when the detail response is missing one", async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(response(problem({ id: undefined })))
      .mockResolvedValueOnce(response({ items: [problem()] }));
    const result = await lookupPublicProblem(
      "https://api.example",
      "notification-system",
      { fetcher },
    );
    expect(result.source).toBe("catalog");
    expect(result.problem?.id).toBe("68d7013f6f42e23bb16a2233");
  });

  it("does not guess among ambiguous records or accept a title-only mismatch", async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(response({}, false))
      .mockResolvedValueOnce(
        response({
          items: [
            problem({ id: "first" }),
            problem({ id: "second" }),
            problem({
              title: "Notification System Backup",
              slug: "notification-system-backup",
              id: "other",
            }),
          ],
        }),
      );
    const result = await lookupPublicProblem(
      "https://api.example",
      "notification-system",
      { fetcher },
    );
    expect(result.source).toBe("none");
    expect(result.problem).toBeUndefined();
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it("rejects a conflicting explicit slug even when the curated title matches", async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(response({}, false))
      .mockResolvedValueOnce(
        response({ items: [problem({ slug: "notification-system-other" })] }),
      );
    const result = await lookupPublicProblem(
      "https://api.example",
      "notification-system",
      { fetcher },
    );
    expect(result).toEqual({ source: "none" });
  });

  it("rejects malformed public data, missing slugs, and unsafe IDs", async () => {
    const malformedRecords = [
      problem({ tags: "messaging" }),
      problem({ slug: undefined }),
      ...[" foo ", "foo/bar", "foo?bar", "foo#bar"].map((slug) =>
        problem({ slug }),
      ),
      problem({ id: "problem/123" }),
      problem({ id: "  " }),
    ];
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(response({}, false))
      .mockResolvedValueOnce(response({ items: malformedRecords }));
    const result = await lookupPublicProblem(
      "https://api.example",
      "notification-system",
      { fetcher },
    );
    expect(result).toEqual({ source: "none" });
  });

  it("keeps an ID-less guide when no catalog match has a usable ID", async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(response(problem({ id: undefined })))
      .mockResolvedValueOnce(response({ items: [problem({ id: " " })] }));
    const result = await lookupPublicProblem(
      "https://api.example",
      "notification-system",
      { fetcher },
    );
    expect(result.source).toBe("detail");
    expect(result.problem?.id).toBeUndefined();
  });

  it("aborts the bounded lookup and does not make the fallback request after timeout", async () => {
    vi.useFakeTimers();
    try {
      const fetcher = vi.fn(
        (_url: RequestInfo | URL, init?: RequestInit) =>
          new Promise<Response>((_resolve, reject) => {
            init?.signal?.addEventListener("abort", () =>
              reject(new DOMException("Aborted", "AbortError")),
            );
          }),
      );
      const pending = lookupPublicProblem(
        "https://api.example",
        "notification-system",
        {
          fetcher,
          timeoutMs: 25,
        },
      );
      await vi.advanceTimersByTimeAsync(25);
      await expect(pending).resolves.toEqual({ source: "none" });
      expect(fetcher).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it("discards a stale lookup after a route slug change", async () => {
    const fetcher = vi.fn((url: RequestInfo | URL) =>
      String(url).includes("old-guide")
        ? new Promise<Response>((resolve) => {
            setTimeout(
              () =>
                resolve(
                  response(problem({ title: "Old Guide", slug: "old-guide" })),
                ),
              20,
            );
          })
        : Promise.resolve(
            response(
              problem({ id: "new-id", title: "New Guide", slug: "new-guide" }),
            ),
          ),
    );
    const oldController = new AbortController();
    const oldLookup = lookupPublicProblem("https://api.example", "old-guide", {
      signal: oldController.signal,
      fetcher,
    });
    oldController.abort();
    const newLookup = await lookupPublicProblem(
      "https://api.example",
      "new-guide",
      { fetcher },
    );
    expect(newLookup.problem?.id).toBe("new-id");
    expect(await oldLookup).toEqual({ source: "none" });
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it("uses a recovered catalog ID as the authentication return target", async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(response({}, false))
      .mockResolvedValueOnce(response({ items: [problem()] }));
    const result = await lookupPublicProblem(
      "https://api.example",
      "notification-system",
      { fetcher },
    );
    const navigate = vi.fn();
    const close = vi.fn();
    const actions = createProblemStartAuthActions({
      returnTo: getProblemStartPath(result.problem!),
      login: vi.fn().mockResolvedValue(undefined),
      signup: vi.fn(),
      navigate,
      close,
    });
    await actions.onLogin("person@example.com", "password");
    expect(navigate).toHaveBeenCalledWith(
      "/playground/68d7013f6f42e23bb16a2233",
    );
    expect(actions.signupContext).toEqual({
      verificationReturnUrl: "/playground/68d7013f6f42e23bb16a2233",
    });
    expect(actions.googleReturnTo).toBe("/playground/68d7013f6f42e23bb16a2233");
    actions.onCancel();
    expect(close).toHaveBeenCalledOnce();
  });
});
