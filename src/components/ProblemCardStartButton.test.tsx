import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { ProblemCardStartButton } from "./ProblemCardStartButton";

describe("catalog card start action", () => {
  it("renders an ID-less fallback as unavailable and keeps its explanation connected", () => {
    const html = renderToStaticMarkup(
      <ProblemCardStartButton
        title="Notification System"
        hasAttempted={false}
        onStart={vi.fn()}
        descriptionId="problem-unavailable-notification-system"
      />,
    );
    expect(html).toContain("disabled=\"\"");
    expect(html).toContain("aria-label=\"Start unavailable for Notification System\"");
    expect(html).toContain("aria-describedby=\"problem-unavailable-notification-system\"");
    expect(html).toContain("A live challenge is unavailable right now");
  });

  it("keeps a canonical live card startable", () => {
    const html = renderToStaticMarkup(
      <ProblemCardStartButton
        problemId="problem-123"
        title="Notification System"
        hasAttempted={false}
        onStart={vi.fn()}
      />,
    );
    expect(html).toContain("Start Problem");
    expect(html).not.toContain("disabled=\"\"");
  });
});
