import { describe, expect, it } from "vitest";
import {
  getSafeAnalyticsLocation,
  getSafeAnalyticsRoute,
  isSensitiveAuthRoute,
} from "./analyticsLocation";

describe("safe analytics locations", () => {
  it("keeps stable paths and removes query and fragment data", () => {
    expect(
      getSafeAnalyticsLocation({
        origin: "https://diagramwise.com",
        pathname: "/verify-email/",
      }),
    ).toEqual({
      pageUrl: "https://diagramwise.com/verify-email",
      route: "/verify-email",
    });
  });

  it("replaces dynamic route identifiers with route templates", () => {
    expect(getSafeAnalyticsRoute("/playground/private-design-id")).toBe(
      "/playground/:id",
    );
    expect(getSafeAnalyticsRoute("/problems/notification-system")).toBe(
      "/problems/:slug",
    );
    expect(getSafeAnalyticsRoute("/learning-paths/private-path")).toBe(
      "/learning-paths/:slug",
    );
    expect(getSafeAnalyticsRoute("/public/share-token")).toBe("/public/:id");
  });

  it("does not retain identifiers from unrecognized paths", () => {
    expect(getSafeAnalyticsRoute("/unexpected/private-token")).toBe("/unknown");
  });

  it("normalizes auth route trailing slashes", () => {
    expect(isSensitiveAuthRoute("/auth")).toBe(true);
    expect(isSensitiveAuthRoute("/auth/")).toBe(true);
    expect(isSensitiveAuthRoute("/AuTh/")).toBe(true);
    expect(isSensitiveAuthRoute("/AUTH/CALLBACK/")).toBe(true);
    expect(isSensitiveAuthRoute("/auth/callback/")).toBe(true);
    expect(isSensitiveAuthRoute("/verify-email/")).toBe(true);
    expect(isSensitiveAuthRoute("/problems/notification-system")).toBe(false);
  });
});
