import { readFileSync } from "node:fs";
import { createContext, runInContext } from "node:vm";
import { describe, expect, it, vi } from "vitest";

const html = readFileSync(new URL("../../index.html", import.meta.url), "utf8");
const inlineScripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(
  ([, script]) => script,
);
const [googleBootstrap, clarityBootstrap] = inlineScripts;

function createBrowser(href: string, referrer = "") {
  const insertedScripts: string[] = [];
  const listeners = new Map<string, Array<(...args: unknown[]) => void>>();
  const window = {
    location: new URL(href),
    addEventListener: vi.fn(
      (name: string, listener: (...args: unknown[]) => void) => {
        listeners.set(name, [...(listeners.get(name) ?? []), listener]);
      },
    ),
    removeEventListener: vi.fn(
      (name: string, listener: (...args: unknown[]) => void) => {
        listeners.set(
          name,
          (listeners.get(name) ?? []).filter((entry) => entry !== listener),
        );
      },
    ),
    clearTimeout: vi.fn(),
    setTimeout: vi.fn(() => 1),
  };
  const document = {
    referrer,
    createElement: vi.fn(() => ({ async: false, src: "" })),
    head: {
      appendChild: vi.fn((script: { src: string }) => {
        insertedScripts.push(script.src);
      }),
    },
    getElementsByTagName: vi.fn(() => [
      {
        parentNode: {
          insertBefore: (script: { src: string }) => {
            insertedScripts.push(script.src);
          },
        },
      },
    ]),
  };
  const context = createContext({ window, document, URL });
  const dispatch = (name: string) => {
    [...(listeners.get(name) ?? [])].forEach((listener) => listener());
  };

  return { context, dispatch, document, insertedScripts, window };
}

describe("analytics bootstrap", () => {
  it("keeps safe metadata and loads providers on a normal public landing", () => {
    const sentinels = ["synthetic-search-1", "synthetic-referrer-2"];
    const browser = createBrowser(
      `https://diagramwise.com/?q=${sentinels[0]}#section`,
      `https://search.example/results?q=${sentinels[1]}`,
    );
    runInContext(googleBootstrap!, browser.context);

    const configCall = browser.context.dataLayer.find(
      (entry: IArguments) => entry[0] === "config",
    );
    expect(configCall?.[2]).toMatchObject({
      page_location: "https://diagramwise.com/",
      page_path: "/",
      page_referrer: "https://search.example/unknown",
    });
    expect(JSON.stringify(browser.context.dataLayer)).not.toContain(
      sentinels[0],
    );
    expect(JSON.stringify(browser.context.dataLayer)).not.toContain(
      sentinels[1],
    );

    browser.dispatch("load");
    browser.dispatch("pointerdown");
    runInContext(clarityBootstrap!, browser.context);

    expect(browser.insertedScripts).toEqual(
      expect.arrayContaining([
        "https://www.googletagmanager.com/gtag/js?id=G-GCKXSRDHMN",
        "https://www.clarity.ms/tag/yjtbvqfw61",
      ]),
    );
  });

  it.each([
    ["/auth?mcp_continuation=synthetic-continuation-1", "/auth"],
    ["/auth/callback/?code=synthetic-code-2", "/auth/callback/"],
    ["/AuTh/CaLlBaCk/?code=synthetic-mixed-code-3", "/AuTh/CaLlBaCk/"],
    [
      "/verify-email?uid=synthetic-uid-3&return_to=synthetic-return-4#token=synthetic-token-5",
      "/verify-email",
    ],
  ])("does not initialize providers on direct auth route %s", (route) => {
    const browser = createBrowser(`https://diagramwise.com${route}`);
    runInContext(googleBootstrap!, browser.context);
    runInContext(clarityBootstrap!, browser.context);

    browser.dispatch("load");
    browser.dispatch("pointerdown");
    browser.dispatch("keydown");
    browser.dispatch("scroll");

    expect(browser.context.__diagramwiseSensitiveAuthPage).toBe(true);
    expect(
      browser.context.dataLayer.some(
        (entry: IArguments) => entry[0] === "config",
      ),
    ).toBe(false);
    expect(browser.document.createElement).not.toHaveBeenCalled();
    expect(browser.insertedScripts).toEqual([]);
  });

  it("skips both providers when a public document has a sensitive same-origin auth referrer", () => {
    const browser = createBrowser(
      "https://diagramwise.com/",
      "https://diagramwise.com/Verify-Email/?uid=synthetic-referrer-uid#token=synthetic-referrer-token",
    );
    runInContext(googleBootstrap!, browser.context);
    runInContext(clarityBootstrap!, browser.context);

    browser.dispatch("load");
    browser.dispatch("pointerdown");

    expect(browser.context.__diagramwiseSensitiveAuthPage).toBe(true);
    expect(
      browser.context.dataLayer.some(
        (entry: IArguments) => entry[0] === "config",
      ),
    ).toBe(false);
    expect(browser.document.createElement).not.toHaveBeenCalled();
    expect(browser.insertedScripts).toEqual([]);
  });

  it("keeps the initial auth-route exclusion latched if navigation changes before load", () => {
    const browser = createBrowser(
      "https://diagramwise.com/auth/?returnTo=%2Fdashboard&token=synthetic-latched-token",
    );
    runInContext(googleBootstrap!, browser.context);
    runInContext(clarityBootstrap!, browser.context);

    browser.window.location = new URL("https://diagramwise.com/");
    browser.dispatch("load");
    browser.dispatch("pointerdown");

    expect(browser.context.__diagramwiseSensitiveAuthPage).toBe(true);
    expect(
      browser.context.dataLayer.some(
        (entry: IArguments) => entry[0] === "config",
      ),
    ).toBe(false);
    expect(browser.document.createElement).not.toHaveBeenCalled();
    expect(browser.insertedScripts).toEqual([]);
  });

  it("blocks a delayed Google load after navigation to an auth route", () => {
    const browser = createBrowser("https://diagramwise.com/");
    runInContext(googleBootstrap!, browser.context);
    browser.dispatch("load");

    browser.window.location = new URL(
      "https://diagramwise.com/auth/callback?code=synthetic-delayed-code",
    );
    browser.dispatch("pointerdown");
    browser.dispatch("scroll");

    expect(browser.document.createElement).not.toHaveBeenCalled();
    expect(browser.insertedScripts).toEqual([]);
  });
});
