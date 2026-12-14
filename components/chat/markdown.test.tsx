// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { Markdown } from "./markdown";

afterEach(cleanup);

describe("Markdown with untrusted model output", () => {
  it("drops raw HTML and images", () => {
    const { container } = render(
      <Markdown
        text={
          'Hi <img src=x onerror="alert(1)"> ![x](https://evil.test/?q=secret)\n\n<script>alert(1)</script>'
        }
      />,
    );
    expect(container.querySelector("img, script")).toBeNull();
    expect(container.textContent).toContain("Hi");
  });

  it("neutralises javascript: links and isolates real ones", () => {
    render(<Markdown text="[bad](javascript:alert(1)) [good](https://example.com)" />);
    expect(screen.getByText("bad").getAttribute("href")).toBe("");
    const good = screen.getByRole("link", { name: "good" });
    expect(good.getAttribute("href")).toBe("https://example.com");
    expect(good.getAttribute("rel")).toContain("noopener");
  });

  it("copes with half-typed Markdown", () => {
    const { container } = render(<Markdown text={"He uses **.NE"} />);
    expect(container.textContent).toBe("He uses **.NE");
  });
});
