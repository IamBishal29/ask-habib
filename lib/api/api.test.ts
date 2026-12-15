import { afterEach, describe, expect, it, vi } from "vitest";

import { AllProvidersFailedError } from "@/lib/llm";

import { canRetry, readApiError } from "./error-message";
import { failureResponse } from "./http";

afterEach(() => vi.restoreAllMocks());

const request = new Request("http://test");

describe("failureResponse", () => {
  it("answers a typed 503 that the browser can read, without naming providers", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    const error = new AllProvidersFailedError([
      { provider: "groq", outcome: "rate_limited", statusCode: 429 },
      { provider: "gemini", outcome: "timeout" },
    ]);
    const response = failureResponse(error, request, "chat");
    const body = await response.text();
    expect(response.status).toBe(503);
    expect(readApiError(body)).toMatchObject({ code: "ai_busy" });
    expect(body).not.toMatch(/groq|gemini|429/i);
    expect(consoleError).not.toHaveBeenCalled(); // each attempt is already in the log
  });

  it("logs a missing provider setup, which looks like a busy AI to visitors", () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(failureResponse(new AllProvidersFailedError([]), request, "chat").status).toBe(503);
    expect(consoleError).toHaveBeenCalledWith("chat_error no_llm_provider_configured");
  });
});

describe("readApiError", () => {
  it.each(["<html></html>", "null", "{}", '{"error":{"code":"ai_busy"}}'])(
    "rejects a body that is not ours: %s",
    (body) => expect(readApiError(body)).toBeUndefined(),
  );

  it("does not trust a code it does not know", () => {
    const body = JSON.stringify({ error: { code: "toString", message: "Hi" } });
    expect(readApiError(body)).toEqual({ code: "unknown", message: "Hi" });
  });
});

it("retries only what can succeed the second time", () => {
  const retry = (code: Parameters<typeof canRetry>[0]["code"]) => canRetry({ code, message: "" });
  expect([retry("ai_busy"), retry("network"), retry("internal_error")]).toEqual([true, true, true]);
  expect([retry("rate_limited"), retry("invalid_request")]).toEqual([false, false]);
});
