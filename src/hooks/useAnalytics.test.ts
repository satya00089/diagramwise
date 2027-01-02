import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const reactEffects = vi.hoisted(() => ({
  callbacks: [] as Array<() => void | (() => void)>,
}));

vi.mock("react", () => ({
  useCallback: (callback: unknown) => callback,
  useEffect: (callback: () => void | (() => void)) => {
    reactEffects.callbacks.push(callback);
  },
  useRef: (current: unknown) => ({ current }),
}));

import { getAnalyticsBatchUrl, useAnalytics } from "./useAnalytics";

describe("useAnalytics provider lifecycle", () => {
  beforeEach(() => {
    reactEffects.callbacks.length = 0;
    vi.useFakeTimers();
    vi.stubGlobal("crypto", { randomUUID: () => "test-session" });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true }));
    vi.stubGlobal("window", {
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      location: { href: "http://localhost/", pathname: "/" },
    });
    vi.stubGlobal("document", {
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      title: "Landing",
      visibilityState: "visible",
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("uses the documented API URL before the legacy assessment URL", () => {
    expect(
      getAnalyticsBatchUrl(
        "https://api.example.com/",
        "https://legacy.example.com",
      ),
    ).toBe("https://api.example.com/api/v1/analytics/batch");
  });

  it("omits synthetic activation URL values from queued first-party events", () => {
    const sentinels = [
      "synthetic-uid-1",
      "synthetic-token-2",
      "synthetic-continuation-3",
    ];
    const continuation = `https://mcp.example/oauth/continue?token=${sentinels[2]}`;
    (window as unknown as { location: Location }).location = {
      origin: "https://diagramwise.test",
      pathname: "/verify-email",
      href: `https://diagramwise.test/verify-email?uid=${sentinels[0]}&return_to=${encodeURIComponent(continuation)}#token=${sentinels[1]}`,
    } as Location;

    const { trackEvent, flush } = useAnalytics({ isEnabled: true });
    trackEvent("account_signup_completed", { method: "password" });
    flush();

    expect(fetch).toHaveBeenCalledTimes(1);
    const request = vi.mocked(fetch).mock.calls[0]?.[1];
    const payload = JSON.parse(String(request?.body));
    const serialized = JSON.stringify(payload);

    for (const sentinel of sentinels) {
      expect(serialized).not.toContain(sentinel);
    }
    expect(payload.events[0]).toMatchObject({
      event_name: "account_signup_completed",
      page_url: "https://diagramwise.test/verify-email",
      route: "/verify-email",
      event_props: { method: "password" },
    });
    expect(payload.events[0]).not.toHaveProperty("page_title");
  });

  it("preserves aggregate page-view behavior with a templated route", () => {
    (window as unknown as { location: Location }).location = {
      origin: "https://diagramwise.test",
      pathname: "/problems/notification-system",
      href: "https://diagramwise.test/problems/notification-system?q=private-search#section",
    } as Location;

    const { trackPageView, flush } = useAnalytics({ isEnabled: true });
    trackPageView({ source: "navigation" });
    flush();

    const request = vi.mocked(fetch).mock.calls[0]?.[1];
    const payload = JSON.parse(String(request?.body));
    expect(payload.events[0]).toMatchObject({
      event_name: "page_view",
      page_url: "https://diagramwise.test/problems/:slug",
      route: "/problems/:slug",
      event_props: { source: "navigation" },
    });
  });

  it("does not queue a page-exit event for app-wide providers", () => {
    const providers = [
      useAnalytics({ isEnabled: true, trackTimeOnUnmount: false }),
      useAnalytics({ isEnabled: true, trackTimeOnUnmount: false }),
    ];

    const cleanups = reactEffects.callbacks
      .map((effect) => effect())
      .filter(
        (cleanup): cleanup is () => void => typeof cleanup === "function",
      );

    cleanups.forEach((cleanup) => cleanup());
    providers.forEach(({ flush }) => flush());

    expect(fetch).not.toHaveBeenCalled();
  });
});
