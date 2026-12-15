// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { JD_LIMITS, type JdMatchResult } from "@/lib/jd-match/types";

import { JdMatch } from "./jd-match";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const contact = { email: "habib@example.com", location: "Dhaka" };
const jobDescription = "We need a backend engineer who knows Docker, APIs, Kafka and Rust.";
const empty: JdMatchResult = { matches: [], notEvidenced: [], gaps: [], citations: [] };
const full: JdMatchResult = {
  matches: [
    {
      requirement: "APIs",
      evidence: [
        { sectionId: "proj-shop", quote: "Built REST APIs" },
        { sectionId: "proj-shop", quote: "Designed the API" }, // same section: one link
      ],
    },
    { requirement: "Docker", evidence: [{ sectionId: "skill-ops", quote: "Docker" }] },
  ],
  notEvidenced: [{ requirement: "Kafka" }],
  gaps: [{ requirement: "Rust" }],
  citations: [
    { id: "proj-shop", kind: "project", title: "ShopAssist" },
    { id: "skill-ops", kind: "skill", title: "DevOps" },
  ],
};

function stubFetch(respond: typeof fetch) {
  const mock = vi.fn<typeof fetch>(respond);
  vi.stubGlobal("fetch", mock);
  return mock;
}

async function compare(text = jobDescription) {
  const user = userEvent.setup();
  render(<JdMatch contact={contact} />);
  fireEvent.change(screen.getByLabelText("Job description"), { target: { value: text } });
  await user.click(screen.getByRole("button", { name: "Compare with his resume" }));
  return user;
}

describe("JdMatch", () => {
  it("keeps matches, unproven claims and gaps apart, with a source for each match", async () => {
    const fetchMock = stubFetch(async () => Response.json(full));
    await compare(`  ${jobDescription}\n`);

    const heading = await screen.findByRole("heading", { name: /for 2 of 4 requirements/ });
    expect(document.activeElement).toBe(heading);
    expect(JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body))).toEqual({ jobDescription });

    const matches = within(screen.getByRole("region", { name: "Matches (2)" }));
    expect(matches.getByText("“Built REST APIs”")).toBeTruthy();
    expect(matches.getByText("“Designed the API”")).toBeTruthy();
    expect(matches.getAllByText(/Docker/)).toHaveLength(1); // the quote would only repeat it
    expect(matches.getAllByText("Named in this section")).toHaveLength(1);
    expect(matches.getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual([
      "/resume#proj-shop",
      "/resume#skill-ops",
    ]);
    const unproven = within(screen.getByRole("region", { name: "Not evidenced (1)" }));
    expect(unproven.getByText("Kafka")).toBeTruthy();
    const gaps = within(screen.getByRole("region", { name: "Gaps (1)" }));
    expect(gaps.getByText("Rust")).toBeTruthy();
    expect(gaps.getByText(/does not prove he lacks them/)).toBeTruthy();
    expect(screen.getByRole("link", { name: contact.email })).toBeTruthy();
  });

  it("says so when the text contains no requirements", async () => {
    stubFetch(async () => Response.json(empty));
    await compare();
    await screen.findByRole("heading", { name: "No requirements found" });
    expect(screen.queryByRole("region", { name: /Matches|Gaps/ })).toBeNull();
  });

  it("explains a text that is too long instead of cutting or sending it", async () => {
    const fetchMock = stubFetch(async () => Response.json(empty));
    await compare("x".repeat(JD_LIMITS.maxChars + 1));
    const input = screen.getByLabelText<HTMLTextAreaElement>("Job description");
    expect(screen.getByRole("alert").textContent).toMatch(/1 characters too long/);
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(document.activeElement).toBe(input);
    expect(input.value).toHaveLength(JD_LIMITS.maxChars + 1);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("shows an API error, keeps the text and can try again", async () => {
    const error = { code: "ai_busy", message: "The AI is busy." };
    const fetchMock = stubFetch(async () => Response.json({ error }, { status: 503 }));
    const user = await compare();
    expect((await screen.findByRole("alert")).textContent).toContain("The AI is busy.");
    expect(screen.getByRole("link", { name: "Habib's resume" })).toBeTruthy();
    expect(screen.getByText(/compare again/)).toBeTruthy();
    expect(screen.getByLabelText<HTMLTextAreaElement>("Job description").value).toBe(
      jobDescription,
    );

    fetchMock.mockResolvedValue(Response.json(full));
    await user.click(screen.getByRole("button", { name: "Compare with his resume" }));
    await screen.findByRole("region", { name: "Matches (2)" });
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("sends once while loading and can be cancelled", async () => {
    const fetchMock = stubFetch(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => reject(new DOMException("", "AbortError")));
        }),
    );
    const user = await compare();
    expect(screen.getByRole("status").textContent).toMatch(/Comparing/);
    await user.click(screen.getByRole("button", { name: "Comparing…" }));
    expect(fetchMock).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(fetchMock.mock.calls[0]?.[1]?.signal?.aborted).toBe(true);
    expect(screen.getByRole("button", { name: "Compare with his resume" })).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
