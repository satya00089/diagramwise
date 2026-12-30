import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import {
  ProblemStartAction,
  ProblemStartSecondaryAction,
} from "./ProblemStartAction";

describe("public problem start actions", () => {
  it("keeps a guide readable while checking for a live challenge", () => {
    const html = renderToStaticMarkup(
      <ProblemStartAction detailState="checking" onStart={vi.fn()} />,
    );
    expect(html).toContain("Browse available challenges");
    expect(html).toContain("check for a live challenge");
    expect(html).not.toContain("Start designing");
    expect(html).not.toContain("Sign in only when ready to save");
  });

  it("explains a failed live lookup without hiding the guide", () => {
    const html = renderToStaticMarkup(
      <ProblemStartAction detailState="unavailable" onStart={vi.fn()} />,
    );
    expect(html).toContain("live challenge ID could not be loaded");
    expect(html).toContain("Browse available challenges");
  });

  it("offers direct editor entry only when a canonical ID is available", () => {
    const html = renderToStaticMarkup(
      <>
        <ProblemStartAction
          problemId="problem-123"
          detailState="available"
          onStart={vi.fn()}
        />
        <ProblemStartSecondaryAction
          problemId="problem-123"
          detailState="available"
          onStart={vi.fn()}
        />
      </>,
    );
    expect(html).toContain("Start designing");
    expect(html).toContain("Sign in to open the editor");
    expect(html).toContain("Start this challenge");
  });
});
