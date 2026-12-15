import type { ApiErrorCode } from "./http";

/** A failed request as the browser sees it. Shared by the chat and the JD match page. */
export interface ClientError {
  /** Our API's code, or what went wrong before an API answer arrived. */
  code: ApiErrorCode | "network" | "unknown";
  message: string;
}

export const NETWORK_ERROR: ClientError = {
  code: "network",
  message: "Could not reach the server. Please check your connection and try again.",
};

const API_CODES: Record<ApiErrorCode, true> = {
  invalid_request: true,
  rate_limited: true,
  ai_busy: true,
  internal_error: true,
};

/** Reads one of our own JSON errors. Returns undefined for any other body (e.g. HTML). */
export function readApiError(body: string): ClientError | undefined {
  try {
    const json = JSON.parse(body) as { error?: { code?: unknown; message?: unknown } } | null;
    const { code, message } = json?.error ?? {};
    if (typeof message !== "string") return undefined;
    const known = typeof code === "string" && Object.hasOwn(API_CODES, code);
    return { code: known ? (code as ApiErrorCode) : "unknown", message };
  } catch {
    return undefined;
  }
}

/** Sending the same request again cannot help once a limit is reached or the input is invalid. */
export function canRetry({ code }: ClientError): boolean {
  return code !== "rate_limited" && code !== "invalid_request";
}
