// @vitest-environment jsdom
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { ChatResult } from "@/lib/chat/events";
import { SUGGESTED_QUESTIONS } from "@/lib/chat/suggestions";

import { Chat } from "./chat";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const contact = { email: "habib@example.com", phone: "+880 1700-000000", location: "Dhaka" };

/** A fake `/api/chat` whose events the test sends one at a time. */
function fakeApi() {
  let controller!: ReadableStreamDefaultController<Uint8Array>;
  const body = new ReadableStream<Uint8Array>({ start: (c) => void (controller = c) });
  const headers = { "content-type": "text/event-stream" };
  const fetchMock = vi.fn<typeof fetch>(async () => new Response(body, { headers }));
  vi.stubGlobal("fetch", fetchMock);
  const send = (...events: object[]) => {
    for (const event of events) {
      controller.enqueue(new TextEncoder().encode(`data: ${JSON.stringify(event)}\n\n`));
    }
  };
  const answer = (delta: string, id = "answer-1") =>
    send({ type: "text-start", id }, { type: "text-delta", id, delta }, { type: "text-end", id });
  const finish = (result: Partial<ChatResult> = {}) => {
    const checks = { invalidCitations: 0, unverifiedNumbers: [] };
    send({ type: "data-result", data: { citations: [], checks, ...result } }, { type: "finish" });
    controller.close();
  };
  return { fetchMock, send, answer, finish };
}

async function ask(question = "What does he do?") {
  const user = userEvent.setup();
  render(<Chat contact={contact} />);
  await user.type(screen.getByLabelText("Your question about Habib"), `${question}{Enter}`);
  return user;
}

describe("Chat", () => {
  it("streams Markdown, locks the input meanwhile and keeps focus in it", async () => {
    const api = fakeApi();
    const user = await ask();
    const input = screen.getByLabelText<HTMLTextAreaElement>("Your question about Habib");
    api.send({ type: "start" });
    api.answer("He builds **.NET** apps [exp-a].");

    expect((await screen.findByText(".NET")).tagName).toBe("STRONG");
    expect(screen.queryByText(/exp-a/)).toBeNull();
    expect(input.readOnly).toBe(true);
    await user.keyboard("again{Enter}");
    expect(api.fetchMock).toHaveBeenCalledTimes(1);

    api.finish();
    await screen.findByText("Answer ready");
    expect(input.readOnly).toBe(false);
    expect(document.activeElement).toBe(input);
    expect(JSON.parse(String(api.fetchMock.mock.calls[0]?.[1]?.body))).toEqual({
      messages: [{ role: "user", content: "What does he do?" }],
    });
  });

  it("replaces a withdrawn answer and shows the caveat", async () => {
    const api = fakeApi();
    await ask();
    api.send({ type: "start" });
    api.answer("He has 12 years.");
    await screen.findByText("He has 12 years.");

    api.send({ type: "data-revision", data: { reason: "unverified_numbers" } });
    await screen.findByText("Correcting a figure…");
    expect(screen.queryByText("He has 12 years.")).toBeNull();

    api.answer("He has 11 years.", "answer-2");
    api.finish({ caveat: "Some figures could not be verified." });
    await screen.findByText("He has 11 years.");
    await screen.findByText("Some figures could not be verified.");
  });

  it("shows contact details and the CV with a refusal", async () => {
    const api = fakeApi();
    await ask();
    api.send({ type: "start" });
    api.answer("I don't have that information.");
    api.finish({ refusal: { reason: "unknown", contact, cvUrl: "/cv.pdf" } });

    const email = await screen.findByRole("link", { name: "habib@example.com" });
    expect(email.getAttribute("href")).toBe("mailto:habib@example.com");
    const phone = screen.getByRole("link", { name: contact.phone });
    expect(phone.getAttribute("href")).toBe("tel:+8801700000000");
    expect(screen.getByRole("link", { name: /Download CV/ }).getAttribute("href")).toBe("/cv.pdf");
  });

  it("shows the checked sources as links once the answer is complete", async () => {
    const api = fakeApi();
    await ask();
    api.send({ type: "start" });
    api.answer("He built ShopAssist [proj-shop]. Email him [contact].");
    await screen.findByText("He built ShopAssist. Email him.");
    expect(screen.queryByRole("region", { name: "Sources" })).toBeNull();

    api.finish({
      citations: [
        { id: "proj-shop", kind: "project", title: "ShopAssist" },
        { id: "contact", kind: "contact", title: "Contact" },
      ],
    });
    const sources = within(await screen.findByRole("region", { name: "Sources" }));
    const links = sources.getAllByRole("link");
    expect(links.map((link) => link.getAttribute("href"))).toEqual([
      "/resume#proj-shop",
      "/resume#contact",
    ]);
    const [project, contact] = links;
    expect(project?.textContent).toBe("Project: ShopAssist (opens the resume in a new tab)");
    expect(contact?.textContent).toBe("Contact (opens the resume in a new tab)");
    expect(project?.getAttribute("target")).toBe("_blank"); // keeps the conversation open
  });

  it("shows no sources when the answer cites nothing", async () => {
    const api = fakeApi();
    await ask();
    api.send({ type: "start" });
    api.answer("Hello!");
    api.finish();
    await screen.findByText("Answer ready");
    expect(screen.queryByRole("region", { name: "Sources" })).toBeNull();
  });

  it("sends a suggested question on click and keeps focus on the page", async () => {
    const api = fakeApi();
    const user = userEvent.setup();
    render(<Chat contact={contact} />);
    const question = SUGGESTED_QUESTIONS[0];
    await user.click(screen.getByRole("button", { name: question }));

    await waitFor(() => expect(api.fetchMock).toHaveBeenCalledTimes(1));
    expect(JSON.parse(String(api.fetchMock.mock.calls[0]?.[1]?.body))).toEqual({
      messages: [{ role: "user", content: question }],
    });
    expect(screen.queryByRole("list", { name: "Suggested questions" })).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole("region", { name: "Conversation" }));
  });

  it("shows an API error and retries the same question", async () => {
    const error = { code: "ai_busy", message: "The AI is busy." };
    const fetchMock = vi.fn<typeof fetch>(async () => Response.json({ error }, { status: 503 }));
    vi.stubGlobal("fetch", fetchMock);
    const user = await ask();

    expect((await screen.findByRole("alert")).textContent).toContain("The AI is busy.");
    const resume = screen.getByRole("link", { name: "Habib's resume" });
    expect(resume.getAttribute("href")).toBe("/resume");
    expect(screen.getByRole("link", { name: contact.email })).toBeTruthy();
    expect(screen.getByRole("link", { name: /Download CV/ })).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    expect(fetchMock.mock.calls[1]?.[1]?.body).toBe(fetchMock.mock.calls[0]?.[1]?.body);
  });

  it("offers no retry when the daily limit is reached, because it cannot help", async () => {
    const error = { code: "rate_limited", message: "You have reached the daily limit." };
    vi.stubGlobal("fetch", async () => Response.json({ error }, { status: 429 }));
    await ask();
    expect((await screen.findByRole("alert")).textContent).toContain("Daily limit reached");
    expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
    expect(screen.getByRole("link", { name: "Habib's resume" })).toBeTruthy();
  });

  it("marks a stopped answer as unchecked", async () => {
    const api = fakeApi();
    const user = await ask();
    api.send({ type: "start" });
    api.answer("He has worked");
    await screen.findByText("He has worked");
    await user.click(screen.getByRole("button", { name: "Stop answering" }));

    await screen.findByText(/facts were not checked/);
    expect(api.fetchMock.mock.calls[0]?.[1]?.signal?.aborted).toBe(true);
  });
});
