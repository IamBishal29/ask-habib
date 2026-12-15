/** Browser-safe: shared by the chat and the JD match page. */
export const NETWORK_ERROR =
  "Could not reach the server. Please check your connection and try again.";

/** The message of one of our own JSON errors, or undefined for any other body (e.g. HTML). */
export function apiErrorMessage(body: string): string | undefined {
  try {
    const json = JSON.parse(body) as { error?: { message?: unknown } } | null;
    const message = json?.error?.message;
    return typeof message === "string" ? message : undefined;
  } catch {
    return undefined;
  }
}
